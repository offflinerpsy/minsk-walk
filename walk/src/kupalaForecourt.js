// Model dimensions estimated from the dated front photographs (not a survey).
// The permanent 5.26 m central apron and existing bench positions are unchanged.
import {local,cx,cz} from './kupalaThreshold.js'
export const museumPhotoPots=Object.freeze([-1,1].flatMap(s=>[6.05,8.5,12.1].map(v=>Object.freeze({u:s*3.22,v,r:.34}))))
// Photo 10: a square stone fitting to the CAMERA-right of each bench;
// the left one is inward, the right one outward. No contents are inferred.
export const museumPhotoStoneUnits=Object.freeze([Object.freeze({u:-3.393,v:19.62,half:.21}),Object.freeze({u:6.087,v:19.62,half:.21})])
const margin=.10
export const museumForecourtBounds=Object.freeze([...museumPhotoPots.map(({u,v,r})=>[u-r-margin,v-r-margin,u+r+margin,v+r+margin]),
 ...museumPhotoStoneUnits.map(({u,v,half})=>[u-half-margin,v-half-margin,u+half+margin,v+half+margin])].map(Object.freeze))
const near=(x,z,X=x,Z=z)=>Math.min(x,X)<=cx+27&&Math.max(x,X)>=cx-27&&Math.min(z,Z)<=cz+27&&Math.max(z,Z)>=cz-27
export function museumForecourtBlocked(x,z){
 if(!near(x,z))return false
 const [u,v]=local(x,z)
 return museumForecourtBounds.some(([a,b,c,d])=>u>=a&&u<=c&&v>=b&&v<=d)
}
export function museumForecourtCrossing(x,z,X,Z){
 if(!near(x,z,X,Z))return false
 const [u,v]=local(x,z),[U,V]=local(X,Z)
 return museumForecourtBounds.some(([a,b,c,d])=>{
  let lo=0,hi=1
  for(const [p,diff,min,max]of [[u,U-u,a,c],[v,V-v,b,d]]){
   if(Math.abs(diff)<1e-12){if(p<min||p>max)return false;continue}
   const t=(min-p)/diff,k=(max-p)/diff;lo=Math.max(lo,Math.min(t,k));hi=Math.min(hi,Math.max(t,k))
   if(lo>hi)return false
  }
  return lo<=hi
 })
}
// Only the fixed vessels and square stone fittings are hard obstacles;
// the photographed low flowers/ground cover are soft planting, not walls.
