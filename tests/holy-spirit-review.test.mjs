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
  assert.deepEqual(locations[v.id][1].map(s=>s.to),[3,4])
  assert.ok(v.views.every(view=>!view.interior))
})
