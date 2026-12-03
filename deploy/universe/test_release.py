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
                (folder/'index.html').write_text('SheeTy Universe '+version)
                for file in ['universe.css','gaming.html','experience.js','scenes.js']:
                    (folder/file).write_text('')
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
if __name__=='__main__': unittest.main()
