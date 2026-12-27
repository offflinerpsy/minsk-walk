import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { landmark } from '../src/landmarks.js'
import { pass, ground, blockedSurface } from '../src/geo.js'
import { roadHeight } from '../src/curbs.js'
import { stillLens } from '../src/visitSpots.js'
import { visitFor } from '../src/visitData.js'
const m=landmark('mary'), v=visitFor('mary')
m.updateMatrixWorld(true)
const ray=(x,y)=>new T.Raycaster(new T.Vector3(x-.55,y,33),new T.Vector3(0,0,-1)).intersectObject(m)[0]
test('Mary has a real doorway setback and a capped, non-enterable threshold',()=>{
  const leaf=ray(.36,2.4), rim=ray(1.31,2.4),wall=ray(2.48,2.4)
  assert(leaf&&rim&&wall)
  // Only the rear metal leaf (or its grille) should intercept this sightline.
  assert(leaf.point.z<20.75 && leaf.point.z>20.4,leaf.point.z)
  // Stone surrounds and the freestanding iron fence read in front of the leaf.
  assert(rim.point.z-leaf.point.z>.80)
  assert(wall.point.z-leaf.point.z>.80)
  assert(v.views.every(p=>!p.interior))
})
test('Mary cameras occupy exterior space; approach and paired towers are seen from street eye level',()=>{
  for(const {pose:[x,z,h]} of v.views){
    assert(pass(x,z)&&!blockedSurface(x,z))
    assert(h>1 && h<22)
  }
  for(const i of [1,2,3]){
    const [x,z,h]=v.views[i].pose
    assert(Math.abs(ground(x,z)+h-roadHeight(x,z)-1.70)<.006)
  }
})
test('Both sacred and civic landmarks fit the plaza frame, in their photographed left/right order',()=>{
  const cam=stillLens(v.views[0].pose)
  const proj=(x,z,abs)=>new T.Vector3(x,ground(x,z)+abs,z).project(cam)
  const hall=proj(-58.54,382.75,27), church=proj(-140.6,421.6,27)
  for(const p of [hall,church]) assert(Math.abs(p.x)<.97 && Math.abs(p.y)<.96 && p.z>0 && p.z<1)
  assert(hall.x+.15<church.x)
})
test('Mary geometry: two equal dark cap peaks and a lower central pediment, not the Holy Spirit roof',()=>{
  const extent =new T.Box3().setFromObject(m).max.y
  assert(extent>36&&extent<37)
  const top=(x,z)=>new T.Raycaster(new T.Vector3(x-.55,45,z),new T.Vector3(0,-1,0)).intersectObject(m)[0].point.y
  const a=top(-8.68,14.62),b=top(8.68,14.62),c=top(0,16.32)
  assert(Math.abs(a-b)<.02 && a-c>6 && c>27)
})
