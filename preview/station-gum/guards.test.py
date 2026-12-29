"""Negative tests for assembly input and composition identity."""
import hashlib,importlib.util,pathlib,tempfile,unittest,zipfile
D=pathlib.Path(__file__).parent
S=importlib.util.spec_from_file_location('guard',D/'stage-app.py')
m=importlib.util.module_from_spec(S);S.loader.exec_module(m)
class Guards(unittest.TestCase):
 def test_wrong_archive(self):
  with tempfile.NamedTemporaryFile() as f:
   f.write(b'wrong archived object');f.flush()
   with self.assertRaisesRegex(RuntimeError,'wrong archive SHA'):m.checked_inputs(pathlib.Path(f.name),D)
 def test_duplicate_archive_resource(self):
  with tempfile.TemporaryDirectory() as d:
   p=pathlib.Path(d)/'d.zip'
   with zipfile.ZipFile(p,'w') as z:
    z.writestr('duplicate',b'a');z.writestr('duplicate',b'b')
   old=m.ARCHIVE;m.ARCHIVE=hashlib.sha256(p.read_bytes()).hexdigest()
   try:
    with self.assertRaisesRegex(RuntimeError,'duplicate zip entry'):m.checked_inputs(p,D)
   finally:m.ARCHIVE=old
 def test_duplicate_id(self):
  with self.assertRaisesRegex(RuntimeError,'duplicate resource ID'):m.stable_json([('gates',1),('gates',2)])
 def test_missing_anchor(self):
  with self.assertRaisesRegex(RuntimeError,'unexpected context'):m.once('real source','not present','buffer')
 def test_duplicate_anchor(self):
  with self.assertRaisesRegex(RuntimeError,'unexpected context'):m.once('source source','source','patched')
if __name__=='__main__':unittest.main()
