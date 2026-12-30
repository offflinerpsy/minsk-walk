import * as T from 'three'
import {stationStop,stationStopState,stationXYZ,createStationBus} from './additions/station-stop.js'
import {stationRiderPose,stationRiderDimensions} from './additions/station-stop-rider.js'
export function boardingClock(queue=6) {
 let time=0, active=queue
 return {read:()=>stationStopState(time,0,active),tick(dt,hold){
  if(!hold)time+=Math.min(.085,Math.max(0,dt));return this.read()
 },setQueue(n){if(n!==0&&n!==stationStop.maxQueue)throw new RangeError('queue');active=n;time=0},
 get queue(){return active},get time(){return time}}
}
const COLORS=[0x566f61,0x3c5475,0xb07658,0xccb082,0x575477,0x5d706b]
export function stationScene(scene,ground) {
 const clock=boardingClock(), domain=new T.Group(), {bus,opening}=createStationBus()
 const [bx,bz]=stationXYZ(0,0),baseY=ground(bx,bz)
 const actors=Array.from({length:stationStop.maxQueue},(_,i)=>{
  const host=new T.Group(),parts={}
  const materials=[COLORS[i],0x343e49,0xbd9f88].map(color=>new T.MeshStandardMaterial({color}))
  for(const [name,dim] of Object.entries(stationRiderDimensions)){
   const m=new T.Mesh(name==='head'?new T.SphereGeometry(dim[0]/2,12,8):new T.BoxGeometry(...dim),
    materials[name==='head'?2:/shoe|calf|thigh/.test(name)?1:0]);m.castShadow=true
   host.add(m);parts[name]=m
  }
  domain.add(host);return {host,parts}
 })
 domain.add(bus);scene.add(domain)
 const aisleMin=stationStop.curb-1.25,aisleMax=stationStop.curb+.01,from=-5.75,to=.79
 const [cx,cz]=stationXYZ((aisleMin+aisleMax)/2,(from+to)/2)
 const deck=new T.Mesh(new T.BoxGeometry(aisleMax-aisleMin,.14,to-from),new T.MeshStandardMaterial({color:0x9d9291}))
 deck.position.set(cx,baseY+.07,cz);deck.rotation.y=stationStop.routeYaw;deck.receiveShadow=true;domain.add(deck)
 let moving=clock.read();domain.visible=false
 function update(dt,camera,enabled,hold) {
  const close=Math.hypot(camera.position.x-bx,camera.position.z-bz)<125
  const visible=enabled&&close
  moving=clock.tick(dt,!visible||hold);domain.visible=visible
  if(!visible)return moving
  const {pose,yaw,riders}=moving
  // The source specifies a horizontal boarding datum. On the sloping
  // through-lane, seat the wheels on the local grade and fade the pitch to
  // exactly zero during the stationary door sequence.
  const [rear,front]=bus.userData.axles
  const backY=ground(...stationXYZ(0,moving.offset+rear)),frontY=ground(...stationXYZ(0,moving.offset+front))
  const grade=(frontY-backY)/(front-rear), motion=Math.min(1,moving.speed/2)
  const propY=backY-rear*grade,y=baseY+motion*(propY-baseY)
  bus.visible=moving.busVisible;bus.position.set(pose[0],y,pose[2])
  bus.rotation.set(-Math.atan(grade)*motion,yaw,0,'YXZ');opening(moving.opening)
  bus.updateMatrixWorld(true)
  actors.forEach(({host,parts},i)=>{
   const r=riders[i];host.visible=!!r?.visible
   if(!host.visible)return
   const f=stationRiderPose(r,moving.time)
   if(r.phase==='riding'){
    host.position.fromArray(f.origin);bus.localToWorld(host.position)
    host.rotation.set(bus.rotation.x,yaw+f.yaw,0,'YXZ')
   }else{
    host.position.set(r.position[0],baseY+f.origin[1],r.position[2]);host.rotation.set(0,yaw+f.yaw,0,'YXZ')
   }
   for(const [name,m] of Object.entries(parts)){
    const s=f.parts[name];m.position.fromArray(s.p);m.quaternion.fromArray(s.q)
    if(s.length)m.scale.y=s.length/stationRiderDimensions[name][1]
   }
  })
  return moving
 }
 return {clock,update}
}
