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
