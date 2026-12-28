import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fountainCentre,plazaObstacles,skylights,inPlazaFixture} from '../src/plazaFootprints.js'
import { ground,pass,walkStep } from '../src/geo.js'
import { visits,visitFor,pairedView } from '../src/visitData.js'
import { locations } from '../src/visitSpots.js'
const v=visitFor('independence')
test('The visit reuses the square rather than creating a second point; every stop has a comparison and a guide link outside the scene',()=>{
 assert.equal(visits.filter(s=>s.id==='independence').length,1)
 assert.equal(v.views.length,8)
 for(const [i,p] of v.views.entries()){
  assert.equal(pairedView(v,v.photos.findIndex(f=>f.photo===p.match),i),i)
  const pin=locations[v.id][i+1][0];assert.ok(pin.guide && pin.to===(i+1)%8+1)
  assert.ok(p.pose[2]>=1.6 && p.pose[2]<=1.8 && pass(...p.pose.slice(0,2)))
 }
 for(const p of v.photos){assert.ok(p.original?.startsWith('https://upload.wikimedia.org/'));assert.ok(p.date && p.caption)}
})
test('Both directions remain continuous round all 18 built rims, with no inward or diagonal leak',()=>{
 const r=JSON.parse(execFileSync(process.execPath,['tools/independence-passage.mjs']))
 assert.equal(r.fixtures,18);assert.equal(r.segmentsAround,25920);assert.equal(r.diagonalBlocked,25920)
 assert.equal(r.inwardBlocked,25920);assert.ok(r.minRimHeightM>.19 && r.maxRimHeightM<1.20)
})
test('The plaza tree exclusion follows the bowl and the actual planted rim radii, but not the adjacent path',()=>{
 assert.equal(skylights.length,17);assert.ok(inPlazaFixture(...fountainCentre));assert.ok(!inPlazaFixture(-567,1280))
 for(const [x,z,r] of plazaObstacles){assert.ok(inPlazaFixture(x+r-.02,z));assert.ok(!pass(x,z))}
 const grove=readFileSync('src/trees.js','utf8');assert.match(grove,/if \(inPlazaFixture\(x,z\)\) continue/)
})
