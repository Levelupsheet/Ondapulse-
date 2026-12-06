import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from storage import reclaim_releases, GIB

class StorageTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory()
  self.addCleanup(self.tmp.cleanup)
  self.root=Path(self.tmp.name)
  self.releases=self.root/'releases'
  self.releases.mkdir()
 def gen(self,n):
  g=self.releases/f'20261205T000000{n:06d}Z';g.mkdir();return g
 def test_protect_current_previous_and_transitive_links(self):
  a,b,c,d,e=[self.gen(i) for i in range(5)]
  (self.root/'current').symlink_to(e)
  (self.root/'previous').symlink_to(d)
  (e/'onda').symlink_to(c/'onda')
  (c/'onda').symlink_to(b/'onda')
  (b/'onda').mkdir()
  (self.root/'backups').mkdir()
  (self.root/'backups'/'db.dump').write_text('preserve')
  (self.releases/'not-a-generation').mkdir()
  removed=reclaim_releases(self.root,disk_usage=lambda _:SimpleNamespace(free=0))
  self.assertEqual(removed,[a.name])
  self.assertTrue((self.root/'current'/'onda').is_dir())
  self.assertTrue(d.exists())
  self.assertTrue((self.root/'backups'/'db.dump').exists())
  self.assertTrue((self.releases/'not-a-generation').exists())
 def test_stops_once_target_met(self):
  a,b,c=[self.gen(i) for i in range(3)]
  (self.root/'current').symlink_to(c)
  free=lambda _:SimpleNamespace(free=8*GIB if not a.exists() else 0)
  self.assertEqual(reclaim_releases(self.root,disk_usage=free),[a.name])
  self.assertTrue(b.exists())
 def test_refuses_broken_pointer_or_unknown_install(self):
  a=self.gen(1)
  self.assertEqual(reclaim_releases(self.root,disk_usage=lambda _:SimpleNamespace(free=0)),[])
  (self.root/'current').symlink_to(self.releases/'missing')
  with self.assertRaises(ValueError): reclaim_releases(self.root,disk_usage=lambda _:SimpleNamespace(free=0))
  self.assertTrue(a.exists())
 def test_does_not_follow_symlink_generation_or_external_data(self):
  a,b=[self.gen(i) for i in range(2)]
  (self.root/'current').symlink_to(b)
  data=self.root/'data';data.mkdir();(data/'important').write_text('preserve')
  (a/'cheat').symlink_to(data)
  (self.releases/'20261205T000000999999Z').symlink_to(data)
  reclaim_releases(self.root,disk_usage=lambda _:SimpleNamespace(free=0))
  self.assertTrue((data/'important').exists())
  self.assertTrue((self.releases/'20261205T000000999999Z').is_symlink())

if __name__=='__main__': unittest.main()
