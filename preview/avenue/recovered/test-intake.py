import hashlib,json,unittest
from intake import *
class Checks(unittest.TestCase):
 def test_wrong_pin(self):
  with self.assertRaisesRegex(ValueError,'Wrong SHA'):validate_record('10',{'head':P['9'],'files':{}})
 def test_missing_resource_map(self):
  with self.assertRaisesRegex(ValueError,'Missing resource'):validate_record('9',{'head':P['9']})
 def test_duplicate_id(self):
  with self.assertRaisesRegex(ValueError,'Duplicate resource or ID'):json.loads('{"10":{"head":"a"},"10":{"head":"b"}}',object_pairs_hook=unique_object)
 def test_duplicate_nested_resource(self):
  with self.assertRaisesRegex(ValueError,'Duplicate resource or ID'):json.loads('{"paths":{"src/world.js":0,"src/world.js":1}}',object_pairs_hook=unique_object)
 def test_inconsistent_tree_resource(self):
  with self.assertRaisesRegex(ValueError,'Pin tree mismatch'):resource('file',('a',hashlib.sha256(b't').hexdigest(),obj('blob',b't')),b't',{'file':obj('blob',b'other')})
 def test_missing_resource_bytes(self):
  with self.assertRaisesRegex(ValueError,'Mismatched byte hashes'):resource('file',('a',hashlib.sha256(b't').hexdigest(),obj('blob',b't')),b'')
 def test_more_than_one_provider_for_pinned_identical_bytes(self):
  self.assertTrue(resource('f',('1/f',hashlib.sha256(b't').hexdigest(),obj('blob',b't')),b't',{'f':obj('blob',b't')}))
if __name__=='__main__':unittest.main(verbosity=2)
