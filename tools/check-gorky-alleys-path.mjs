// Deterministic samples along the actual public walking mesh in both directions.
import {pathToFileURL} from 'node:url'
import { gorkyAlleys as route } from '../src/trail.js'
import { city, surface, walkStep, wet, blockedSurface } from '../src/geo.js'
import { alleyClear } from '../src/parkAlleys.js'
const norm=(a,b)=>Math.hypot(a,b), r=n=>Math.round(n*1e6)/1e6
export function examine(){
 const total={length:r(route.length),vertices:route.path.length,eyeHeightM:1.77,passes:[],joins:[]}
 for(const direction of [1,-1]){
  for(const offset of [0,-.35,.35,-.5,.5,-.70,.70]){
   const failure=[],n=Math.ceil(route.length/.17);let prev=null,maxDelta=0,roof=0,water=0
   for(let i=0;i<=n;i++){const d=route.length*(direction===1?i:n-i)/n,[x,z]=route.sample(d)
    const a=route.sample(d-.02),b=route.sample(d+.02),l=norm(b[0]-a[0],b[1]-a[1])||1
    const xx=x+(b[1]-a[1])/l*offset,zz=z-(b[0]-a[0])/l*offset
    const f=surface(xx,zz)
    if(blockedSurface(xx,zz))roof++;if(wet(xx,zz))water++
    if(prev){const h=walkStep(prev[0],prev[1],prev[2],xx,zz);if(h===null||!Number.isFinite(h))failure.push([r(xx),r(zz)]);else maxDelta=Math.max(maxDelta,Math.abs(f-prev[2]));}
    prev=[xx,zz,f]
   }total.passes.push({direction,offset,samples:n+1,blocked:failure.length,firstBlocked:failure.slice(0,2),water,roof,maxDelta:r(maxDelta)})
  }
 }
 for(const [key,i,continuation] of [['planetarium',21,[[1083.3,255.3]]],['gorky-wheel',34,[[1132.6,421.6]]]]){
  const [x,z]=route.path[i],legs=[[route.path[i-1],[x,z]],[[x,z],continuation[0]]];let cases=0,blocked=0,maxDelta=0
  for(const [a,b] of [...legs,...legs.toReversed().map(([a,b])=>[b,a])]){
   let prv=a;for(let k=1;k<=100;k++){const p=a.map((v,j)=>v+(b[j]-v)*k/100),h=walkStep(...prv,surface(...prv),...p);cases++;if(h===null)blocked++;else maxDelta=Math.max(maxDelta,Math.abs(h-surface(...prv)));prv=p}
  }
  total.joins.push({key,x,z,lat:r(53.907-z/111300),lon:r(27.557+x/65700),cases,blocked,maxDelta:r(maxDelta)})
 }
 const bench=[1040.5,182.3],eye=route.path[13];total.benchDistance=r(norm(bench[0]-eye[0],bench[1]-eye[1]))
 total.gate=route.path[0];total.clearanceByDesign=route.path.every(p=>!alleyClear(...p))
 return total
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){const q=examine();console.log(JSON.stringify(q,null,2));if(q.passes.some(p=>(Math.abs(p.offset)<=.35&&p.blocked)||p.water||p.roof)||q.joins.some(p=>p.blocked))process.exitCode=1}
