import test from 'node:test'
import assert from 'node:assert/strict'
import { city, ground, pass, surface, islandSpan, deckAt, lengthOfSpan, spanWidth } from '../src/geo.js'
import { railing } from '../src/bridge.js'

test('The bridge is tied to its OSM way and the full deck can be walked above water', () => {
  assert.equal(islandSpan[7], 258255181)
  assert.ok(city.roads.includes(islandSpan))
  assert.equal(islandSpan[3].length, 4)
  assert.ok(lengthOfSpan > 51 && lengthOfSpan < 55)
  const [x, z, u, v] = islandSpan[3]
  let prev = ground(x, z)
  for (let j = 0; j <= 240; j++) {
    const t = j / 240,
      a = x + (u - x) * t,
      b = z + (v - z) * t
    assert.ok(pass(a, b), 'walk interrupted at ' + t)
    const y = surface(a, b)
    assert.ok(Math.abs(y - prev) < 0.08, 'abrupt step')
    if (j && j < 240) assert.ok(Math.abs(deckAt(t) - y) < 0.0001)
    prev = y
  }
  assert.ok(deckAt(0.5) > ground((x + u) / 2, (z + v) / 2) + 2)
  for (const sign of [-1, 1]) {
    const d = sign * (spanWidth / 2 + 0.4)
    assert.ok(
      !pass((x + u) / 2 - (d * (v - z)) / lengthOfSpan, (z + v) / 2 + (d * (u - x)) / lengthOfSpan),
    )
  }
})

test('The precomputed Sculta railing has finite nondegenerate closed triangles', () => {
  const mesh = railing(),
    { position: p, normal: n } = mesh.attributes
  assert.ok(p.count > 300 && p.count < 6000)
  assert.ok(p.array.every(Number.isFinite) && n.array.every(Number.isFinite))
  const edges = new Map()
  for (let i = 0; i < p.count; i += 3) {
    const key = (j) => [p.getX(j), p.getY(j), p.getZ(j)].join()
    for (let j = 0; j < 3; j++) {
      assert.ok(Math.hypot(n.getX(i + j), n.getY(i + j), n.getZ(i + j)) > 0.999)
      const edge = [key(i + j), key(i + ((j + 1) % 3))].sort().join('/')
      edges.set(edge, (edges.get(edge) || 0) + 1)
    }
  }
  assert.ok([...edges.values()].every((n) => n === 2))
  mesh.computeBoundingBox()
  const { min, max } = mesh.boundingBox
  assert.ok(min.x === -1 && max.x === 1 && min.y === 0 && max.y > 1 && max.y < 1.3)
})

import { spanPoint, apronLength, approachY, groundTriangle, onSpan, walkStep } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { stillLens, locations } from '../src/visitSpots.js'
import { plantedInMemorialApproach } from '../src/bridgeApproach.js'

test('Both landings meet the triangulated terrain and the deck across their full width',()=>{
  for(const end of [0,lengthOfSpan]) {
    const s=end+(end ? 1:-1)*apronLength
    for(let i=0;i<=100;i++) {
      const q=-2.24+4.48*i/100, pos=spanPoint(s,q)
      assert.ok(Math.abs(approachY(s,q)-groundTriangle(...pos))<1e-12)
      assert.ok(Math.abs(approachY(end,q)-deckAt(end ? 1:0))<1e-12)
    }
  }
})
test('The eight bridge cameras use eye height above the walking surface, the crest faces the chapel',()=>{
  const v=visitFor('bridge')
  assert.equal(v.views.length,8)
  for(const [i,view] of v.views.entries()){
    const [x,z,h]=view.pose
    assert.ok(pass(x,z),view.title)
    assert.ok(h>=1.6 && h<=1.75)
    assert.ok(Math.abs(stillLens(view.pose).position.y - surface(x,z) - h)<1e-12)
    assert.deepEqual(locations.bridge[i+1][0].at,view.pose.slice(3))
  }
  const crest=v.views[5].pose
  assert.ok(Math.abs(onSpan(crest[0],crest[1])-.5)<.005)
  assert.ok(Math.hypot(crest[3]+151.79,crest[4]+321.57)<.01)
  assert.equal(plantedInMemorialApproach(-131,-316),true)
  assert.equal(plantedInMemorialApproach(-131,-337),false)
})
test('Distinct visible comparison references include a credited original and a railing-foot detail crop',()=>{
  const v=visitFor('bridge'), fx=v.views[3]
  assert.match(fx.compareCrop,/^gallery\/bridge-rail-foot-detail\.jpg$/)
  assert.ok(fx.compareAlt.length>30)
  assert.ok(v.photos.every(p=>new URL(p.original).protocol==='https:' && p.year>=2000))
  assert.ok(v.photos.some(p=>p.credit==='Nasta Falei'))
  assert.ok(v.views.every(view=>v.photos.some(p=>p.photo===view.match)))
})

test('Actual movement controller reaches the opposite landing and returns on each lane',()=>{
  for (const side of [-1.65,-.8,0,.8,1.65]) {
    const run=lengthOfSpan+8, steps=Math.ceil(run/.18)
    let [x,z]=spanPoint(-4,side), y=surface(x,z)
    const start=[x,z,y]
    for(const dir of [1,-1]) for(let j=1;j<=steps;j++){
      const s=(dir===1?j:steps-j)*run/steps-4, [u,v]=spanPoint(s,side)
      const floor=walkStep(x,z,y,u,v)
      assert.ok(Number.isFinite(floor),'blocked: '+[s,side,dir])
      assert.ok(Math.abs(floor-y)<.07,'step: '+[s,side,dir,floor-y])
      x=u;z=v;y=floor
    }
    assert.deepEqual([x,z,y],start)
  }
})

import {audit as auditBridgeEdges} from '../docs/qa-48/check-walk-edges.mjs'

test('Finite rails retain the floor through lateral, diagonal and skimming steps; both open ends stay walkable',()=>{
  const r=auditBridgeEdges()
  assert.equal(r.original.stepResult,null)
  assert.equal(r.fiveMetreTransverseRuns.length,4)
  assert.ok(r.fullSpan.stations>660 && r.fullSpan.transverse>3900 && r.fullSpan.diagonal>5200)
  assert.equal(r.throughWalks.length,10)
})
