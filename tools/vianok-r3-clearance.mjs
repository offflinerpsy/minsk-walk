import {Scene,Raycaster,Triangle,Vector3,PerspectiveCamera} from 'three'
import assert from 'node:assert/strict'
import {ground} from '../src/geo.js'
import {installVianok} from '../src/additions/vianok-fountain.js'
import {center,radius,jet,jetAngles,cameraViews,bronze,sculptureCentres} from '../src/additions/vianok-layout.js'
const scene=new Scene(),f=installVianok(scene,ground,[null,null]),level=ground(...center)
scene.updateMatrixWorld(true)
const rock=f.group.getObjectByName('figure-supports'), gran=f.group.getObjectByName('coping')
const surfaces=['bronze-poses','patina-details','figure-supports'].map(n=>f.group.getObjectByName(n))
const V=(x,y,z)=>new Vector3(x,y,z),point=([x,z,h])=>V(x,ground(x,z)+h,z)
const cells=new Map(),v=V(0,0,0),h=.65, cell=x=>Math.floor(x/h), key=(x,y,z)=>x+'_'+y+'_'+z
for(const o of surfaces){
 const g=o.geometry,v=j=>V(0,0,0).fromBufferAttribute(g.attributes.position,g.index.getX(j))
 for(let j=0;j<g.index.count;j+=3){
  const a=v(j),b=v(j+1),c=v(j+2),t=new Triangle(a,b,c),q=[a,b,c]
  const x1=cell(Math.min(...q.map(p=>p.x))-.55),x2=cell(Math.max(...q.map(p=>p.x))+.55)
  const y1=cell(Math.min(...q.map(p=>p.y))-.55),y2=cell(Math.max(...q.map(p=>p.y))+.55)
  const z1=cell(Math.min(...q.map(p=>p.z))-.55),z2=cell(Math.max(...q.map(p=>p.z))+.55)
  for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)for(let z=z1;z<=z2;z++){
   const k=key(x,y,z),list=cells.get(k)??[];list.push(t);cells.set(k,list)
  }
 }
}
let sampleCount=0,min=.55,step=0
for(const a of jetAngles){
 let prev
 for(let i=0;i<=260;i++){
  const p=V(...jet(a,i/260))
  if(prev)step=Math.max(step,p.distanceTo(prev))
  prev=p;sampleCount++
  for(const t of cells.get(key(cell(p.x),cell(p.y),cell(p.z)))??[]) {
   const q=t.closestPointToPoint(p,v);min=Math.min(min,q.distanceTo(p))
  }
 }
}
assert.ok(min-step/2>.035,'jet envelope near opaque geometry')
function frameEvidence(pose,aspect,fov){
 const c=new PerspectiveCamera(fov,aspect,.18,1370)
 c.position.copy(point(pose));c.lookAt(point(pose.slice(3)));c.updateMatrixWorld()
 const angle=Math.atan2(c.position.z-center[1],c.position.x-center[0])
 let samples=0,visible=0,profile=0,front=0,yLow=1,yHigh=0
 const g=gran.geometry, xyz=i=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i)).applyMatrix4(gran.matrixWorld)
 const q=new Vector3()
 for(let i=0;i<g.index.count;i+=3){
  const t=new Triangle(xyz(i),xyz(i+1),xyz(i+2)),pt=t.getMidpoint(new Vector3()),N=t.getNormal(q)
  const a=Math.atan2(pt.z-center[1],pt.x-center[0]),yaw=Math.atan2(Math.sin(a-angle),Math.cos(a-angle))
  const r=Math.hypot(pt.x-center[0],pt.z-center[1])
  if(Math.abs(yaw)>.75||r<radius-.39||pt.y<level+.23||N.dot(c.position.clone().sub(pt))<0)continue
  const h=new Raycaster(c.position,pt.clone().sub(c.position).normalize(),0,100).intersectObject(gran)[0]
  if(!h||h.point.distanceTo(pt)>.002)continue
  samples++;const d=pt.clone().project(c),vertical=(1-d.y)/2
  if(Math.abs(d.x)<.93 && vertical>.10 && vertical<.89){
   visible++;if(N.y>.39&&pt.y>level+.45)profile++;else if(N.y<.39)front++
   yLow=Math.min(yLow,vertical);yHigh=Math.max(yHigh,vertical)
  }
 }
 return {aspect,fov,nearFaceRayHits:samples,visibleAboveBottomControl:visible,visibleTopProfile:profile,visibleVerticalStone:front,bandY:[yLow,yHigh]}
}
const old=[632.8,46.2,1.06,639.6,37.5,.95],current=cameraViews[1][1]
const p=[1.6,390/362.90625,918/875]
const cases=p.map((a,i)=>{let F=i?Math.min(97,Math.max(55,2*Math.atan(.735/a)*180/Math.PI)):55;return {display:i===0?'offline poster':i===1?'390×844 live':'1350×875 live',before:frameEvidence(old,a,F),after:frameEvidence(current,a,F)}})
assert.ok(cases.every(x=>x.after.visibleTopProfile>=18&&x.after.visibleVerticalStone>=22&&x.after.visibleAboveBottomControl>x.before.visibleAboveBottomControl),JSON.stringify(cases))
const supports=[]
for(const [name,u,b,y] of [['high',sculptureCentres.raised,.06,.576],['low',sculptureCentres.lower,.27,.503]]){
 const [x,z]=bronze(u,b)
 const s=new Raycaster(V(center[0]+x,level+2,center[1]+z),V(0,-1,0),0,4).intersectObject(rock)[0]
 assert.ok(s)
 const gap=y-(s.point.y-level)
 assert.ok(gap<.035&&gap>-.25,[name,gap])
 supports.push({figure:name,stoneTriangle:s.faceIndex,verticalAtPelvisBase:gap})
}
console.log(JSON.stringify({method:'Actual first front triangle of near coping in 3 camera projections. Pixel band normalized from top. Minimum jet-to-triangle at 260 steps per arc via spatial lookup, conservative lower bound subtracts half longest sample interval. Source geometry model, not field dimensions.',beforePose:old,afterPose:current,cases,supports,jetClearance:{sampleCount,arcs:jetAngles.length,maxSampleSpacingMetres:step,minBoundedPointSampleMetres:min,continuousLowerBoundMetres:min-step/2,maxRadialMetres:8.52}},null,2))
