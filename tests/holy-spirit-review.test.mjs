import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, houseAt, inRiver } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { locations, stillLens, projectSpot } from '../src/visitSpots.js'

const v = visitFor('holy-spirit')
test('The embankment lens sees distinct bell towers from dry land across water, not an aerial view', () => {
  const view = v.views[1]
  const [x,z,h,a,b] = view.pose
  assert.ok(!houseAt(x,z) && !inRiver(x,z) && h < 2)
  assert.ok(Array.from({length:64},(_,i) => i/64).some(t=>inRiver(x+(a-x)*t,z+(b-z)*t)))
  const lens = stillLens(view.pose, view.lens)
  const yaw = -1.87368
  const base = ground(-52.27,220.69)
  const pins = [-7.28,7.28].map(u => {
    const px = -52.27+u*Math.cos(yaw)+13*Math.sin(yaw)
    const pz = 220.69-u*Math.sin(yaw)+13*Math.cos(yaw)
    return projectSpot(v,{at:[px,pz,base+22-ground(px,pz)]},lens)
  })
  for (const p of pins) assert.ok(Math.abs(p.x)<0.85 && Math.abs(p.y)<0.8)
  assert.ok(Math.abs(pins[0].x-pins[1].x)>.085)
  assert.equal(locations[v.id][2],undefined,'no marker across the silhouette')
})

test('Approach and porch have distinct pairs; the short entrance steps are not a claimed walk upstairs',()=>{
  assert.match(v.views[0].match,/townhall/)
  assert.match(v.views[4].match,/portal/)
  assert.ok(v.views[4].pose[2] < 1.9)
  assert.ok(Math.hypot(v.views[4].pose[0]+68,v.views[4].pose[1]-216) < 17)
  const [stair,roof] = locations[v.id][1]
  assert.equal(stair.label,'Лестница')
  assert.deepEqual(stair.at,[-69.46,215.32,0.9])
  assert.equal(v.views[stair.to - 1].title,'У ступеней входа')
  assert.equal(roof.to,4)
  assert.ok(v.views.every(view=>!view.interior))
})

import { Box3, Vector3 } from 'three'
import { city, pass, project } from '../src/geo.js'
import { landmark } from '../src/landmarks.js'
import { spiritPlacement, spiritAnnexID, spiritAnnex } from '../src/spiritSite.js'

const [type, width, depth, cx, cz, yaw] = spiritPlacement
function placedCathedral() {
  const model = landmark(type, width, depth)
  model.position.set(cx, ground(cx, cz), cz)
  model.rotation.y = yaw
  model.updateMatrixWorld(true)
  return model
}

test('Porch skirt contacts terrain along the whole front, on both sides, without moving the porch surface', t => {
  const m = placedCathedral()
  const mesh = m.getObjectByName('holy-spirit-footing')
  assert.ok(mesh)
  mesh.geometry.computeBoundingBox()
  const b = mesh.geometry.boundingBox
  const world = (u, v, w) => mesh.localToWorld(new Vector3(u, v, w))
  const top = world(0, b.max.y, b.max.z).y
  assert.ok(Math.abs(top - m.position.y - 0.66) < 1e-8)
  const face = []
  for (let i=0; i<=100; i++) {
    const p = world(b.min.x + (b.max.x - b.min.x)*i/100, b.min.y, b.max.z)
    face.push(p.y - ground(p.x, p.z))
  }
  assert.ok(Math.max(...face) <= -0.1, 'entire sampled edge must penetrate terrain')
  const samples = [-10,-7,-4,4,7,10].map(x => {
    const p = world(x/mesh.scale.x, b.min.y, b.max.z)
    return {x, gapM: +(p.y - ground(p.x, p.z)).toFixed(3)}
  })
  t.diagnostic(JSON.stringify({surfaceLocalY:+(top-m.position.y).toFixed(3),frontSamples:face.length,
    maxSignedGapM:+Math.max(...face).toFixed(3),samples}))
})

test('Forecourt and lower-road photographs are distinct; two source-facing cameras stand on a walkable surface', () => {
  const fore = v.views[2]
  assert.ok(v.photos.find(p => p.photo === fore.match)?.source.endsWith('_001_1653.jpg'))
  assert.ok(v.photos.find(p => p.id === 'spirit-approach')?.credit === 'Bestalex')
  assert.match(fore.detail,/не городской подъём от дороги/)
  assert.ok(v.photos.find(p=>p.photo===v.views[4].match).credit==='Iluvatar')
  const [x,z] = project(53.905221, 27.555325)
  assert.ok(Math.hypot(fore.pose[0]-x,fore.pose[1]-z)<0.05)
  for(const {pose} of [fore,v.views[3],v.views[4]]) {
    assert.ok(pass(pose[0],pose[1]) && pose[2]<=1.8)
  }
})

test('Four real lower window sills clear the mapped side annex; both window bands project inside camera 4', t => {
  const model = placedCathedral()
  const b = city.buildings.find(b=>b[0]===spiritAnnexID)
  const surface = []
  spiritAnnex(b, {
    face: (a,b,c) => surface.push(a,b,c),
    quad: (a,b,c,d) => surface.push(a,b,c,d)
  })
  const highest = Math.max(...surface.map(p=>p[1]))
  assert.ok(insideFootprint(b,surface))
  const cam = stillLens(v.views[3].pose, v.views[3].lens)
  const windows = [[],[]]
  model.traverse(n => {
    if (!n.isMesh || Math.abs(n.parent.rotation.y-Math.PI/2)>0.001 ||
        n.material.color.getHex() !== 0x38474e ||
        Math.abs(n.parent.position.z+1.86)>0.001) return
    const bounds = new Box3().setFromObject(n)
    const row = n.position.y<8 ? 0 : 1
    windows[row].push(bounds.min.y)
    const ndc = bounds.getCenter(new Vector3()).project(cam)
    assert.ok(Math.abs(ndc.x)<0.95 && Math.abs(ndc.y)<0.9, 'bay outside the frame')
    if (row===0)
      assert.ok(bounds.min.y - highest >= 0.19, 'annex in front of window sill')
  })
  assert.deepEqual(windows.map(r=>r.length),[4,4])
  t.diagnostic(JSON.stringify({lower:4,upper:4,minSillAboveAnnexM:+(Math.min(...windows[0])-highest).toFixed(3)}))
})

function insideFootprint(b, surface) {
  // Every original OSM corner remains a corner of the built annex, i.e. the
  // simplification lowers this element instead of deleting a mapped building.
  const ring=b[1][0]
  for(let i=0;i<ring.length-2;i+=2)
    if(!surface.some(p=>Math.abs(p[0]-ring[i])<1e-4 && Math.abs(p[2]-ring[i+1])<1e-4)) return false
  return true
}
