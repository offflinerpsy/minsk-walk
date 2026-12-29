import { Scene,Raycaster,Vector3 } from 'three'
import { ground,pass,inRiver,walkStep,surface } from '../src/geo.js'
import { statue } from '../src/kupalaParkLayout.js'
import { installKupalaPark } from '../src/additions/kupala-park.js'
import { locations,stillLens } from '../src/visitSpots.js'
import data from '../data/visit-kupala-park.json' with {type:'json'}
import source from '../docs/evidence/kupala-park-r3/camera-source.json' with {type:'json'}
const scene=new Scene();installKupalaPark(scene);scene.updateMatrixWorld(true)
const rock=scene.getObjectByName('kupala-park-8c7365'),cane=scene.getObjectByName('kupala-cane'),parts=cane.geometry.getAttribute('position')
const [x,z]=statue,Y=ground(x,z)+1.04,down=new Vector3(0,-1,0),r=new Raycaster()
const top=(a,b)=>{r.set(new Vector3(a,Y+1,b),down);const h=r.intersectObject(rock)[0];if(!h)throw Error('tip outside rock');return h}
const tests=[],readRaw=i=>new Vector3().fromBufferAttribute(parts,i),unique=new Map()
for(let i=0;i<12*12;i++){const p=readRaw(i);if(p.y<Y+.24)unique.set(p.toArray().join(','),p)}
if(unique.size!==13)throw Error('Missing 12-point ring + center on cap')
function contact(p,part){const h=top(p.x,p.z);tests.push({part,xz:[p.x,p.z],caneY:p.y,stoneY:h.point.y,errorMM:Math.abs(h.point.y-p.y)*1000,stoneFace:h.faceIndex})}
for(const p of unique.values())contact(p,'vertex')
for(let k=0;k<12;k++){
 const i=k*12+6,a=readRaw(i),b=readRaw(i+1),c=readRaw(i+2)
 for(const u of [.16,.31,.56,.79])for(const v of [.11,.22,.6]){
  if(u+v<1)contact(a.clone().multiplyScalar(1-u-v).addScaledVector(b,u).addScaledVector(c,v),'cap face')
 }
}
if(tests.some(t=>t.errorMM>.05))throw Error('gap in cast base '+Math.max(...tests.map(t=>t.errorMM)))
const oldGap=Y+.05-top(x+.48,z+.66).point.y,front=stillLens(data.views[1].pose),axis=new Vector3(x,Y+1.7,z).project(front).x,
  oldStem=new Vector3(x+.39,Y+1.75,z+.38).project(front).x,held=new Vector3(x-.579,Y+1.60,z+.558).project(front).x
if(!(oldStem>axis&&held<axis))throw Error('wrong hand as seen from the avenue')
const c=stillLens(data.views[9].pose,2.2),place=locations['kupala-park'][10][0].at,point=(a,b,h)=>new Vector3(a,ground(a,b)+h,b)
const at=(part,aim)=>{
 const h=new Raycaster(c.position,aim.clone().sub(c.position).normalize()).intersectObjects(scene.children)[0]
 if(!h||h.object.name!==part)throw Error(part+' is not the first seen surface: '+h?.object?.name)
 const screen=h.point.clone().project(c)
 if(Math.abs(screen.x)>.93||Math.abs(screen.y)>.93)throw Error('detail out of frame')
 return {part,xyz:h.point.toArray(),screenNDC:screen.toArray(),distanceM:h.distance}
}
const h=top(x-.718,z+.68).point.y
const seen=[at('kupala-right-hand',point(...place)),at('kupala-left-hand',new Vector3(x+.133,Y+2.27,z+.495)),
 at('kupala-cane',new Vector3(x-.718,h+.028,z+.665)),at('kupala-park-8c7365',new Vector3(x-4.1,Y-.3,z+1.37))]
const folds=[]
for(const m of [.15,.25,.4,.55,.7,.85])for(const zz of [.39,.43,.46,.495,.53]){
 const target=new Vector3(x+.12+m*.33,Y+2.28-.63*m,z+zz)
 const h=new Raycaster(c.position,target.clone().sub(c.position).normalize()).intersectObjects(scene.children)[0]
 if(h?.object?.name==='kupala-held-cloak')folds.push(h.point.toArray())
}
if(!folds.length)throw Error('no visible pinched cloak folds')
const [a,b]=source.segmentXZ,dx=b[0]-a[0],dz=b[1]-a[1],distance=Math.hypot(dx,dz)*source.fractionFromRouteNode
let walkSamples=0
for(const side of [-.45,0,.45])for(const dir of [1,-1]){
 let prev=null,prior=null
 for(let k=0;k<=Math.ceil(distance/.05);k++){
  const u=source.fractionFromRouteNode*Math.min(1,(dir===1?k:Math.ceil(distance/.05)-k)*.05/distance)
  const x=a[0]+dx*u-side*dz/Math.hypot(dx,dz),z=a[1]+dz*u+side*dx/Math.hypot(dx,dz)
  if(!pass(x,z)||inRiver(x,z))throw Error('approach blocked '+x+','+z)
  if(prev&&walkStep(prev[0],prev[1],prior,x,z)===null)throw Error('approach step blocked '+x+','+z)
  prev=[x,z];prior=surface(x,z);walkSamples++
 }
}
console.log(JSON.stringify({baselineGapMM:oldGap*1000,frontCameraScreenNDC:{axis,oldStem,nowRightHandStem:held},cameraEyeXYZ:c.position.toArray(),cameraToFigureM:Math.hypot(c.position.x-x,c.position.z-z),zoom:2.2,view10FirstSurfaces:seen,visibleFoldPoints:folds,contact:{scope:'Float32 vertices and interior samples of all 12 rendered cap triangles, against the first actual granite hit',samples:tests.length,maxAbsErrorMM:Math.max(...tests.map(t=>t.errorMM)),records:tests},approach:{way:source.way.id,segment:source.segment.map(r=>r.id),walkSamples,distanceFromJoinedRouteM:distance,widthM:.9}},null,2))
