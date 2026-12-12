import hashlib, os, tempfile, unittest, zipfile
from pathlib import Path
from unittest.mock import patch
import release as r

class Releases(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir=Path(tmp.name).resolve()
        change=patch.object(r,'ROOT',self.dir/'root')
        change.start()
        self.addCleanup(change.stop)
        self.src=self.dir/'LinuxServer'
        self.binary=self.src/r.BINARY
        self.binary.parent.mkdir(parents=True)
        self.binary.write_bytes(b'\x7fELF\x02\x01'+bytes(12)+b'\x3e\x00')
        (self.src/r.ENTRY).write_text('stub')
        self.pak=self.src/r.GAME/'Content/Paks/game.pak'
        self.pak.parent.mkdir(parents=True)
        self.pak.write_bytes(b'v1')
        (self.src/'removed').touch()
        self.full=self.dir/'full.zip'
        r.pack(self.src,self.full)
        self.first=r.stage(self.full,r.digest(self.full),None)
        (self.src/'removed').unlink()
        self.pak.write_bytes(b'v2')
        self.delta=self.dir/'patch.zip'
        r.pack(self.src,self.delta,self.full)

    def update(self):
        return r.stage(self.delta,r.digest(self.delta),self.first)

    def test_delta(self):
        with zipfile.ZipFile(self.delta) as z:
            self.assertEqual(len(z.namelist()),2)
        new=self.update()
        self.assertFalse((new/'removed').exists())
        self.assertTrue((new/r.BINARY).samefile(self.first/r.BINARY))
        self.assertEqual((new/self.pak.relative_to(self.src)).read_bytes(),b'v2')
        self.assertEqual((self.first/self.pak.relative_to(self.src)).read_bytes(),b'v1')
        r.verify(new)

    def test_reject(self):
        with self.assertRaisesRegex(ValueError,'checksum'):
            r.stage(self.delta,'0'*64,self.first)
        with self.assertRaisesRegex(ValueError,'match active'):
            r.stage(self.delta,r.digest(self.delta),None)
        (self.first/'removed').write_text('modified')
        with self.assertRaisesRegex(ValueError,'changed'):
            self.update()
        for n in ['../bad','/tmp/file','a/../../b','C:/file']:
            with self.assertRaises(ValueError):
                r.valid_name(n)
        self.binary.write_bytes(b'MZ')
        with self.assertRaisesRegex(ValueError,'ELF'):
            r.pack(self.src,self.dir/'bad.zip')

    def test_activation(self):
        second=self.update()
        if os.name=='nt':
            # Windows runners may lack symlink privileges. Exercise state transitions
            # using file pointers there. Linux executes the real link operations.
            def fake_link(link,target,target_is_directory):
                link.write_text(str(target))
            def read_pointer(name):
                path=r.ROOT/name
                return Path(path.read_text()) if path.exists() else None
            for mock in [patch.object(Path,'symlink_to',fake_link),patch.object(r,'pointer',read_pointer)]:
                mock.start()
                self.addCleanup(mock.stop)
        with patch.object(r,'run'),patch.object(r,'mm_health'),patch.object(r,'wait_ready') as ready:
            r.activate(self.first)
            ready.side_effect=RuntimeError('timeout')
            with self.assertRaisesRegex(RuntimeError,'timeout'):
                r.activate(second)
            self.assertEqual(r.pointer('current'),self.first)
            self.assertIsNone(r.pointer('previous'))
            ready.side_effect=None
            r.activate(second)
            r.activate(r.pointer('previous'))
            self.assertEqual(r.pointer('current'),self.first)
            self.assertEqual(r.pointer('previous'),second)

if __name__=='__main__':
    unittest.main()
