import { test } from 'node:test'
import { strict as a } from 'node:assert'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { gateAt, gateLocal, gorky, fixedIronBays, stair } from '../src/gorkyGround.js'
import { pass, surface, walkStep } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { locations, stillLens, projectSpot } from '../src/visitSpots.js'
const v=visitFor('gorky-park-gates')
test('Gorky #62 covers ten independent eye-height views with photo returns and anchors',()=>{
  a.equal(v.views.length,10)
  for (const [i,s] of v.views.entries()) {
    a.equal(s.pose[2],1.77)
    a.ok(pass(...s.pose.slice(0,2)))
    a.ok(v.photos.some(q=>q.photo===s.match))
    const spots=locations[v.id][i+1]
    a.ok(spots?.length)
    const mark=projectSpot(v,spots[0],stillLens(s.pose,surface))
    a.ok(Math.abs(mark.x)<.98&&Math.abs(mark.y)<.94, JSON.stringify({i:i+1, mark}))
  }
})
test('Gorky #62 resolves original attribution and derivative hashes',()=>{
  const sources=JSON.parse(readFileSync('docs/gorky-park-gates-photos.json'))
  a.equal(new Set(sources.map(f=>f.page)).size,sources.length)
  for(const f of sources){
    a.match(f.page,/commons\.wikimedia\.org/);a.match(f.canonical_original,/upload\.wikimedia\.org/)
    a.match(f.LicenseShortName,/CC BY|CC0/);a.ok(f.DateTimeOriginal)
    a.equal(createHash('sha256').update(readFileSync('public/'+f.photo)).digest('hex'),f.derivativeSha256)
  }
})
test('Gorky #62 matches park bridge formula and stops at both banks, gates and pavilion surrounds',()=>{
  a.equal(gorky.bridge.id,167533238)
  const r=execFileSync(process.execPath,['tools/gorky-audit.mjs'],{encoding:'utf8',timeout:40000})
  const z=JSON.parse(r)
  a.equal(z.throughRoutes.length,10)
  a.ok(z.blockedSamples>700&&z.rays>1350&&z.maxSupportDeltaM<.036)
  a.equal(z.geometry.meshBatches>8,true)
})
test('Gorky #62 permits only middle portal, with five park-side risers and no hidden room',()=>{
  a.ok(pass(...gateAt(0,.0)))
  for(const s of fixedIronBays) {
    const [p,q]=s, u=(p[0]+q[0])/2
    a.equal(pass(...gateAt(u,0)),false)
    const [x,z]=gateAt(u,-.42)
    a.equal(walkStep(x,z,surface(x,z),...gateAt(u,0)),null)
  }
  a.equal(stair.count,5);a.equal(stair.rise,.75)
  for(const g of gorky.pavilions){ a.equal(g.columns.length,6);a.equal(pass(...gateAt(...g.center)),false) }
})
