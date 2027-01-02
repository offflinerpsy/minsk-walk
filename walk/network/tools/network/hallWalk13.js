import route from '../../data/hallWalk13.json' with {type:'json'}
import {circuit} from './stops11.js'
import {measureWalk} from './virtual-route.mjs'
import {ground} from '../../../src/geo.js'

// This guided line stays local to the square. Never insert its open-plaza
// passages in the OSM routing graph or move the original photographic lenses.
export const path=route.path
const track=measureWalk(path),cumulative=[0]
for(let k=1;k<path.length;k++){
  const [x,z]=path[k-1]
  cumulative.push(cumulative[k-1]+Math.hypot(path[k][0]-x,path[k][1]-z))
}
export const stops=circuit.map(([id,title,original,zoom=1])=>{
  const index=route.stops[id],distance=cumulative[index]
  const [x,z]=path[index],target=original.slice(3)
  return {id,title,index,distance,target,zoom,pose:[x,z,original[2],...target],
    shift:Math.hypot(original[0]-x,original[1]-z)}
})
export const distances=stops.map(s=>s.distance)

// Interpolate the fixation point, never the walking line. The body remains
// on the verified floor at corners, including during time scrubbing.
// The optional pose is directly usable by world.present(pose,false).
export function sampleHallWalk13(metres){
  const d=Math.max(0,Math.min(track.total,metres))
  const {position,heading,index}=track.sample(d)
  const [x,z]=position
  let i=0
  while(i<stops.length-2&&d>=distances[i+1])i++
  const a=stops[i],b=stops[i+1]
  const t=(d-a.distance)/(b.distance-a.distance)
  const mix=(u,v,f)=>u+(v-u)*f
  const smooth=t=>t*t*(3-2*t)
  const f=smooth(t)
  // Release the close-up after leaving a stop. Zoom back in only near
  // its successor, particularly on the long return leg to the clock.
  const fadeIn=smooth(Math.max(0,1-(b.distance-d)/8))
  const fadeOut=smooth(Math.max(0,1-(d-a.distance)/8))
  const zoom=1+(a.zoom-1)*fadeOut+(b.zoom-1)*fadeIn
  const [u,v,h]=a.target.map((q,k)=>mix(q,b.target[k],f))
  const eye=mix(a.pose[2],b.pose[2],f)
  const yaw=Math.atan2(x-u,z-v)
  const pitch=Math.atan2(ground(u,v)+h-ground(x,z)-eye,Math.hypot(u-x,v-z))
  return {position,heading,index,distance:d,pose:[x,z,eye,u,v,h],yaw,pitch,zoom,
    stop:t<.5?a:b}
}
export const hallWalk13={path,stops,distances,total:track.total,sample:sampleHallWalk13}
