import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city,houseAt,project } from '../src/geo.js'
import { stationStop as S, stationXYZ, stationStopState as state, createStationBus } from '../src/additions/station-stop.js'
import { createBus } from '../src/additions/maz203.js'
const hypot=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
const samples = queue => {
 const d=state(0,0,queue).duration
 return Array.from({length:Math.ceil(d*2*50)},(_,i)=>state(i/50,0,queue))
}
test('eastbound mapped outer lane with platform to the right and no mapped footprint collision',()=>{
 const road=city.roads.find(r=>r[4]==='Бобруйская улица' && r[3].includes(-444.5))
 const xyz=(x,z)=>stationXYZ(x,z)
 assert.ok(road?.[6]===1 && road[5]===3)
 const v=road[3].indexOf(-444.5), a=road[3].slice(v-2,v),b=road[3].slice(v+2,v+4)
 const tangent=Math.atan2(b[0]-a[0],b[1]-a[1])
 assert.ok(Math.abs(tangent-S.routeYaw)<.015)
 const [lx,lz]=xyz(0,0),[px,pz]=project(...S.platform)
 const side = (px-lx)*Math.cos(S.routeYaw)-(pz-lz)*Math.sin(S.routeYaw)
 assert.ok(side<-9&&side>-12)
 assert.ok(Math.abs(S.laneOffset+Math.abs(S.curb)-road[1]/2)<1e-8)
 // Test the entire body footprint and both sides of the curb at the allowed bounds.
 for(const delta of [-5,0,5])for(let z=-34;z<=26;z+=.25){
   const p=xyz(0,z+delta),c=xyz(S.curb-.4,z+delta)
   assert.equal(houseAt(...p),undefined);assert.equal(houseAt(...c),undefined)
   for(const x of [-1.275,1.275])assert.equal(houseAt(...xyz(x,z+delta)),undefined)
 }
})
test('two full 50Hz cycles, doors interlocked, counts correct and movement monotonic',()=>{
 const q=4, states=samples(q)
 for(let cycle=0;cycle<2;cycle++){
  const rows=states.filter(s=>s.cycle===cycle)
  assert.deepEqual([...new Set(rows.map(s=>s.phase))],['approach','brake','opening','boarding','closing','departure','headway'])
  assert.equal(rows[0].waiting,q); assert.equal(rows.at(-1).boarded,q)
  for(let j=0;j<rows.length;j++){
   const s=rows[j]
   assert.ok(s.opening>=0&&s.opening<=1)
   if(s.opening>0) {assert.equal(s.speed,0);assert.equal(s.offset,0)}
   if(s.riders.some(p=>p.phase==='boarding')) assert.equal(s.opening,1)
   if(j>0)assert.ok(s.offset>=rows[j-1].offset-1e-8)
  }
 }
 assert.ok(hypot(state(0).pose,state(0,3).pose)>2.999)
 assert.equal(state(0,0,0).waiting,0)
 assert.equal(state(0,0,333).waiting,6)
 assert.throws(()=>state(NaN)); assert.throws(()=>state(2,5.1))
 for(const t of [4,7,8.4])assert.ok(hypot(state(t-1e-5).pose,state(t+1e-5).pose)<.00016)
})
test('no collisions through the queue, tyres, aperture or inner aisle over both cycles',()=>{
 const {bus,opening}=createStationBus();opening(1);bus.updateMatrixWorld(true)
 const axle=bus.userData.axles
 const ray=new T.Raycaster()
 let worst=Infinity, check=0
 for(const s of samples(6)){
  for(const p of s.riders){
   const [x,y,z]=p.local
   if(p.phase==='waiting')assert.ok(x+S.bodyRadius<S.curb)
   if(p.phase==='boarding'){
    assert.equal(s.speed,0);assert.equal(s.opening,1)
    for(const a of axle){
     const tyre=bus.userData.tyreRadius
     assert.ok(Math.abs(z-a)>=tyre+S.bodyRadius || x+S.bodyRadius < -1.224)
    }
    if(x>-1.56&&x<-1.00) {
     assert.ok(Math.abs(z-S.door)+S.bodyRadius<S.width/2)
     assert.ok(y+1.78<S.top)
    }
    // Cast short rays covering torso, shoulder-width and head through the actual opening,
    // not just a bounding box. Deck/legs below 0.45 m are tested against the step separately.
    for(const h of [.45,.85,1.31,1.65])for(const dz of [-.16,0,.16]){
     ray.set(new T.Vector3(x-0.04,y+h,z+dz),new T.Vector3(1,0,0));ray.far=.08
     assert.equal(ray.intersectObjects(bus.children,true).length,0,`mesh at ${x},${y+h},${z+dz}`)
     check++
    }
   }
  }
  for(let i=0;i<s.riders.length;i++)for(let j=i+1;j<s.riders.length;j++){
   const a=s.riders[i],b=s.riders[j]
   const dist=hypot(a.position,b.position);worst=Math.min(worst,dist)
   assert.ok(dist>=2*S.bodyRadius-1e-8,`overlap at t=${s.time}, d=${dist}`)
  }
 }
 assert.ok(worst>=.42);assert.ok(check>1000)
})
test('original mesh stays unmodified; only the cloned middle opening permits rays when open',()=>{
 const original=createBus(),{bus,opening}=createStationBus()
 const ray=new T.Raycaster()
 function through(obj,z,height){
  obj.updateMatrixWorld(true)
  ray.set(new T.Vector3(-1.9,height,z),new T.Vector3(1,0,0));ray.far=1.55
  return ray.intersectObjects(obj.children,true).length
 }
 for(const h of [.52,.92,1.22,1.58,1.9,2.18,2.48])for(const z of [S.door-.43,S.door-.22,S.door+.21,S.door+.43]){
  opening(1);assert.equal(through(bus,z,h),0)
  assert.ok(through(original,z,h)>0)
  opening(0);assert.ok(through(bus,z,h)>0)
 }
 opening(1)
 for(const z of [bus.userData.doors[0],bus.userData.doors[2]])assert.ok(through(bus,z,1.79)>0)
 assert.notEqual(bus.children[0].geometry,original.children[0].geometry)
})

import { stationRiderDimensions, stationRiderPose } from '../src/additions/station-stop-rider.js'
function actualParts(bus) {
 const rows=[]
 bus.updateMatrixWorld(true)
 bus.traverse(m=>{
  if(!m.isMesh)return
  const g=m.geometry, p=g.attributes.position, index=g.index?.array??null
  for(let i=0;i<(index?.length??p.count);i+=3) {
   const v=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,index?index[i+j]:i+j).applyMatrix4(m.matrixWorld))
   const b=new T.Box3().setFromPoints(v)
   if(b.max.x < -1.6 || b.min.x > 1.05 || b.max.z < S.door-1.85 || b.min.z > S.door+1.85)continue
   rows.push({v,b,label:m.name||m.parent.name})
  }
 })
 return rows
}
test('both real soles and articulated body clear the geometry; at least one foot remains planted at the step',()=>{
 const {bus,opening}=createStationBus()
 opening(1)
 const rows=actualParts(bus), boxes=new T.Box3(), broad=new T.Box3(), tiny=new T.Matrix4(), whole=new T.Matrix4(), inv=new T.Matrix4()
 const unit=new T.Vector3(1,1,1),q=new T.Quaternion(),triangle=new T.Triangle()
 const probes=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
 let posed=0, clips=0, twoSupport=0, oneSupport=0, passage=0, minimumLip=Infinity, lip=0
 const n=6
 const duration=state(0,0,n).duration
 for(let t=0;t<duration*2;t+=.0125) {
  const s=state(t,0,n)
  for(const rider of s.riders) {
   if(rider.phase!=='boarding'||rider.local[0]<-1.92)continue
   const pose=stationRiderPose(rider,s.time)
   if(rider.step!==null) {
    passage++
    const grounded=pose.contacts.filter(p=>Math.abs(p.y-.14)<1e-7&&p.longitudinal+.11<=S.curb ||
      Math.abs(p.y-S.bottom)<1e-7&&p.longitudinal-.11>-1.317).length
    assert.ok(grounded>0,`both soles airborne t ${t}, progress ${rider.step}`)
    if(grounded===2)twoSupport++;else oneSupport++
    for(const f of pose.contacts)if(f.longitudinal+.11>=-1.322&&f.longitudinal-.11<=-1.268){
      lip++;minimumLip=Math.min(minimumLip,f.y-.338)
    }
   }
   whole.compose(new T.Vector3(...pose.origin),q.setFromAxisAngle(new T.Vector3(0,1,0),pose.yaw),unit)
   for(const [name,part] of Object.entries(pose.parts)){
    const [w,h,d]=stationRiderDimensions[name]
    const half=new T.Vector3(w/2,(part.length??h)/2,d/2)
    // Shrink by .5 mm to distinguish exact touching on a support surface
    // from penetration by a finite amount (also used for independent audit).
    half.addScalar(-.0005)
    boxes.set(half.clone().negate(),half)
    tiny.compose(new T.Vector3(...part.p),q.fromArray(part.q),unit).premultiply(whole)
    inv.copy(tiny).invert()
    broad.copy(boxes).applyMatrix4(tiny).expandByScalar(.106)
    posed++
    for(const row of rows)if(broad.intersectsBox(row.b)){
      clips++
      for(let i=0;i<3;i++)probes[i].copy(row.v[i]).applyMatrix4(inv)
      triangle.set(...probes)
      assert.ok(!boxes.intersectsTriangle(triangle),`${name} vs ${row.label}, t=${t.toFixed(4)}, phase=${rider.step}, p=${pose.origin}`)
    }
   }
  }
 }
 // Negative control: old reported t=9.48 pose deliberately places the toe
 // through the native threshold. If triangle filtering breaks, this must fail.
 const shoe=new T.Box3(new T.Vector3(-1.535,.207,-.60),new T.Vector3(-1.315,.3009,-.475))
 assert.ok(rows.some(({v})=>shoe.intersectsTriangle(triangle.set(...v))), 'control box reaches real threshold polygon')
 console.log(`threshold OBB: ${rows.length} triangles, ${posed} posed parts, ${clips} narrow checks; ${passage} threshold positions (${oneSupport} one foot, ${twoSupport} two feet), ${lip} probes over the threshold lip; min shoe clearance ${(minimumLip*1000).toFixed(2)} mm`)
 assert.ok(posed>12000&&clips>500&&passage>850&&twoSupport>0&&oneSupport>0&&lip>100&&minimumLip>.042)
})
test('open carved casing 1.37 m is not the usable 1.172 m between the two leaves',()=>{
 const { bus,opening }=createStationBus()
 const ray=new T.Raycaster(), direction=new T.Vector3(1,0,0)
 opening(1);bus.updateMatrixWorld(true)
 for(const y of [.42,1.10,1.8,2.35]){
  let delta=0
  for(let millimetres=0;millimetres<=700;millimetres+=2){
   ray.set(new T.Vector3(-1.73,y,S.door+millimetres/1000),direction);ray.far=1.15
   if(ray.intersectObjects(bus.children,true).length){delta=2*millimetres/1000;break}
  }
  assert.ok(Math.abs(delta-S.clearOpenWidth)<.006)
  assert.ok(S.width-delta>.19)
 }
})
