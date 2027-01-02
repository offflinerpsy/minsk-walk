import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { ground, pass, city } from '../src/geo.js'
import { stationModels } from '../src/station.js'
import { stationWalkers, squareLight } from '../src/stationReflections19.js'
import { stationHallLight } from '../src/stationHall.js'
import { addLife } from '../src/life.js'

const station = stationModels.find(m=>m.id==='station').make()
station.position.y=ground(station.position.x,station.position.z)
station.updateMatrixWorld(true)
for(const mesh of station.children) if(mesh.isMesh)mesh.material.side=T.DoubleSide
const local = (x,y,z)=>station.localToWorld(new T.Vector3(x,y,z))
const views=[
  [-383.539,1771.321,1.77,-394.7139,1782.2494,2.6634,1.2],
  [-385.1209,1772.7281,3.6,-394.6233,1782.2777,2.6641,1.06],
  [-397.2035,1773.0369,1.77,-396.3365,1781.6583,4.66,1.48]
]
function camera([x,z,h,X,Z,H,zoom], aspect=1.5){
  assert.ok(pass(x,z))
  const c=new T.PerspectiveCamera(55,aspect,.18,1370)
  c.zoom=zoom
  c.updateProjectionMatrix()
  c.position.set(x,ground(x,z)+h,z)
  c.lookAt(X,ground(X,Z)+H,Z)
  c.updateMatrixWorld(true)
  return c
}
test('both wide poses keep the whole portal inside the 3:2 frame, including the near left pier',()=>{
  for(const pose of views.slice(0,2)){
    const c=camera(pose)
    for(const x of [-7.76,7.76])for(const y of [.92,5.2]){
      const v=local(x,y,26.92).project(c)
      assert.ok(Math.abs(v.x)<.94 && Math.abs(v.y)<.95 && v.z<1)
    }
  }
  const c=camera(views[2])
  const hit=new T.Raycaster(c.position,c.getWorldDirection(new T.Vector3())).intersectObject(station,true)[0]
  assert.equal(hit.object.userData.avenueFinish,229)
})
test('photo comparison maintains the measured 2020 door axes and upper edge within 7 px RMS',()=>{
  const c=camera([...views[1].slice(0,6),1.16],720/436)
  const points=[[-7.76,5.2,26.92,26,103],[0,5.2,27.61,370,112],[7.76,5.2,26.92,565,143]]
  for(const [x,u,v,w] of [[-6.57,111,293,188],[-5.12,178,289,188],[-3.16,263,284,189],[-1.24,327,281,190],
    [1.24,415,275,191],[3.16,458,272,192],[5.12,506,268,192],[6.57,535,265,193]]){
    points.push([x,.92,27.05,u,v],[x,3.18,27.05,u,w])
  }
  let error=0
  for(const [x,y,z,u,v] of points){
    const p=local(x,y,z).project(c)
    error+=(360*(p.x+1)-u)**2+(218*(1-p.y)-v)**2
  }
  const rms=Math.sqrt(error/(2*points.length))
  console.log("Reference RMS, px per coordinate",rms)
  assert.ok(rms<7,String(rms))
})
test('blue plates, relief letters, shadow strokes and support survive world-space baking',()=>{
  function cast(x,y){
    return new T.Raycaster(local(x,y,31),new T.Vector3(0,0,-1).applyQuaternion(station.quaternion),0,6)
      .intersectObjects(station.children,false)
  }
  for(const s of [-1,1]){
    const plate=cast(7.06*s,3.05)
    assert.equal(plate[0].object.material.color.getHex(),0x30558d)
    assert.equal(plate[1].object.userData.avenueFinish,227)
    assert.ok(plate.some(h=>h.object.userData.avenueFinish===229))
  }
  const shadow=station.children.find(x=>x.material?.color.getHex()===0x523b39)
  assert.ok(shadow.geometry.index.count>600)
  const triangles=station.children.reduce((n,m)=>n+(m.geometry?.index.count??0)/3,0)
  assert.ok(triangles<31500)
})
test('the station reflects moving plaza actors, including those behind the camera, without another scene',()=>{
  const scene=new T.Scene(),c=camera(views[1])
  const update=addLife(scene,city,ground)
  const pool=stationWalkers(scene),{squareFeet,squareCount}=pool.uniforms
  assert.ok(stationHallLight.includes(squareLight))
  update(0,c)
  assert.ok(squareCount.value>0 && squareCount.value<=8)
  assert.equal(stationWalkers(new T.Scene()).uniforms.squareCount.value,0)
  const original=squareFeet.value.slice()
  const eye=station.worldToLocal(c.position.clone())
  let reflected=false
  for(let i=0;i<squareCount.value;i++){
    const p=new T.Vector3().fromArray(original,i*4)
    p.y+=1.63*original[i*4+3]
    if(p.clone().project(c).z<1 && Math.abs(p.clone().project(c).x)<1)continue
    station.worldToLocal(p)
    p.z=2*27.049-p.z
    const pane=eye.clone().lerp(p,(27.049-eye.z)/(p.z-eye.z))
    const ray=local(...pane.toArray()).sub(c.position).normalize()
    const hit=new T.Raycaster(c.position,ray).intersectObject(station,true)[0]
    if(hit.object.userData.avenueFinish===226)reflected=true
  }
  assert.ok(reflected,'off-screen actor reflects into a visible door pane')
  update(4.2,c)
  assert.notDeepEqual(squareFeet.value,original)
  c.position.set(0,10,0)
  update(5,c)
  assert.equal(squareCount.value,0)
})
