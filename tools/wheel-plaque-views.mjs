import { ground } from '../src/geo.js'
import { center,worldAt } from '../src/wheelGround.js'

// Technical inspection cameras, not stops or allowed pedestrian positions.
// Exact targets are mounted on the old/repaired axle, same fixed lenses.
function pose([u,y,z],[x,h,w]){
 const a=worldAt(u,z),b=worldAt(x,w),g=ground(...center)
 return [a[0],a[1],g+y-ground(...a),b[0],b[1],g+h-ground(...b)]
}
export const plaqueAngles=[
 {id:'plaque-profile',pose:pose([5.3,28.30,5.015],[0,28,5.015]),air:false,
  localEye:[5.3,28.30,5.015],localTarget:[0,28,5.015]},
 {id:'plaque-oblique',pose:pose([-5.6,26.45,4.75],[0,28,5.04]),air:false,
  localEye:[-5.6,26.45,4.75],localTarget:[0,28,5.04]}
]
if(typeof process !== 'undefined' && process.argv[1]?.endsWith('/wheel-plaque-views.mjs'))console.log(JSON.stringify(plaqueAngles,null,2))
