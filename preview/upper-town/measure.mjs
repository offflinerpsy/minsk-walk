// Run from any dir: node measure.mjs /local/staged-output. No input scripts or network.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=resolve(process.argv[2])
const use=p=>import(pathToFileURL(resolve(root,p)).href)
const [T,{front},{landmark},{gostinyFrontPlacement},{city,ground,pass,walkStep}, {upperTown:t}]=await Promise.all([
 use('node_modules/three/build/three.module.js'),use('src/fronts.js'),use('src/landmarks.js'),
 use('src/gostinyPortico.js'),use('src/geo.js'),use('src/trail.js')
])
const cityHall=landmark('hall'),eastGostiny=front(25387237),westGostiny=front(25387321)
const names=(group,pattern)=>{let n=[];group.traverse(o=>{if(o.isMesh&&pattern.test(o.name))n.push(o)});return n}
const east=names(eastGostiny,/gostiny-/)
const west=names(westGostiny,/gostiny-/)
const counts=(objects)=>Object.fromEntries([...new Set(objects.map(m=>m.name))].sort().map(n=>[n,objects.filter(m=>m.name===n).length]))
let hallDials=0;cityHall.traverse(o=>{if(o.name==='hall-clock')hallDials++});assert.ok(hallDials>0)
const blocks=fs.readFileSync(resolve(root,'src/blocks.js'),'utf8');assert.ok(!blocks.includes('[25327537, [')&&blocks.includes('if (id === churchWay)'))
assert.equal(east.filter(m=>m.name==='gostiny-portico-column').length,4)
assert.equal(east.filter(m=>m.name==='gostiny-pair-plinth').length,2)
assert.equal(east.filter(m=>m.name==='gostiny-stair-tread').length,8)
const [ox,oz,yaw]=gostinyFrontPlacement
const b=city.buildings.find(t=>t[0]===25387237)
const cos=Math.cos(yaw),sin=Math.sin(yaw),datum=ground(b.cx,b.cz)
const supports=[]
for(const o of east.filter(m=>/pair-plinth|stair-tread/.test(m.name))){
 const box=new T.Box3().setFromObject(o)
 const ray=new T.Raycaster();let worst=-Infinity,n=0
 const hits=[]
 for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
  const x=box.min.x+(box.max.x-box.min.x)*(.001+.998*i/20),z=box.min.z+(box.max.z-box.min.z)*(.001+.998*j/20)
  ray.set(new T.Vector3(x,box.min.y-1,z),new T.Vector3(0,1,0))
  const h=ray.intersectObject(o,false)[0]?.point.y
  assert.ok(Number.isFinite(h))
  const diff=h+datum-ground(ox+x*cos+z*sin,oz-x*sin+z*cos)
  n++;worst=Math.max(diff,worst)
 }
 assert.ok(worst<0)
 supports.push({name:o.name,probes:n,maxBottomAboveGroundMetres:worst})
}
const spec=JSON.parse(fs.readFileSync(resolve(root,'data/plot-upper-town.json')))
let count=0,block=0,refused=0,maxYOffset=0,maxStep=0,mind=Infinity,maxd=-Infinity
for(let i=0;i<t.marks.length-1;i++){
 const a=t.marks[i],b=t.marks[i+1],n=Math.ceil((b-a)/.1)
 let prev
 for(let j=0;j<=n;j++){
  const d=a+(b-a)*j/n,f=t.trailView(d,1,null,.04),r=t.trailView(d,-1,null,.04)
  count+=2;block+=!pass(f.x,f.z)+!pass(r.x,r.z)
  maxYOffset=Math.max(maxYOffset,Math.hypot(f.x-r.x,f.floor-r.floor,f.z-r.z))
  mind=Math.min(mind,f.floor);maxd=Math.max(maxd,f.floor)
  if(prev){
   maxStep=Math.max(maxStep,Math.abs(prev.floor-f.floor))
   refused+=(walkStep(prev.x,prev.z,prev.floor,f.x,f.z)==null)+(walkStep(f.x,f.z,f.floor,prev.x,prev.z)==null)
  }
  prev=f
 }
}
const angles=spec.seams.map(({fromIndex,toIndex})=>{
 const inD=t.marks[fromIndex],outD=t.marks[toIndex]
 const pack=(d,dir)=>{
  const v=t.trailView(d,dir,null,0)
  return {d,x:v.x,y:v.floor+1.77,z:v.z,heading:v.heading,floor:v.floor}
 }
 return {fromIndex,toIndex,length:outD-inD,atFrom:pack(inD,1),returnFrom:pack(inD,-1),atTo:pack(outD,1),returnTo:pack(outD,-1)}
})
console.log(JSON.stringify({modelChecks:{hallClockFacesInUniqueModel:hallDials,eastGostiny:counts(east),westGostiny:counts(west),supports},
 route:{length:t.length,count,blocked:block,refused,maxXYZDelta:maxYOffset,maxStepBetweenSamples:maxStep,levelRange:[mind,maxd],
 modelSeamCount:spec.modelEdges?.filter(e=>e.offsetM!=null).length,maxModelCenterlineOffset:Math.max(...(spec.modelEdges??[]).map(e=>e.offsetM??0)),angles},
 limits:'Model centreline and local plinth rays; does not certify on-site access or off-axis collision.'},null,2))
