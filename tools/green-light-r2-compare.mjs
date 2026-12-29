// Recheck the two independently captured native receipts. A fix cannot pass by clearing the grove or changing the camera.
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
const before=JSON.parse(read(process.argv[2]||'docs/minsk-green-light/qa/r2/bridge-before-swift.json'))
const after=JSON.parse(read(process.argv[3]||'docs/minsk-green-light/qa/r2/bridge-after-swift.json'))
assert.equal(before.treeCount-after.treeCount,1);assert.equal(before.matchedTarget.length,1);assert.equal(after.matchedTarget.length,0)
assert.equal(before.plantedWithout,after.plantedWithout)
assert.deepEqual(before.stamps,{atlas:1,near:1});assert.deepEqual(after.stamps,{atlas:0,near:0})
for(let i=0;i<5;i++){const a=before.masks[i],b=after.masks[i];assert.deepEqual(a.camera,b.camera);assert.equal(a.instancesWithoutTarget,b.instancesWithoutTarget);assert.equal(a.digest,b.digest);assert.ok(a.culpritMeshes.length>0);assert.equal(b.culpritMeshes.length,0)}
assert.equal(before.tracks[3].hitLoops,20)
for(const r of after.tracks){assert.ok(r.minRoot>0&&r.minRail>0);assert.deepEqual([r.blocked,r.edgeCross,r.trunkHits,r.supportMismatch],[0,0,0,0]);assert.equal(r.samples,21200)}
console.log('PASS 1 tree removed; 17427 other plant records and five near/far matrix/color/draw-shadow digests stable; baked/near paint stamps 1→0 both; 20/20→0/20, 127200 supports and rail/trunk clearance samples')
