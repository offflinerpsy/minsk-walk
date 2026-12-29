// Exercise the existing terrain/building walking resolver, not a synthetic
// pass from a photographic pose. Never increase eye height to clear foliage.
import {walkStep,surface,houseAt,pass,city} from '../src/geo.js'
import fs from 'node:fs'
const scenario=[
 ['avenue across grid line x=48',[47.5,769],[52.5,765]],
 ['Trinity along shore across grid line z=-96',[-148,-91],[-154,-105]],
 ['reverse from island landing',[-125,-312],[-128.3,-314]],
 ['canopy by Lenina',[170.7,749.2],[167.3,744.8]]
]
const runs=[]
for(const [id,a,b] of scenario){
 let x=a[0],z=a[1],floor=surface(x,z),maxLift=0,stops=0,n=0,inside=0,maxRise=0
 for(let trip=0;trip<10;trip++)for(const target of [b,a]){
  const start=[x,z],len=Math.hypot(target[0]-x,target[1]-z),steps=Math.ceil(len/.1)
  for(let i=1;i<=steps;i++){
   const u=start[0]+(target[0]-start[0])*i/steps,v=start[1]+(target[1]-start[1])*i/steps,
    y=walkStep(x,z,floor,u,v)
   if(y===null){stops++;break}
   maxRise=Math.max(maxRise,Math.abs(y-floor));x=u;z=v;floor=y;n++
   maxLift=Math.max(maxLift,Math.abs((floor+1.77)-surface(x,z)-1.77))
   if(houseAt(x,z))inside++
  }
 }
 runs.push({id,from:a,to:b,roundTrips:10,acceptedSamples:n,stops,insideBuilding:inside,maxVerticalStep:maxRise,maxEyeLift:maxLift,returned:Math.hypot(x-a[0],z-a[1])})
}
const nearest=city.buildings.filter(b=>Math.hypot(b.cx-167,b.cz-744)<100).sort((a,b)=>Math.hypot(a.cx-167,a.cz-744)-Math.hypot(b.cx-167,b.cz-744))[0]
let wallChecks=0,permitted=0
if(nearest){
 let ring=nearest[1][0]
 for(let i=2;i<ring.length;i+=2){const cx=(ring[i-2]+ring[i])*.5,cz=(ring[i-1]+ring[i+1])*.5,u=ring[i]-ring[i-2],v=ring[i+1]-ring[i-1],s=.12/(Math.hypot(u,v)||1)
  for(const d of [-1,1]){const x=cx-s*v*d,z=cz+s*u*d,X=cx+s*v*d,Z=cz-s*u*d
   if(!pass(x,z)||!houseAt(X,Z))continue
   wallChecks++;if(walkStep(x,z,surface(x,z),X,Z)!==null)permitted++
  }
 }
}
const data={runs,wallChecks,permittedPastWall:permitted}
console.log(JSON.stringify(data,null,2));if(!wallChecks||permitted||runs.some(r=>r.stops||r.insideBuilding||r.returned>1e-5||r.maxEyeLift>1e-5))process.exitCode=1
