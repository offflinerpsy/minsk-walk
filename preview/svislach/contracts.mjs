// Run from the stage root with: node /path/to/contracts.mjs "$PWD"
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2]),load=p=>import(pathToFileURL(resolve(root,p)))
const T=await load('node_modules/three/build/three.module.js')
const {city}=await load('src/geo.js')
const {studies,makeElevation,elevation}=await load('src/oldfront.js')
const {buildingBatches}=await load('src/blocks.js')
const {island,tracks}=await load('src/trail.js')
const [a,b,c,d]=tracks.map(t=>t.key)
assert.deepEqual([a,b,c,d],['avenue','plaza','old-town','preview-svislach'])
const {visits}=await load('src/visitData.js')
const {locations}=await load('src/visitSpots.js')
assert.deepEqual(visits.map(v=>v.id),['station','gates','red-church','town-hall','opera','music','zybitskaya','bridge','trinity','bogdanovich','island'])
let next=0,guide=0,projected=0
for(const v of visits){
 for(const [i,spots] of Object.entries(locations[v.id]??{}))for(const s of spots){
  assert.ok(s.label && v.views[Number(i)-1] && v.views[s.to-1] && +i!==s.to)
  if(s.guide){guide++;continue}
  const p=s.at??v.views[s.to-1].pose.slice(3); assert.ok(p.length===3 && p.every(Number.isFinite));projected++;next++
 }
 for(const view of v.views){assert.ok(view.match); assert.ok(fs.statSync(resolve(root,'public',view.match)).size>0)}
}
const counts={}
for(const id of studies.keys()){
 const b=city.buildings.find(x=>x[0]===id)
 if(!b) continue
 let n=0
 for(const loop of b[1].slice(0,1)) for(let i=2;i<loop.length;i+=2){
  const [x,z,X,Z]=loop.slice(i-2,i+2),L=Math.hypot(X-x,Z-z)
  if(L<.01)continue
  const e=elevation(id,L,(X-x)/L,(Z-z)/L)
  if(!e)continue
  const g=makeElevation(e,L)
  g.traverse(x=>{if(x.isMesh)n+=(x.geometry.index?.count ?? x.geometry.attributes.position.count)/3})
 }
 counts[id]=n
}
console.log(JSON.stringify({tracks:[a,b,c,d],visits:visits.map(v=>v.id),guide,projected,numeric:modelReports()},null,2))
function modelReports(){return {facadeReliefs:counts,totalTriangles:Object.values(counts).reduce((a,b)=>a+b,0),recordedModelBudget:23000}}
