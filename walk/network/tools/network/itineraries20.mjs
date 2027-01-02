// Export the same five itineraries as the player. Check centerlines and report
// the two parallel samples separately. This is not an accessibility rating.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createFootGraph,approachXY} from './virtual-route.mjs'
import {walkingTargets} from './busRoute18.mjs'
import {accessTargets19} from './access19.mjs'
import {splitParkSegments} from './parkRoute12.mjs'
import {parkWalk} from './stops12.js'
import {cityWalkPresets,joinCityWalk} from './cityWalk20.mjs'
import {project,pass,underpassFloor,walkStep} from '../../../src/geo.js'
const read=name=>readFileSync(new URL('../../data/'+name,import.meta.url))
const bytes=read('outdoor.bin'),raw=createFootGraph(bytes)
const graph=createFootGraph(splitParkSegments(bytes,accessTargets19(raw,walkingTargets(raw,parkWalk,JSON.parse(read('bus18.json')).runs))))
const lookup=new Map(JSON.parse(read('walks.json')).places.map(p=>{
 const xy=project(p.lat,p.lon)
 const q=graph.nearest(approachXY({...p,xy}),.02)
 assert.ok(q&&pass(...q.xy),p.id)
 return [p.id,{key:p.id,id:q.id,title:p.title}]
}))
const step=.2,halfWidth=.3
const routes=cityWalkPresets().map(([id,title,keys])=>{
 const {meters,path,ids,stops}=joinCityWalk(graph,keys.map(k=>lookup.get(k)))
 let tests=0
 const tight=[]
 for(let j=1;j<path.length;j++){
  const [x,z]=path[j-1],[x1,z1]=path[j],dx=x1-x,dz=z1-z,len=Math.hypot(dx,dz)
  const steps=Math.ceil(len/step)
  let X=x,Z=z,h=underpassFloor(x,z)
  const counts=[0,0],first=[null,null]
  for(let n=1;n<=steps;n++){
   const u=x+dx*n/steps,v=z+dz*n/steps,y=underpassFloor(u,v)
   for(const result of [walkStep(X,Z,h,u,v),walkStep(u,v,y,X,Z)])assert.ok(Number.isFinite(result),id+' '+j)
   assert.ok(Math.abs(y-h)<=.38)
   tests++
   for(let side=0;side<2;side++){
     const k=(side?1:-1)*halfWidth/len,a=u-dz*k,b=v+dx*k
     if(!pass(a,b)){
       counts[side]++
       first[side]??=[+a.toFixed(3),+b.toFixed(3)]
     }
   }
   X=u;Z=v;h=y
  }
  if(counts.some(Boolean))tight.push({index:j-1,nodes:ids.slice(j-1,j+1),counts,first})
 }
 return {id,title,meters:+meters.toFixed(3),ids,stops:stops.map(r=>({...r,at:+r.at.toFixed(3)})),tests,tight}
})
assert.equal(routes.at(-1).stops.length,25)
console.log(JSON.stringify({sha256:createHash('sha256').update(bytes).digest('hex'),step,halfWidth,routes},null,2))
