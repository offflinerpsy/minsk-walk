// Copy into separately staged app fixture before running. Not part of #85 continuity.
import {plaza} from './src/trail.js'
import {walkStep} from './src/geo.js'
const N=Math.ceil(plaza.length/.1)
let result=[]
for(const dir of [1,-1]){
 let old=null,wrong=0,rejected=0,under=0,delta=0,first,last
 for(let i=0;i<=N;i++){
  const d=plaza.length*(dir===1?i:N-i)/N,p=plaza.trailView(d,dir,null,0,null)
  const XYZ=[p.x,p.floor+1.77,p.z]
  if(i===0)first={XYZ,yaw:p.heading};if(i===N)last={XYZ,yaw:p.heading}
  if(plaza.below(d))under++
  if(old){
   const y=walkStep(old.x,old.z,old.floor,p.x,p.z)
   if(y===null)rejected++;else{delta=Math.max(delta,Math.abs(y-p.floor));if(Math.abs(y-p.floor)>.02)wrong++}
  }
  old=p
 }
 if(wrong||rejected)throw new Error('separate base passage failed')
 result.push({dir,positions:N+1,underground:under,rejected,wrong,maxFloorError:delta,first,last})
}
console.log(JSON.stringify({scope:'Separate base Independence Square tunnel; not a route #85 seam or issue #16 exit',metres:plaza.length,positionCountPerDirection:N+1,directions:result},null,2))
