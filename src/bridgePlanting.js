// Only the mapped single-span footbridge: don't confuse lower entrances or nearby embankments with its deck.
import {islandSpan,spanWidth,lengthOfSpan} from './geo.js'
const [ax,az,bx,bz]=islandSpan[3],ux=(bx-ax)/lengthOfSpan,uz=(bz-az)/lengthOfSpan
export function bridgePlantingIntersects(x,z,h){
  // Conservative trunk envelope; rounded corners on the deck rectangle. No blanket lakeside clearing.
  const r=.025*h+.08
  if(x<Math.min(ax,bx)-spanWidth/2-r||x>Math.max(ax,bx)+spanWidth/2+r||z<Math.min(az,bz)-spanWidth/2-r||z>Math.max(az,bz)+spanWidth/2+r)return false
  const s=(x-ax)*ux+(z-az)*uz,o=(x-ax)*uz-(z-az)*ux
  return Math.hypot(Math.max(-s,0,s-lengthOfSpan),Math.max(0,Math.abs(o)-spanWidth/2))<=r
}
export function removeDeckPlantings(planted){
  let write=0,skip=0
  for(const p of planted){
    if(bridgePlantingIntersects(p[0],p[1],p[2])){skip++;continue}
    // Record removed RNG slots once on the next surviving entry. All later trees keep the original variant and yaw.
    if(skip){p[4]=(p[4]||0)+skip;skip=0}
    planted[write++]=p
  }
  planted.length=write
}
