import argparse
import contextlib
import json
import os
from pathlib import Path
import pwd
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch, MagicMock

import database
import install
import nginx_install
import release

class Database(unittest.TestCase):
    def test_managed_urls_are_private_and_isolated(self):
        with tempfile.TemporaryDirectory() as dest:
            root=Path(dest)/'production'
            (root/'config').mkdir(parents=True)
            file=root/'config/onda.env'
            file.write_text('DATABASE_URL=postgresql://sheety_onda_prod:fixture@127.0.0.1:5432/sheety_onda_prod\n')
            file.chmod(0o600)
            live,scratch=database.database_urls(root,'onda')
            self.assertTrue(live.endswith('/sheety_onda_prod'))
            self.assertTrue(scratch.endswith('/sheety_restore_test_onda_prod'))
            file.write_text('DATABASE_URL=postgresql://sheety_onda_prod:fixture@127.0.0.1:5432/postgres\n')
            with self.assertRaisesRegex(ValueError,'dedicated'):database.database_urls(root,'onda')

    def test_backup_and_rehearsal_precede_live_migration(self):
        url='postgresql://sheety_onda_prod:fixture@127.0.0.1:5432/'
        live=url+'sheety_onda_prod'
        scratch=url+'sheety_restore_test_onda_prod'
        def sql(target,statement,**kwargs):
            if kwargs.get('capture'):return target.rsplit('/',1)[1]
        with patch.object(database,'database_urls',return_value=(live,scratch)),patch.object(database,'sql',side_effect=sql),patch.object(database,'validate_migrations'),patch.object(database.sp,'run') as command,patch.object(database,'apply') as apply:
            database.backup_and_migrate(Path('/fixture/production'),'onda',Path('/release'),{},Path('/backup'),None)
            self.assertEqual([call.args[2] for call in apply.call_args_list],[scratch,live])
            self.assertEqual([call.args[0][0] for call in command.call_args_list],['pg_dump','pg_restore','pg_restore'])
            self.assertIn('--dbname=sheety_restore_test_onda_prod',command.call_args_list[-1].args[0])
            apply.reset_mock();apply.side_effect=RuntimeError('scratch failed')
            with self.assertRaises(RuntimeError):
                database.backup_and_migrate(Path('/fixture/production'),'onda',Path('/release'),{},Path('/backup'),None)
            self.assertEqual(apply.call_count,1)
    def test_rollback_compatible_additions_only(self):
        with tempfile.TemporaryDirectory() as dest:
            root=Path(dest)
            previous={'migrations':{'old.sql':'old'}}
            current={'migrations':{'old.sql':'old','add.sql':'new'}}
            (root/'add.sql').write_text('CREATE TABLE example (id integer NOT NULL); ALTER TABLE x ADD COLUMN y text;')
            database.ensure_compatible(previous,current,root)
            (root/'add.sql').write_text('ALTER TABLE x DROP COLUMN y;')
            with self.assertRaisesRegex(ValueError,'Non-additive'):database.ensure_compatible(previous,current,root)
            with self.assertRaisesRegex(ValueError,'Changed existing'):database.ensure_compatible(previous,{'migrations':{'old.sql':'changed'}},root)

class Nginx(unittest.TestCase):
    def test_retire_only_exclusively_managed_blocks(self):
        original='http { # comment {\nserver { server_name www.sheethole.net sheethole.net; location / { return 301 "a{b}"; } }\nserver { server_name unrelated.example; } }'
        result=nginx_install.retire_servers(original,{'www.sheethole.net','sheethole.net'})
        self.assertNotIn('www.sheethole.net',result)
        self.assertIn('server_name unrelated.example;',result)
        with self.assertRaises(ValueError):
            nginx_install.retire_servers('server { server_name unrelated.example www.sheethole.net; }',{'www.sheethole.net'})

    def test_configuration_restore_on_failed_https(self):
        with tempfile.TemporaryDirectory() as dest:
            base=Path(dest);old=base/'old.conf';managed=base/'managed.conf'
            original='server { server_name www.sheethole.net; }\nserver { server_name unrelated.example; }'
            old.write_text(original);managed.write_text('prior')
            with patch.object(nginx_install,'DEST',managed),patch.object(nginx_install,'nginx_files',return_value=[old,managed]),patch.object(nginx_install,'command') as run:
                with self.assertRaises(RuntimeError):
                    with nginx_install.reversible_cutover(base/'backup'):
                        self.assertNotIn('www.sheethole.net',old.read_text())
                        managed.write_text('new')
                        raise RuntimeError('HTTPS failed')
                self.assertEqual(old.read_text(),original)
                self.assertEqual(managed.read_text(),'prior')
                self.assertEqual(run.call_count,2)

class Installation(unittest.TestCase):
    def test_first_install_and_repeat_preserve_secrets_and_delegate(self):
        with tempfile.TemporaryDirectory() as dest, contextlib.ExitStack() as stack:
            base=Path(dest)/'managed'
            owner=pwd.getpwuid(os.getuid())
            args=argparse.Namespace(deploy_user=owner.pw_name,public_ip='52.55.247.4',certificate_email='owner@example.test',fresh_install=False,legacy_pm2_name=None,legacy_dir=None,enable_market_scans=False)
            stack.enter_context(patch.object(install,'ROOT',base))
            stack.enter_context(patch.object(install.shutil,'disk_usage',return_value=MagicMock(free=20*1024**3)))
            for name,value in [('dns_matches',True),('install_dependencies',Path('/usr/bin/node')),('postgres_unit','postgresql.service'),('admin_sql','f'),('pg_setup',None),('pg_hba',None),('sql',None),('ensure_services',None),('legacy_preflight',None),('retire_legacy',None),('check',None),('check_public',None),('renewal',None)]:
                stack.enter_context(patch.object(install,name,return_value=value))
            stack.enter_context(patch.object(install,'run',return_value=MagicMock(returncode=0)))
            stack.enter_context(patch.object(install.sp,'run',return_value=MagicMock(returncode=0)))
            def deploy(user,*cmd,**kwargs):
                self.assertEqual(user,owner.pw_name)
                self.assertIn('--approve-production',cmd)
                target=base/'production/releases/fixture'
                target.mkdir(exist_ok=True)
                link=base/'production/current'
                if not link.exists():link.symlink_to(target)
            delegated=stack.enter_context(patch.object(install,'as_user',side_effect=deploy))
            stack.enter_context(patch.object(install,'install_nginx',side_effect=lambda rendered,backup,email,verify,apex:verify()))
            install.provision(args)
            root=base/'production'
            before=(root/'config/onda.env').read_bytes()
            other=(root/'config/cheat.env').read_bytes()
            install.provision(args)
            self.assertEqual(before,(root/'config/onda.env').read_bytes())
            self.assertEqual(other,(root/'config/cheat.env').read_bytes())
            self.assertEqual(delegated.call_count,2)
            self.assertTrue(json.loads((root/'config/deployment.json').read_text())['public_routing_verified'])
            self.assertEqual((root/'config/onda.env').stat().st_mode & 0o777,0o600)
            self.assertNotEqual(database.read_env(root/'config/onda.env')['DATABASE_URL'],database.read_env(root/'config/cheat.env')['DATABASE_URL'])

    def test_dns_failure_stops_before_host_changes(self):
        with patch.object(install.shutil,'disk_usage',return_value=MagicMock(free=20*1024**3)),patch.object(install,'dns_matches',return_value=False),patch.object(install,'install_dependencies') as setup:
            args=argparse.Namespace(deploy_user=pwd.getpwuid(os.getuid()).pw_name,public_ip='52.55.247.4')
            with self.assertRaisesRegex(ValueError,'DNS must resolve'):install.provision(args)
            setup.assert_not_called()

class ReleaseCommands(unittest.TestCase):
    def test_production_update_status_and_rollback(self):
        with tempfile.TemporaryDirectory() as dest, contextlib.ExitStack() as stack:
            root=Path(dest)/'production'
            (root/'config').mkdir(parents=True)
            (root/'data/cheat').mkdir(parents=True)
            conf=json.loads((install.REPO/'deploy/universe/deployment.production.example.json').read_text())
            conf.update(managed_install=1,public_routing_verified=True)
            (root/'config/deployment.json').write_text(json.dumps(conf))
            stack.enter_context(patch.dict(os.environ,{'UNIVERSE_ROOT':dest}))
            stack.enter_context(patch.object(release.shutil,'which',return_value='/fixture/setfacl'))
            stack.enter_context(patch.object(release.shutil,'disk_usage',return_value=MagicMock(free=20*1024**3)))
            stack.enter_context(patch.object(release.sp,'run',return_value=MagicMock(returncode=0)))
            def build(app,out,work,config,local):
                out.mkdir(parents=True)
                (work/app).mkdir()
                if app=='cheat':(out/'.next').mkdir()
                record={'app':app,'commit':'a'*40,'migrations':{}}
                (out/'release.json').write_text(json.dumps(record))
                return record
            built=stack.enter_context(patch.object(release,'build',side_effect=build))
            stack.enter_context(patch.object(release,'backup_and_migrate'))
            stack.enter_context(patch.object(release,'prepare_cheat_data'))
            stack.enter_context(patch.object(release,'restart'))
            stack.enter_context(patch.object(release,'check'))
            stack.enter_context(patch.object(release,'check_public'))
            def invoke(*argv):
                with patch.object(sys,'argv',['release.py',*argv]):release.main()
            invoke('--production','--all','--approve-production')
            first=(root/'current').resolve()
            invoke('--production','--all','--approve-production')
            second=(root/'current').resolve()
            self.assertNotEqual(first,second)
            self.assertEqual([call.args[0] for call in built.call_args_list],release.APPS*2)
            invoke('--production','--status')
            invoke('--production','--rollback','--approve-production')
            self.assertEqual((root/'current').resolve(),first)

if __name__=='__main__':unittest.main()
