"""Derive stronger composition contracts in the private stage, never edit base tests."""
import hashlib, json
from pathlib import Path
HERE = Path(__file__).parent
def stage_contracts(stage):
    receipt={}
    def edit(path,replacements):
        p=stage/path
        before=p.read_bytes()
        s=before.decode()
        for old,new in replacements:
            if s.count(old)!=1: raise ValueError('contract anchor not unique: '+path+' '+old)
            s=s.replace(old,new)
        after=s.encode()
        p.write_bytes(after)
        receipt[path]={'baseSha256':hashlib.sha256(before).hexdigest(),'compositionSha256':hashlib.sha256(after).hexdigest()}
    # The exact four expected keys is stronger than a count: it also detects a
    # displaced legacy route, duplicate ID or a wrong slug.
    edit('tests/avenue-walk.test.mjs',[
        ("  assert.equal(new Set(tracks.map((t) => t.key)).size, 3)",
         "  assert.deepEqual(tracks.map((t) => t.key), ['avenue', 'plaza', 'old-town', 'preview-svislach'])")
    ])
    edit('tests/city.test.mjs',[
        ("import { front } from '../src/fronts.js'",
         "import { front } from '../src/fronts.js'\nimport { acceptedMusicFacades } from './svislach-qa.mjs'"),
        ("    ...[25387321, 25327537, 25327517, 25327511].map(front),",
         "    ...[25387321, 25327537, 25327517].map(front),\n    ...acceptedMusicFacades(25327511),")
    ])
    edit('tests/visitSpots.test.mjs',[
        ("import { locations, projectSpot, stillLens } from '../src/visitSpots.js'",
         "import { locations, projectSpot, stillLens } from '../src/visitSpots.js'\nimport { assertGuideDock, requireSameDock } from './svislach-qa.mjs'"),
        (" labels lead to valid views and sit inside the matching day / night frame",
         " labels lead to valid views in the projected frame or in the accessible dock"),
        ("      const lens = stillLens(v.views[index - 1].pose)",
         "      const lens = stillLens(v.views[index - 1].pose, v.views[index - 1].lens)\n"
         "      requireSameDock(spots, v, +index - 1, lens)"),
        ("        assert.notEqual(+index, spot.to)\n        const p = projectSpot(v, spot, lens)",
         "        assert.notEqual(+index, spot.to)\n"
         "        if (spot.guide) {\n          assertGuideDock(spots, v, +index - 1, lens, spot)\n          continue\n        }\n"
         "        const p = projectSpot(v, spot, lens)")
    ])
    for suffix in ('svislach-qa.mjs','svislach-route.test.mjs'):
        p=stage/'tests'/suffix
        if p.exists(): raise ValueError('composition QA filename collision')
        p.write_bytes((HERE/suffix).read_bytes())
    (stage/'svislach-contract-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
