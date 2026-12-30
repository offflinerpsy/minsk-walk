// Own CPU scene QA. Import no accepted test/tool scripts.
import assert from 'node:assert/strict'
import {Scene,OrthographicCamera} from 'three'
import {addLife} from './src/life.js'
import {city,surface,blockedSurface} from './src/geo.js'
import {gumWalker,demoMouths} from './src/junctionWalker.js'
import {phaseAt} from './src/junctionControl.js'
const zero=(a)=>a.every(x=>x===0)
const x=133,z=715
const nodes=['Car paint','Estate paint','MAZ-203 / Paintwork']
const result=[]
function footprint(m,bus){
 const k=Math.hypot(m[8],m[10])
 return {x:m[12],z:m[14],s:m[8]/k,c:m[10]/k,depth:bus?6:2.21*k,width:bus?1.25:.93}
}
function overlaps(a,b){
 for(const [u,v] of [[a.s,a.c],[a.c,-a.s],[b.s,b.c],[b.c,-b.s]]){
  const reach=o=>Math.abs(u*o.s+v*o.c)*o.depth+Math.abs(u*o.c-v*o.s)*o.width
  if(Math.abs((a.x-b.x)*u+(a.z-b.z)*v)>reach(a)+reach(b))return false
 }
 return true
}
for(const factor of [.62,1,1.24]){
 const scene=new Scene
 const camera=new OrthographicCamera(-42,42,42,-42,.1,118)
 camera.position.set(x,surface(x,z)+35,z);camera.lookAt(x,surface(x,z),z-.1)
 const update=addLife(scene,city,surface,{speedFactor:factor})
 let footprintPairs=0,blockedVehiclePoints=0,intersections=0,bothGreen=0,occupiedConflict=0,polls=0,green=[0,0],props=[0,0,0],nominalConflicts=0
 const examples=[]
 for(let i=0;i<=720;i++){
  const t=i*.25;update(t,camera);polls++
  const o=update.junctionSnapshot()
  assert.ok(o && o.aspects.length===2)
  for(let axis=0;axis<2;axis++)if(o.aspects[axis]==='green')green[axis]++
  if(o.aspects.every(s=>s==='green'))bothGreen++
  if(o.occupied.every(Boolean))occupiedConflict++
  if([phaseAt(t,0),phaseAt(t,1)].every(s=>s==='green'))nominalConflicts++
  const captured=[]
  for(const [j,name] of Object.entries(nodes)){
   const mesh=scene.getObjectByName(name);assert.ok(mesh,'Missing scene mesh '+name)
   for(let i=0;i<mesh.count;i++){
    const m=mesh.instanceMatrix.array.subarray(16*i,16*i+16)
    if(Math.hypot(m[12]-x,m[14]-z)>35)continue
    const v=footprint(m,name.startsWith('MAZ'));props[j]++
    for(const [a,b] of [[-1,-1],[-1,1],[1,-1],[1,1],[0,-1],[0,1],[-1,0],[1,0],[0,0]]){
     const X=v.x+a*v.s*v.depth+b*v.c*v.width,Z=v.z+a*v.c*v.depth-b*v.s*v.width
     if(blockedSurface(X,Z)){blockedVehiclePoints++;if(examples.length<8)examples.push({t,type:'vehicles enter stair enclosure',X,Z})}
    }
    for(const w of captured){footprintPairs++;if(overlaps(v,w)){intersections++;if(examples.length<8)examples.push({t,type:'vehicle intersection',v,w})}}
    captured.push(v)
   }
  }
 }
 result.push({factor,polls,periods:5,sampleInterval:.25,footprintPairs,blockedVehiclePoints,intersections,bothGreen,occupiedConflict,nominalConflicts,green,bodiesSeen:props,examples})
}
const fail=result.some(o=>!zero([o.blockedVehiclePoints,o.intersections,o.bothGreen,o.occupiedConflict,o.nominalConflicts])||o.green.some(x=>!x)||o.bodiesSeen.some(x=>!x))
console.log(JSON.stringify(result,null,2))
process.exitCode=fail?2:0
