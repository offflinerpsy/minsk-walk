import json, tempfile, unittest, zipfile
from pathlib import Path
from stage import HERE,check_path,converge,load_input,verify_identities,register_resource
class Contract(unittest.TestCase):
 def test_missing_archive_switch_rejected_without_git(self):
  lock=json.loads((HERE/'pins.json').read_text())
  with tempfile.TemporaryDirectory() as tmp:
   f=Path(tmp)/'wrong.zip';f.write_bytes(b'not pinned')
   with self.assertRaisesRegex(ValueError,'archive content SHA-256 differs'):load_input(f,Path(tmp),lock)
 def test_overlap_rejected(self):
  with self.assertRaisesRegex(ValueError,'unreviewed source overlap'):converge('src/test.js','one\ntwo\nthree\n',[(37,'one\nA\nthree\n'),(39,'one\nB\nthree\n')])
 def test_unsafe_path(self):
  for s in ['../outside','/absolute','bad//path','./look']:
   with self.assertRaisesRegex(ValueError,'unsafe path'):check_path(s)
 def test_duplicate_visit_id_rejected(self):
  lock=json.loads((HERE/'pins.json').read_text())
  lock['routes']['39'][0]=lock['routes']['37'][0]
  with self.assertRaisesRegex(ValueError,'duplicate or missing visit ID'):verify_identities(lock)
 def test_public_path_conflict_rejected(self):
  seen={};register_resource(seen,'public/gallery/source.jpg','a'*40)
  with self.assertRaisesRegex(ValueError,'resource collision'):register_resource(seen,'public/gallery/source.jpg','b'*40)
 def test_same_edits_deduplicate(self):
  self.assertEqual(converge('src/test.js','a\nb\n',[(37,'c\nb\n'),(39,'c\nb\n')]),'c\nb\n')
if __name__=='__main__':unittest.main(verbosity=2)
