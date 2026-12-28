// World.translate splits displacement into <= .36 m substeps. On refusal it
// slides on world X then Z, feeding each accepted floor into the next call.
import {beltReport} from './gum-belt.mjs'
import {surface,walkStep} from '../src/geo.js'
import {gumWorld,gumLocal} from '../src/gumSite.js'
import {pathToFileURL} from 'node:url'
export function slideReport({belts,eyeHeight,bodyRadius}=beltReport()){
 const r={runs:0,attempts:0,accept:0,slideMoves:0,blocked:0,eye:0,body:0,shoulder:0,minClearance:null}
 function drive(from,goal,stride){
  r.runs++;let p=gumWorld(...from),floor=surface(...p);const dest=gumWorld(...goal)
  const n=Math.ceil(Math.hypot(dest[0]-p[0],dest[1]-p[1])/stride),delta=p.map((s,j)=>(dest[j]-s)/n)
  function step(to,slide=false){
   r.attempts++;const h=walkStep(...p,floor,...to);if(h===null){r.blocked++;return false}
   p=to;floor=h;r.accept++;if(slide)r.slideMoves++
   const uv=gumLocal(...p),eye=h+eyeHeight
   let d=Infinity,atEye=false
   for(const b of belts){
    if(h>b.max[2]||eye<b.min[2])continue
    const dist=Math.hypot(...uv.map((a,j)=>Math.max(0,b.min[j]-a,a-b.max[j])))
    d=Math.min(d,dist);if(dist<1e-8 && eye<=b.max[2])atEye=true
   }
   if(Number.isFinite(d))r.minClearance=Math.min(r.minClearance??Infinity,d)
   r.eye+=+atEye;r.body+=+(d<1e-8);r.shoulder+=+(d<bodyRadius-1e-8);return true
  }
  for(let k=0;k<n;k++){
   const next=[p[0]+delta[0],p[1]+delta[1]]
   if(!step(next)){step([next[0],p[1]],true);step([p[0],next[1]],true)}
  }
 }
 for(const [v,side] of [[-1.80,-1],[33.26,1]]){
  for(const stride of [.03,.18,.36])for(const skew of [-1.3,-.65,0,.65,1.3]){
   drive([54.17+skew,v+side*2.7],[54.17,v-side*.44],stride)
   drive([56.45,v+skew],[53.77,v],stride)
  }
 }
 return r
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(slideReport(),null,2))
