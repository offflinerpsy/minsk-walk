// Exact accepted #44 geometry as instantiated at the #84 world position.
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2]),load=p=>import(pathToFileURL(resolve(root,p)))
const T=await load('node_modules/three/build/three.module.js')
const {city,ground,groundTriangle}=await load('src/geo.js')
const {musicLaneElevation}=await load('src/musicLane.js')
const id=25327509,b=city.buildings.find(v=>v[0]===id),base=ground(b.cx,b.cz)
const [x,z,X,Z]=[153.8,225.4,132.7,243.1],w=Math.hypot(X-x,Z-z),u=(X-x)/w,v=(Z-z)/w,mx=(x+X)/2,mz=(z+Z)/2
const g=musicLaneElevation(id,x,z,X,Z,base);g.updateMatrixWorld(true)
const named=new Map(g.children.filter(o=>o.name).map(o=>[o.name,o]))
const A=x=>T.MathUtils.radToDeg(x)
const specs=[
 {id:'upper-paved-apron',a:-4*w/9,d:1.54,width:2.06},
 ...Array.from({length:5},(_,k)=>({id:k?'lower-tread-'+k:'lower-landing',a:(2*w/9)+(k?1.06+(k-.5)*.43:0),d:.9,width:k?.43:2.12}))]
const ray=new T.Raycaster(), q=specs.map(t=>{
 const hits=[]
 const o=named.get(t.id);assert.ok(o)
 let max=-Infinity,min=Infinity
 for(let k=1;k<80;k++){
  const a=t.a+(k/80-.5)*t.width
  const d=t.d-(t.id==='upper-paved-apron'?.00003:0); const wx=mx-u*a+v*d,wz=mz-v*a-u*d
  ray.set(new T.Vector3(a,20,d),new T.Vector3(0,-1,0))
  const first=ray.intersectObject(o,false)[0]
  if(first){const floor=first.point.y+base,terrain=groundTriangle(wx,wz),delta=floor-terrain; min=Math.min(min,delta);max=Math.max(max,delta);hits.push({world:[wx,wz],floor,terrain,delta})}
 }
 assert.equal(hits.length,79)
 return {part:t.id,rays:hits.length,minRelativeToPaving:min,maxRelativeToPaving:max,exampleMidpoint:hits[38]}
})
for(let k=2;k<q.length;k++)assert.ok(q[k].exampleMidpoint.floor<q[k-1].exampleMidpoint.floor)
assert.ok(Math.abs(q[0].maxRelativeToPaving)<.008)
const walk=JSON.parse(fs.readFileSync(resolve(root,'data/svislach-walk.json')))
const gap=q.slice(0,2).map(p=>{
 const w=p.exampleMidpoint.world
 let min=Infinity
 for(let i=1;i<walk.path.length;i++){
  const a=walk.path[i-1],b=walk.path[i],x=b[0]-a[0],z=b[1]-a[1],t=Math.min(1,Math.max(0,((w[0]-a[0])*x+(w[1]-a[1])*z)/(x*x+z*z)))
  min=Math.min(min,Math.hypot(w[0]-a[0]-x*t,w[1]-a[1]-z*t))
 }
 return {part:p.part,minStraightDistanceToRouteCentre:min}
})
console.log(JSON.stringify({building:id,scope:'isolation mesh support from model only, route stays on street and does not enter building',probes:q,gap},null,2))
