// Audit the same five walks with the actual camera sampler on each edge.
// Go both ways, measuring the center and both sides of a 60 cm corridor.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createFootGraph,measureWalk} from './virtual-route.mjs'
import {cameraTrack22} from './clearance22.mjs'
import {pass,underpassFloor,walkStep} from '../../../src/geo.js'
const base=new URL('./itineraries20.mjs',import.meta.url)
const runs=JSON.parse(execFileSync(process.execPath,[fileURLToPath(base)]))
const graph=createFootGraph(readFileSync(new URL('../../data/outdoor.bin',import.meta.url)))
const checked=[]
for(const row of runs.routes){
 const {id,ids,meters}=row,forward=ids.map(i=>graph.coord(i))
 const a=measureWalk(forward),b=measureWalk(forward.slice().reverse())
 // Split-park vertices added by the player need the identical graph.
 assert.ok(Math.abs(a.total-meters)<.001,id+' '+a.total)
 const camera=cameraTrack22(a),reverse=cameraTrack22(b)
 let d=0,tight=0,changed=0,total=0,last
 const problems=[]
 for(let i=1;i<forward.length;i++){
   const [x,z]=forward[i-1],[X,Z]=forward[i],l=Math.hypot(X-x,Z-z)
   if(!l)continue
   const [a0,b0]=camera.sample(d).position,[a1,b1]=camera.sample(d+l).position
   const n=Math.ceil(l/.2),h=Math.hypot(a1-a0,b1-b0)
   if(!h)throw Error(id+' camera collapsed')
   for(let j=0;j<=n;j++){
     const at=d+l*j/n,[u,v]=camera.sample(at).position,[p,q]=reverse.sample(a.total-at).position
     assert.ok(Math.hypot(p-u,q-v)<1e-5)
     const raw=a.sample(at).position
     if(Math.hypot(raw[0]-u,raw[1]-v)>1e-6)changed++
     const y=underpassFloor(u,v)
     if(last){
       assert.ok(Number.isFinite(walkStep(...last,u,v)))
       assert.ok(Number.isFinite(walkStep(u,v,y,last[0],last[1])))
     }
     last=[u,v,y]
     for(const side of [-.3,0,.3]){
       const pos=[u-(b1-b0)/h*side,v+(a1-a0)/h*side]
       if(!pass(...pos)){
         if(!tight)problems.push({i,at,pos})
         tight++
       }
     }
     total++
   }
   d+=l
 }
 checked.push({id,meters,before:row.tight.length,changed,total,tight,problems})
}
console.log(JSON.stringify(checked,null,2))
assert.ok(checked.every(r=>!r.tight))
