import contextlib
import importlib.util
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('release',Path(__file__).with_name('release.py'))
release=importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)

class Selection(unittest.TestCase):
    def test_abyss_live_pairs_only_flight_services(self):
        with tempfile.TemporaryDirectory() as dest:
            output=subprocess.check_output(
                ['python3',release.__file__,'--production','--dry-run','--abyss-live'],
                env={**os.environ,'UNIVERSE_ROOT':dest},text=True)
            self.assertIn("['onda', 'abyss']",output)

    def test_standard_workflow_includes_abyss_in_both_environments(self):
        with tempfile.TemporaryDirectory() as dest:
            for environment in ['staging','production']:
                config=Path(dest)/environment/'config'
                config.mkdir(parents=True)
                (config/'deployment.json').write_text('{"abyss_public_rights_verified":false,"abyss_private_staging_verified":false}')
                output=subprocess.check_output(
                    ['python3',str(Path(release.__file__)), '--'+environment, '--dry-run','--all'],
                    env={**os.environ,'UNIVERSE_ROOT':dest},text=True)
                self.assertIn("['portal', 'onda', 'cheat', 'abyss']",output)
            config=Path(dest)/'staging'/'config'/'deployment.json'
            config.write_text('{"portal_build":{"ABYSS_LAUNCH_ORIGIN":"https://abyss.sheethole.net"}}')
            result=subprocess.run(['python3',str(Path(release.__file__)), '--staging','--dry-run','--all'],
                env={**os.environ,'UNIVERSE_ROOT':dest},capture_output=True,text=True)
            self.assertEqual(result.returncode,2)
            self.assertIn('match the deployment environment',result.stderr)

class RoomRouting(unittest.TestCase):
    def test_proxy_and_credentialed_account_probe(self):
        import http.server
        import threading
        from room_routes import locations
        with self.assertRaises(ValueError):
            locations(4324,4324)
        configuration=locations(4324,4325)
        self.assertEqual(configuration.count('proxy_set_header Upgrade $http_upgrade;'),2)
        for name,port in [('nexus',4324),('quantum',4325)]:
            block=configuration.split('location ^~ /'+name+'-api/ {')[1].split('}')[0]
            self.assertIn('proxy_pass http://127.0.0.1:'+str(port)+';',block)
        class Service(http.server.BaseHTTPRequestHandler):
            missing=False
            def log_message(self,*args):
                pass
            def do_GET(self):
                board=self.path.endswith('/board')
                self.send_response(200 if board else 404 if self.missing else 401)
                self.send_header('Content-Type','application/json')
                self.send_header('Access-Control-Allow-Origin',self.headers['Origin'])
                self.send_header('Access-Control-Allow-Credentials','true')
                self.end_headers()
                self.wfile.write(b'[]' if board else b'{}')
        with http.server.HTTPServer(('127.0.0.1',0),Service) as server:
            origin='http://127.0.0.1:'+str(server.server_port)
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                for game in ['nexus','quantum']:
                    Service.missing=False
                    release.check_room_board(game,origin)
                    Service.missing=True
                    with self.assertRaisesRegex(ValueError,'account route'):
                        release.check_room_board(game,origin)
            finally:
                server.shutdown()
                thread.join()

class PortalVideos(unittest.TestCase):
    def test_both_reviewed_assets_selected_with_one_checkout(self):
        with tempfile.TemporaryDirectory() as dest:
            root=Path(dest)
            source=root/'abyss'
            source.mkdir()
            (source/release.PORTAL_NEBULA).write_bytes(b'nebula-fixture')
            (source/release.PORTAL_DARK_SPACE).write_bytes(b'dark-fixture')
            with patch.object(release,'checkout_product') as checkout, patch.object(release,'PORTAL_NEBULA_SHA256',release.digest(source/release.PORTAL_NEBULA)), patch.object(release,'PORTAL_DARK_SPACE_SHA256',release.digest(source/release.PORTAL_DARK_SPACE)):
                settings=release.portal_video_env(root,{}, {})
                checkout.assert_called_once_with('abyss',source,{}, {})
                self.assertEqual(settings['PORTAL_APPROVED_VIDEO'],str(source/release.PORTAL_NEBULA))
                self.assertEqual(settings['PORTAL_UNIVERSE_VIDEO'],str(source/release.PORTAL_DARK_SPACE))
                with self.assertRaises(ValueError):
                    release.portal_video_env(root,{'portal_build':{'PORTAL_APPROVED_VIDEO':'other.mp4'}},{})
                (source/release.PORTAL_DARK_SPACE).write_bytes(b'tampered')
                with self.assertRaises(ValueError):release.portal_video_env(root,{}, {})
            
class AbyssPackaging(unittest.TestCase):
    def test_planet_entry_must_point_to_real_immutable_assets(self):
        with tempfile.TemporaryDirectory() as dest:
            root=Path(dest)
            assets=root/'orbit/assets'
            assets.mkdir(parents=True)
            names=['planet-abcdefgh.js','renderer-abcdefgh.js','planet-abcdefgh.css','planet-kestrel-abcdefgh.webp']
            for name in names:
                (assets/name).write_text('fixture')
            for n in range(1,4):
                for lod in range(2):
                    (assets/f'hull-{n}-{lod}-abcdefgh.glb').write_bytes(b'hull')
            html=root/'orbit/planet.html'
            html.write_text(''.join(f'<link href="/orbit/assets/{name}">' for name in names))
            release.validate_planet(root)
            hull=assets/'hull-2-1-abcdefgh.glb'
            hull.unlink()
            with self.assertRaisesRegex(ValueError,'Missing Kestrel IX hull'):
                release.validate_planet(root)
            hull.write_bytes(b'hull')
            (assets/names[0]).unlink()
            with self.assertRaises(FileNotFoundError):
                release.validate_planet(root)
            html.write_text('<html>no game here</html>')
            with self.assertRaises(ValueError):
                release.validate_planet(root)

    def test_reused_abyss_checkout_produces_release_manifest_and_archive(self):
        import json
        import tarfile
        with tempfile.TemporaryDirectory() as dest:
            root=Path(dest)
            work=root/'work'
            source=work/'abyss'
            source.mkdir(parents=True)
            # Simulate the checkout retained by the portal build. Only the npm
            # commands and navigation integration are mocked; actual archive
            # creation, checksum, metadata and media validation run normally.
            guest=source/'dist-guest'
            guest.mkdir()
            (guest/'SheeTyGame.html').write_text('<html>Guest game</html>')
            for folder,name in [('Sprites','ship.png'),('Levels','level.jpg'),('Sounds','music.ogg')]:
                (guest/folder).mkdir()
                (guest/folder/name).write_bytes(b'fixture')
            for n in range(1,6):
                (guest/'Levels'/f'stage{n}.mp4').write_bytes(b'fixture-video')
            (source/'package.json').write_text('{}')
            (source/'server.js').write_text('// fixture')
            (source/'sheet-auth.js').write_text('// fixture identity module')
            out=root/'release'/'abyss'
            out.parent.mkdir()
            real_run=release.run
            def run(*cmd, **kwargs):
                if cmd[0]=='npm':return
                return real_run(*cmd,**kwargs)
            with patch.object(release,'run',side_effect=run), patch.object(release,'integrate'):
                # Retain the pre-planet package fixture for rollback coverage.
                with patch.dict(release.PINS['abyss'],{'planet':None}):
                    record=release.build('abyss',out,work,{}, {})
            self.assertEqual(record['commit'],release.PINS['abyss']['revision'])
            self.assertEqual(record['media_policy'],release.PINS['abyss']['media_policy'])
            self.assertEqual(json.loads((out/'release.json').read_text()),record)
            self.assertEqual(record['entry_sha256'],release.digest(out/'dist-guest'/'SheeTyGame.html'))
            archive=out.parent/'abyss.tar.gz'
            self.assertEqual((out.parent/'abyss.sha256').read_text().split()[0],release.digest(archive))
            with tarfile.open(archive) as handle:
                self.assertEqual(json.load(handle.extractfile('./release.json')),record)
                self.assertIsNotNone(handle.getmember('./dist-guest/SheeTyGame.html'))
                self.assertIsNotNone(handle.getmember('./sheet-auth.js'))
                self.assertIsNotNone(handle.getmember('./dist-guest/Levels/stage1.mp4'))
            # Run the exact standalone validation command used in production.
            (out.parent/'manifest.json').write_text(json.dumps([record]))
            validator=Path(release.__file__).with_name('check-package.py')
            result=subprocess.run(['python3',str(validator),str(out.parent)],capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            # Even if someone repackages with a matching checksum, an unknown
            # filename must be rejected by the archive validator independently.
            (out/'dist-guest'/'Levels'/'unapproved.mp4').write_bytes(b'fixture')
            subprocess.run(['tar','-czf',str(archive),'-C',str(out),'.'],check=True)
            (out.parent/'abyss.sha256').write_text(release.digest(archive)+'  '+archive.name+'\n')
            result=subprocess.run(['python3',str(validator),str(out.parent)],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn('Unexpected Abyss media in Levels',result.stderr)
            (guest/'Levels'/'unapproved.mp4').write_bytes(b'fixture')
            with patch.dict(release.PINS['abyss'],{'planet':None}), patch.object(release,'run',side_effect=run), patch.object(release,'integrate'), self.assertRaisesRegex(ValueError,'Unexpected Abyss release media'):
                release.build('abyss',out.parent/'rejected',work,{}, {})

class PortalSwitch(unittest.TestCase):
    def test_activate_rollback_and_recover_failed_release(self):
        with tempfile.TemporaryDirectory() as dest, socket.socket() as listener:
            root=Path(dest)
            listener.bind(('127.0.0.1',0))
            port=listener.getsockname()[1]
            listener.close()
            conf={'health':{'portal':f'http://127.0.0.1:{port}/'}}
            paths=[]
            for version in ['old','new','broken']:
                folder=root/version/'portal'
                folder.mkdir(parents=True)
                shutil.copy(Path(__file__).with_name('portal.mjs'),folder)
                shutil.copy(Path(__file__).with_name('sheet-market.mjs'),folder)
                (folder/'index.html').write_text('SheeTy Universe '+version)
                for file in ['quantum-sheet.html','orbital-observatory.webp','scenes.js','dock-shuttle.png','station-flight.js','galaxy-map.js','three.module.min.js','three-LICENSE.txt','universe.css','gaming.html','whitepaper.html','whitepaper.css','experience.js','scenes.js','universe-icon.svg','privacy.html','pay.html','sheet.html','sheet-market.js','pay-staging.js','pay.css','sweepstakes.html','community.js','community.css','rewards.html','rewards.css','rewards.js']:
                    (folder/file).write_text('')
                (folder/'sheety-nexus.html').write_bytes(b'N'*(16*1024**2)+version.encode())
                (folder/'release.json').write_text(release.json.dumps({'nexus_sha256':release.digest(folder/'sheety-nexus.html')}))
                paths.append(folder.parent)
            process=None
            def restart(env,app):
                nonlocal process
                if process:
                    process.terminate()
                    process.wait()
                process=subprocess.Popen(['node','portal.mjs'],cwd=root/'current'/'portal',
                                         env={**os.environ,'PORT':str(port)})
                for _ in range(50):
                    try:
                        release.check(app,conf)
                        return
                    except OSError:
                        release.time.sleep(.03)
                self.fail('portal failed to bind')
            try:
                with patch.object(release,'restart',restart):
                    for path in [paths[0],paths[1],paths[0]]:
                        release.activate('staging',root,path,['portal'],conf)
                        self.assertEqual((root/'current').resolve(),path)
                        build=path/'portal'/'sheety-nexus.html'
                        release.check_nexus(conf['health']['portal'],release.digest(build))
                        with self.assertRaises(ValueError):
                            release.check_nexus(conf['health']['portal'],'0'*64)
                    def failed(env,app):
                        if (root/'current').resolve()==paths[2]:raise RuntimeError('injected failure')
                        restart(env,app)
                    with patch.object(release,'restart',failed),self.assertRaises(RuntimeError):
                        release.activate('staging',root,paths[2],['portal'],conf)
                    self.assertEqual((root/'current').resolve(),paths[0])
                    release.check('portal',conf)
            finally:
                if process:
                    process.terminate()
                    process.wait()


class EducationDataACL(unittest.TestCase):
    def test_repeat_deploy_does_not_change_service_owned_subscription_files(self):
        from types import SimpleNamespace
        import stat
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            sub=root/'user-subscriptions.json'
            meta=root/'user-subscription-meta.json'
            sub.write_text('{"retained":true}')
            meta.write_text('{"retained":true}')
            own=root/'operator-created.json'
            own.write_text('{}')
            deploy_uid=os.getuid()
            service_uid=deploy_uid+100
            original=Path.lstat
            def ownership(path):
                result=original(path)
                return SimpleNamespace(st_mode=result.st_mode|stat.S_IRUSR|stat.S_IWUSR,
                    st_uid=service_uid if path in (sub,meta) else deploy_uid, st_nlink=result.st_nlink)
            with patch.object(Path,'lstat',ownership), patch.object(release.pwd,'getpwnam',return_value=SimpleNamespace(pw_uid=service_uid)), patch.object(release,'run') as run:
                release.prepare_cheat_data(root,'sheety-production-cheat')
            calls=[call.args for call in run.call_args_list]
            self.assertTrue(any(str(root)==call[-1] and 'd:u:' in call[2] for call in calls))
            self.assertTrue(any(str(own)==call[-1] and 'rw-' in call[2] for call in calls))
            self.assertFalse(any(call[-1] in (str(sub),str(meta)) for call in calls))
            self.assertEqual(sub.read_text(),'{"retained":true}')
            self.assertEqual(meta.read_text(),'{"retained":true}')

    def test_rejects_foreign_owner_or_symlink_before_any_acl_change(self):
        from types import SimpleNamespace
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            target=root/'foreign.json'
            target.write_text('{}')
            deploy_uid=os.getuid()
            original=Path.lstat
            def foreign(path):
                result=original(path)
                return SimpleNamespace(st_mode=result.st_mode,st_uid=deploy_uid+200 if path==target else deploy_uid,st_nlink=result.st_nlink)
            with patch.object(Path,'lstat',foreign), patch.object(release.pwd,'getpwnam',return_value=SimpleNamespace(pw_uid=deploy_uid+100)), patch.object(release,'run') as run:
                with self.assertRaisesRegex(ValueError,'Unexpected owner'):
                    release.prepare_cheat_data(root,'sheety-production-cheat')
                run.assert_not_called()
            link=root/'link.json'
            link.symlink_to(target)
            with patch.object(release.pwd,'getpwnam',return_value=SimpleNamespace(pw_uid=deploy_uid+100)), patch.object(release,'run') as run:
                with self.assertRaisesRegex(ValueError,'Unexpected link'):
                    release.prepare_cheat_data(root,'sheety-production-cheat')
                run.assert_not_called()

if __name__=='__main__': unittest.main()
