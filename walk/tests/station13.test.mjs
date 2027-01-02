import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { ground, pass } from '../src/geo.js'
import { stationModels } from '../src/station.js'
import { stationHallLight } from '../src/stationHall.js'
import { portalLight } from '../src/stationPortal13.js'

const model = stationModels.find(m => m.id === 'station').make()
model.position.y = ground(model.position.x,model.position.z)
model.updateMatrixWorld(true)
const exterior = model.children.filter(m => m.isMesh)
for(const m of exterior)m.material.side = T.DoubleSide
function ray(x,y,z=32){
  const eye = model.localToWorld(new T.Vector3(x,y,z))
  const direction = new T.Vector3(0,0,-1).applyQuaternion(model.quaternion)
  return new T.Raycaster(eye,direction,0,7).intersectObjects(exterior,false)
}
const code = hit => hit.object.userData.avenueFinish
const near = (a,b) => assert.ok(Math.abs(a-b)<.001, a+' vs '+b)

test('both portal openings see the rear doors through a real recess between the glass bays',()=>{
  for(const side of [-1,1]){
    const pane=ray(side*1.04,2.12)[0]
    const rear=ray(side*2.49,2.12)[0]
    assert.equal(code(pane),226)
    assert.equal(rear.object.material.color.getHex(),0x26323b)
    near(rear.distance-pane.distance,1.452)
    assert.equal(code(ray(side*2.49,3.55)[0]),226)
    assert.equal(code(ray(side*2.49,3.232)[0]),230)
    assert.equal(code(ray(side*3.65,2.2)[0]),226)
  }
})

test('four steel pulls stand out from the enamel and leave hand clearance behind the grip',()=>{
  for(const side of [-1,1])for(const d of [-.039,.039]){
    const hits=ray(side*(5.12+d),1.97)
    const grip=hits[0],stile=hits.find(h=>code(h)===230)
    assert.equal(code(grip),227)
    assert.ok(stile.distance-grip.distance>.105)
    const back=hits.filter(h=>code(h)===227).at(-1)
    assert.ok(stile.distance-back.distance>.07)
  }
})

test('the stair nosings sit on the six treads and stop short of the facade',()=>{
  for(let i=0;i<6;i++){
    const origin=model.localToWorld(new T.Vector3(0,2,30.642-.4*i))
    const hits=new T.Raycaster(origin,new T.Vector3(0,-1,0),0,3).intersectObjects(exterior,false)
    assert.equal(hits[0].object.material.color.getHex(),0xf0bd49)
    near(hits.find(h=>code(h)===232).distance-hits[0].distance,.004)
  }
})

test('five ground-level cameras face the intended doorway, hardware, fascia and curtain wall',()=>{
  const views=[
    [[-388.4998,1773.3481,1.77,-395.0987,1782.0558,3.3412],0xbd1e35],
    [[-396.9432,1776.4605,1.77,-399.72,1780.48,2.081],0x96a0a4],
    [[-388.6795,1778.9497,1.77,-392.8229,1782.8196,2.2177],0x26323b],
    [[-393.2332,1771.3968,1.77,-395.3313,1781.4592,4.7051],0x9e6d65],
    [[-390.3127,1767.7522,1.77,-396.7812,1783.751,8.5148],0x637987],
  ]
  const at=(x,z,h)=>new T.Vector3(x,ground(x,z)+h,z)
  for(const [pose,paint] of views){
    const eye=at(...pose)
    assert.ok(pass(eye.x,eye.z))
    const direction=at(...pose.slice(3)).sub(eye).normalize()
    const hit=new T.Raycaster(eye,direction).intersectObject(model,true)[0]
    assert.equal(hit.object.parent,model)
    assert.equal(hit.object.material.color.getHex(),paint)
  }
})

test('station finishes are disjoint from the atrium and remain nondegenerate in Float32 world coordinates',()=>{
  const meshes=exterior.filter(m=>m.userData.avenueFinish)
  assert.deepEqual(meshes.map(m=>m.userData.avenueFinish).sort(),[226,227,228,229,230,231,232,233,234])
  assert.ok(stationHallLight.includes(portalLight))
  assert.ok(!portalLight.includes('uniform sampler'))
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  let triangles=0
  for(const mesh of meshes){
    const {index,attributes:{position}}=mesh.geometry
    triangles+=index.count/3
    const point=(v,i)=>v.fromBufferAttribute(position,index.getX(i)).applyMatrix4(mesh.matrixWorld)
      .set(Math.fround(v.x),Math.fround(v.y),Math.fround(v.z))
    for(let i=0;i<index.count;i+=3){
      point(a,i);point(b,i+1);point(c,i+2)
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14)
    }
  }
  assert.ok(triangles<4500)
})
test('glazing selects one finish even between neighbouring representable float values',()=>{
  assert.match(portalLight,/material13=floor\(liteSeed\+\.5\)/)
  assert.doesNotMatch(portalLight,/liteSeed\s*==/)
  for(let code=226;code<=234;code++){
    for(const error of [-.00003,0,.00003])assert.equal(Math.floor(Math.fround(code+error)+.5),code)
  }
})
