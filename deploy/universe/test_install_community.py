"""Exercise backup and migration ordering without connecting to a real database."""
import importlib.util
import pathlib
import subprocess
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = pathlib.Path(__file__).with_name('install-community.py')
spec = importlib.util.spec_from_file_location('install_community', SCRIPT)
installer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(installer)

class InstallerTests(unittest.TestCase):
    def run_install(self, *, installed=False, fail_dump=False, fail_restore=False):
        events = []
        def psql(sql, capture=False, db=installer.DB):
            events.append(('sql', sql, db))
            if 'pg_get_userbyid' in sql:
                return 'sheety_universe_owner'
            if 'to_regclass' in sql:
                if 'community_campaign_terms' in sql:
                    return 't' if installed else 'f'
                if 'community_profiles' in sql or 'RaffleEntry' in sql:
                    return 'f'
                return 't'
            return '0' if capture else None
        def run(args, **kwargs):
            events.append(('command', args))
            if 'pg_dump' in args:
                self.assertEqual(args[-1], installer.DB)
                kwargs['stdout'].write(b'test dump')
                if fail_dump:
                    raise subprocess.CalledProcessError(1,args)
            elif args[0] == 'pg_restore':
                self.assertTrue(pathlib.Path(args[-1]).is_file())
                if fail_restore:
                    raise subprocess.CalledProcessError(1,args)
        with tempfile.TemporaryDirectory() as d:
            root=pathlib.Path(d)
            (root/'backups').mkdir()
            argv=['install-community.py', '--experience-only' if installed else '--apply']
            with patch.object(installer,'ROOT',root), patch.object(installer,'psql',psql), patch.object(installer.sp,'run',run), patch.object(installer.os,'getuid',return_value=0), patch('sys.argv',argv):
                if fail_dump or fail_restore:
                    with self.assertRaises(subprocess.CalledProcessError):
                        installer.main()
                    self.assertEqual(list((root/'backups').iterdir()),[])
                    self.assertFalse(any(e[0]=='sql' and e[1].startswith('SET ROLE') for e in events))
                    return
                installer.main()
                files=list((root/'backups').iterdir())
                self.assertEqual(len(files),1)
                self.assertEqual(files[0].suffix,'.dump')
                self.assertEqual(files[0].read_bytes(),b'test dump')
        dump=next(i for i,e in enumerate(events) if e[0]=='command' and 'pg_dump' in e[1])
        verify=next(i for i,e in enumerate(events) if e[0]=='command' and e[1][0]=='pg_restore')
        migrate=next(i for i,e in enumerate(events) if e[0]=='sql' and e[1].startswith('SET ROLE'))
        self.assertLess(dump,verify)
        self.assertLess(verify,migrate)
        self.assertIn('community_enter_v11',events[migrate][1])
        if not installed:
            self.assertIn('CREATE TABLE IF NOT EXISTS universe.community_campaign_terms',events[migrate][1])
        else:
            self.assertNotIn('CREATE TABLE IF NOT EXISTS universe.community_campaign_terms',events[migrate][1])

    def test_apply(self):
        self.run_install()
    def test_experience_only(self):
        self.run_install(installed=True)
    def test_failed_backup(self):
        self.run_install(fail_dump=True)
    def test_failed_verification(self):
        self.run_install(fail_restore=True)

if __name__=='__main__':
    unittest.main()
