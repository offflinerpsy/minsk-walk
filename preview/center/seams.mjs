// Copy to the prepared stage root; no browser/animation mocks.
import assert from 'node:assert/strict'
import {tracks,pairs} from './src/trail.js'
import {pass,surface,ground} from './src/geo.js'
import {visits} from './src/visitData.js'
import {prospect} from './src/prospect.js'
import {gorkyReplacementIds,parkGatesFloor} from './src/gorkyGround.js'
import {kupalaFloor} from './src/kupalaGround.js'
import {circusFloor} from './src/circusGround.js'
const report={visits:visits.map(x=>x.id),routeCount:tracks.length,pairs:[]}
assert.deepEqual(report.visits,['station','gates','red-church','town-hall','opera','circus','alexander-square','kupala-theatre','gorky-park-gates'])
const skip=[...prospect.flatMap(x=>x.skip??[]),...gorkyReplacementIds]
assert.equal(skip.length,new Set(skip).size);report.replacementIds=skip
for(const [idx,[a,b,j]] of [['alexander-square','kupala-theatre',0],['circus','gorky-park-gates',4]].entries()){
 const A=tracks.find(t=>t.key===a),B=tracks.find(t=>t.key===b),T=pairs[idx],end=A.path.at(-1),start=B.path[j],S=A.length
 const gap=[end[0]-start[0],surface(...end)-surface(...start),end[1]-start[1]]
 assert.ok(Math.hypot(...gap)<.002)
 const row={route:T.key,end,start,sourceDeltaXYZ_m:gap,integratedSeamMetres:S,passes:[]}
 for(const dir of [1,-1]){
  let maxStep=0, maxYaw=0,overlap=0,blocked=0,travel=0,k=0,last=null,near=[]
  for(let i=0;i<=Math.ceil(T.length/.08);i++){
   const d=dir===1?Math.min(i*.08,T.length):Math.max(T.length-i*.08,0)
   const [x,z]=T.sample(d),y=surface(x,z),yaw=T.forward(d,dir).heading
   assert.ok([x,y,z,yaw].every(Number.isFinite))
   if(!pass(x,z))blocked++
   if([circusFloor,kupalaFloor,parkGatesFloor].filter(f=>f(x,z,ground)!=null).length>1)overlap++
   if(last){const step=Math.hypot(x-last.x,y-last.y,z-last.z);travel+=step
    if(Math.abs(d-S)<.2){maxStep=Math.max(maxStep,step); const angle=Math.atan2(Math.sin(yaw-last.yaw),Math.cos(yaw-last.yaw))*180/Math.PI;maxYaw=Math.max(maxYaw,Math.abs(angle));near.push([d,x,y,z,yaw])}}
   last={x,y,z,yaw};k++
  }
  row.passes.push({dir,samples:k,travel_m:travel,blocked,overlap,near,maxStepAtSeam_m:maxStep,maxFrameHeadingDelta_deg:maxYaw})
  assert.equal(blocked,0,'blocked '+T.key);assert.equal(overlap,0);assert.ok(maxStep<.09)
 }
 report.pairs.push(row)
}
console.log(JSON.stringify(report,null,2))
