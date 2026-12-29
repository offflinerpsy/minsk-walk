import unittest, tempfile
from pathlib import Path
from stage import verify, checked, register, digest
from subprocess import check_output
class InputErrors(unittest.TestCase):
 def test_missing_resource(self):
  with tempfile.TemporaryDirectory() as t, self.assertRaisesRegex(ValueError,'Missing or outside'):
   checked(Path(t),'public/photos/not-present.jpg','0'*64)
 def test_wrong_revision(self):
  with self.assertRaisesRegex(ValueError,'Incorrect SHA'):
   verify(Path(__file__).resolve().parents[2],{'head':'0'*40,'files':{}})
 def test_modified_resource(self):
  with tempfile.TemporaryDirectory() as t,self.assertRaisesRegex(ValueError,'Content mismatch'):
   (Path(t)/'wall.jpg').write_bytes(b'changed');checked(Path(t),'wall.jpg',digest(b'accepted'))
 def test_same_id_twice(self):
  ids={'opera'}
  register(ids,'circus')
  with self.assertRaisesRegex(ValueError,'Duplicate ID circus'):register(ids,'circus')
if __name__=='__main__':unittest.main(verbosity=2)
