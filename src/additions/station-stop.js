import * as T from 'three'
import { createBus } from './maz203.js'
import { stepStart, stepEnd, thresholdBody, sidewalk } from './station-stop-rider.js'

// OSM 524884107, eastbound only. Local X negative is the platform side, +Z leads.
const roadA = [-491.01552, 1710.97038], roadB = [-405.15219, 1738.18323]
const length = Math.hypot(roadB[0]-roadA[0], roadB[1]-roadA[1])
const fx = (roadB[0]-roadA[0])/length, fz = (roadB[1]-roadA[1])/length
const point = [-444.48678,1725.43938]
export const stationStop = Object.freeze({
  platform: Object.freeze([53.8913798,27.5501732]), osmPlatform: 320718946, osmStop: 5086754219,
  osmWay:524884107, laneOffset:3.7, curb:-1.55, door:-.39,
  width:1.37, clearOpenWidth:1.172, bottom:.34, top:2.62, doorPlane:-1.252, bodyRadius:.21,
  routeYaw:Math.atan2(fx,fz), maxQueue:6,
})
const {door,curb,width,bottom,top,doorPlane}=stationStop
const bound = (v,a,b)=>Math.min(b,Math.max(a,v))
const ramp = t => bound(t,0,1)
const smooth = t => ramp(t)**2 * (3-2*ramp(t))
export const stationXYZ = (x, z) => [
  point[0] + fx*z + fz*(x-stationStop.laneOffset),
  point[1] + fz*z - fx*(x-stationStop.laneOffset),
]
const apron = curb-.55, waitX=apron-.53, stride=.86
const seats = [1.375,.825,.275,-.275,-.825,-1.375]
const leg=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*ramp(t))
const ride = i => [.42,bottom,door+seats[i]]
const wait = i => [waitX,sidewalk,door-.23-i*stride]
const course = i => [wait(i),[waitX,sidewalk,door],[apron,sidewalk,door],[stepStart,sidewalk,door],
  [stepEnd,bottom,door],[-.56,bottom,door],[-.56,bottom,door+seats[i]],ride(i)]
function segment(a,b,i) {
  return i===4?1.9:Math.hypot(...b.map((v,k)=>v-a[k]))
}
const scale = i => course(i).slice(1).reduce((s,p,j)=>s+segment(course(i)[j],p,j+1),0)
const trip = (i,m) => {
  const path=course(i)
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j], dist=segment(a,b,j)
    if(m<=dist){
      const p=m/dist
      if(j===4){
        const [x,y]=thresholdBody(p)
        return {local:[x,y,door],step:p,yaw:Math.PI/2}
      }
      return {local:leg(a,b,p),step:null,yaw:Math.atan2(b[0]-a[0],b[2]-a[2])}
    }
    m-=dist
  }
  return {local:ride(i),step:null,yaw:Math.PI/2}
}
const intake = q => {
  const spans=[], boards=8.4
  let start=boards
  for(let i=0;i<q;i++){
    const distance=scale(i), finish=start+distance/1.32
    spans.push({start,finish,distance})
    start=finish+.24
  }
  return {spans, boards, closes:start+.66, duration:start+.66+1.3+6.9}
}
// Pure clock in seconds, route station in metres (offset for the complete bind), queue length.
// A cycle models two distinct vehicles, never rewinds a visible one to the start; outside
// the lane limits the old car is inactive and the next vehicle enters from the upstream edge.
export function stationStopState(time, distance=0, queue=4) {
  if(![time,distance,queue].every(Number.isFinite))throw new RangeError('finite time, distance and queue required')
  // Bounded to the verified straight section. This is a scene-relative origin, not GPS.
  if (Math.abs(distance) > 5) throw new RangeError('stop offset must be within ±5 metres')
  const q=bound(Math.trunc(queue),0,stationStop.maxQueue),{spans,boards,closes,duration}=intake(q)
  const cycle=Math.floor(time/duration), t=time-cycle*duration, departure=closes+1.3
  let along=0, speed=0, opening=0, phase='boarding', busVisible=true
  if(t<4){phase='approach';along=-27.5+t*5;speed=5}
  else if(t<7){phase='brake';const b=7-t;along=-5*b*b/6;speed=5*b/3}
  else if(t<boards){phase='opening';opening=smooth((t-7)/(boards-7))}
  else if(t<closes){opening=1}
  else if(t<departure){phase='closing';opening=1-smooth((t-closes)/(departure-closes))}
  else if(t<departure+6){phase='departure';const e=t-departure;speed=Math.min(5, e*1.25);along=e<4?.625*e*e:10+(e-4)*5}
  else {phase='headway';along=20;busVisible=false}
  const riders=spans.map(({start,finish},i)=>{
    const phase=t<start?'waiting':t<finish?'boarding':'riding'
    const motion=phase==='boarding'?trip(i,(t-start)*1.32):{local:phase==='waiting'?wait(i):ride(i),step:null,yaw:Math.PI/2}
    const {local}=motion
    const [x,z]=stationXYZ(local[0],local[2]+distance+(phase==='riding'?along:0))
    return {id:i,phase,...motion,position:[x,local[1],z],visible:busVisible||phase!=='riding'}
  })
  const [x,z]=stationXYZ(0,along+distance)
  return {time:t,cycle,duration,phase,busVisible,pose:[x,0,z],offset:along+distance,yaw:stationStop.routeYaw,
    speed,opening,waiting:riders.filter(p=>p.phase==='waiting').length,boarded:riders.filter(p=>p.phase==='riding').length,riders}
}

// Clip a prism from the existing painted MAZ surfaces without moving or replacing the
// asset elsewhere in Minsk. For each triangle retain each outside fragment only once.
const cutout = [
  [[0,-3,-1.248],[1,bottom-.02,top],[2,door-width/2,door+width/2]],
  [[0,-1.248,.96],[1,bottom-.02,top],[2,door-1.73,door+1.73]],
]
function split(poly, axis, value, sign) {
  const inn=[],out=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    const da=sign*(a[axis]-value),db=sign*(b[axis]-value)
    ;(da>=0?inn:out).push(a)
    if((da>=0)!==(db>=0)){
      const p=leg(a,b,da/(da-db))
      inn.push(p);out.push(p)
    }
  }
  return [inn,out]
}
function carve(poly, limits) {
  const kept=[]
  let rest=poly
  for(const [axis,lo,hi] of limits){
    if(rest.length<3)break
    if(rest.every(v=>v[axis]<lo)||rest.every(v=>v[axis]>hi)){kept.push(rest);rest=[];break}
    for(const [v,s] of [[lo,1],[hi,-1]]){
      const [inside,outside]=split(rest,axis,v,s)
      rest=inside
      if(outside.length>=3)kept.push(outside)
      if(rest.length<3)break
    }
  }
  return kept
}
function carveGeometry(g) {
  const p=g.attributes.position,c=g.attributes.color,n=g.attributes.normal, attrs=[p,c,n]
  const reduced=[[],[],[]]
  for(let i=0;i<p.count;i+=3){
    const poly=[0,1,2].map(j=>attrs.flatMap(a=>[a.getX(i+j),a.getY(i+j),a.getZ(i+j)]))
    for(const face of cutout.reduce((set,box)=>set.flatMap(v=>carve(v,box)),[poly])){
      for(let j=2;j<face.length;j++){
        const A=face[0],B=face[j-1],C=face[j]
        const u=B.slice(0,3).map((v,i)=>v-A[i]),v=C.slice(0,3).map((v,i)=>v-A[i])
        if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-10)continue
        for(const vertex of [A,B,C])for(let k=0;k<3;k++)reduced[k].push(...vertex.slice(3*k,3*k+3))
      }
    }
  }
  const result=new T.BufferGeometry()
  for(let k=0;k<3;k++)result.setAttribute(['position','color','normal'][k],new T.Float32BufferAttribute(reduced[k],3))
  result.computeBoundingSphere()
  return result
}
function block(w,h,d,x,y,z,c,fin=THREE_MAT){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new fin({color:c}))
  m.position.set(x,y,z)
  return m
}
const THREE_MAT=T.MeshStandardMaterial
export function createStationBus() {
  const bus=createBus()
  for(const part of bus.children) {
    const old=part.geometry;part.geometry=carveGeometry(old);old.dispose()
  }
  const doors=new T.Group()
  doors.name='Middle boarding doors'
  for(const sign of [-1,1]){
    const g=new T.Group();g.name=sign<0?'rear leaf':'front leaf'
    const h=top-bottom-.022, w=width/2-.018
    g.add(block(.032,h,w,0,bottom+h/2,0,0xffce28))
    g.add(block(.038,h-.45,w-.095,-.018,bottom+(h+.16)/2,0,0x395468))
    g.add(block(.043,.04,w-.095,-.023,bottom+1.25,0,0x9ea49d))
    doors.add(g)
  }
  bus.add(doors,
    block(2.035,.025,3.46,-.3,bottom-.0125,door,0x454852),
    block(.26,.038,width,doorPlane+.06,bottom-.021,door,0xa6a3a0))
  return {bus, doors, opening(fraction) {
    const p=ramp(fraction)
    doors.children.forEach((g,i)=>{
      const s=i===0?-1:1
      // Simulated inner retracting leaves; opening width is physical clear width.
      g.position.set(doorPlane+.14*p,0,door+s*(width/4+.577*p))
    })
    doors.updateMatrixWorld(true)
  }}
}
