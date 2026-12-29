import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { wheel } from '../src/additions/gorky-wheel.js'
import { center, guard, localAt } from '../src/wheelGround.js'
import { ground } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { locations, projectSpot, stillLens } from '../src/visitSpots.js'

const scale = 1e-4
const snapshot = visitFor('gorky-wheel')
const model = wheel()
model.position.y = ground(...center)
model.updateMatrixWorld(true)
function measure(i, to, name, override) {
 const lens = stillLens(snapshot.views[i-1].pose)
 const spot = locations[snapshot.id][i].find(s=>s.to===to)
 assert.ok(spot)
 const at = override ?? spot.at
 const [x,z,h] = at
 const xyz = new Vector3(x, ground(x,z)+h, z)
 const raycast = new Raycaster()
 // Reproject from the semantic anchor and reconstruct the visitor's ray.
 const ndc = projectSpot(snapshot,{at},lens)
 raycast.setFromCamera(ndc,lens)
 const hit = raycast.intersectObjects(model.children)[0]
 return {view:i, target:to, aim:at, camera:lens.position.toArray(), anchorDistanceM:lens.position.distanceTo(xyz),
   hit: hit ? {name:hit.object.name, travelM:hit.distance, xyz:hit.point.toArray(),
     normalOffsetToAnchorM:hit.point.distanceTo(xyz), meshLocalCenter:hit.object.position.toArray()} : null,
   nDC:[ndc.x,ndc.y], expected:name}
}
export function inspectWheelPins() {
 const newHits=[measure(2,3,'2026 front axle plaque'),measure(5,8,'public-facing fence post'),
  measure(8,9,'public-facing fence post'),measure(9,8,'public-facing fence post')]
 for(const item of newHits) {
  assert.equal(item.hit?.name,item.expected)
  assert.ok(item.hit.normalOffsetToAnchorM < scale, JSON.stringify(item))
 }
 const corner=newHits[1].hit
 assert.deepEqual([corner.meshLocalCenter[0],corner.meshLocalCenter[2]],guard)
 // All front vertical posts are farther than (or part of) this first support's corner.
 const camera=new Vector3(...newHits[1].camera)
 const position = new Vector3()
 for(const p of model.children.filter(p=>p.name==='public-facing fence post')) {
  p.getWorldPosition(position)
  if(p.position.x===guard[0]) continue
  assert.ok(Math.hypot(position.x-camera.x,position.z-camera.z) > corner.travelM)
 }
 assert.ok(localAt(...snapshot.views[4].pose.slice(0,2))[1]>guard[1])
 const oldHits=[measure(2,3,'2026 front axle plaque',[1138.96,402.24,27]),measure(5,8,'public-facing fence post',[1147.35,401.31,1.1])]
 // The R3 snapshot records no hit on the retired ray. R4 added material at
 // its destination, so replaying that obsolete ray may now hit a tie.
 const historical=JSON.parse(readFileSync(new URL('../docs/evidence/gorky-wheel/r3-surface-hits.json',import.meta.url)))
 assert.equal(historical.original[0].hit,null)
 assert.ok(oldHits[0].hit===null||oldHits[0].hit.name.startsWith('rotor inner tie '))
 assert.ok(oldHits[1].hit.normalOffsetToAnchorM>19)
 return {units:'m', code:'Unsubstituted meshes from branch; camera and projection use the same ground as public viewpoints. Geo measurements describe the model only.',
  maxSurfaceErrorM:Math.max(...newHits.map(x=>x.hit.normalOffsetToAnchorM)), original:historical.original, priorAnchorsReplayedOnCurrentMesh:oldHits, corrected:newHits}
}
if(process.argv[1]?.endsWith('/wheel-spot-hits.mjs')) console.log(JSON.stringify(inspectWheelPins(),null,2))
