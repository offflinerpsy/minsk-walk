import unittest
from stage import pins, require_unique_ids, require_archive_version, require_single_static
class SourceGuards(unittest.TestCase):
 def test_duplicate_visit(self):
  with self.assertRaisesRegex(ValueError,'duplicate visit ID'):require_unique_ids(['trinity','bridge','bridge'],'visit')
 def test_public_collision(self):
  with self.assertRaisesRegex(ValueError,'resource collision'):require_single_static('public/gallery/a.jpg',[b'first',b'replaced'])
 def test_pin_rejected(self):
  with self.assertRaisesRegex(ValueError,'wrong pinned version 48'):require_archive_version({'head':'0'*40},pins['48'],'48')
 def test_valid(self):
  require_unique_ids(['trinity','bridge','island'])
  require_single_static('public/gallery/a.jpg',[b'same',b'same'])
  require_archive_version({'head':pins['48']},pins['48'],'48')
if __name__=='__main__':unittest.main(verbosity=2)
