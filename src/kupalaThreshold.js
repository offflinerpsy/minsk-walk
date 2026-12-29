// Metres; X east, Z south. OSM way, never change the city-wide terrain.
export const way=25327481, cx=548.15, cz=101.53, yaw=Math.atan2(24.6,24.7), c=Math.cos(yaw), s=Math.sin(yaw)
export const world=(x,z)=>[cx+c*x+s*z,cz-s*x+c*z]
export const local=(x,z)=>[(x-cx)*c-(z-cz)*s,(x-cx)*s+(z-cz)*c]

export const riser=.165,tread=.36,total=5,front=3.16, stairWidth=7.05, landingBack=.04
export const portalJambX=1.2087,portalJambWidth=.34,portalJambZ=.17,portalJambDepth=.57
const playerMargin=.10
// Authored jambs and their flutes reach v=.4855; keep the closed leaf beyond the stopping plane.
// These are local-only clearance shapes, not the footprint of the rest of the block.
const chamber=[[-3.57,-.38,3.57,.235],...[-1,1].map(side=>[
 side*portalJambX-portalJambWidth/2-playerMargin, -.18,
 side*portalJambX+portalJambWidth/2+playerMargin, .4855+playerMargin,
])]
export function museumNearby(x,z){return Math.abs(x-cx)<8&&Math.abs(z-cz)<8}
export function portalBlocked(x,z){
 const [u,v]=local(x,z)
 return chamber.some(([a,b,c,d])=>u>=a&&u<=c&&v>=b&&v<=d)
}
// Slab intersection in portal space handles oblique steps even when both endpoints lie outside a jamb.
export function portalCrossing(x,z,X,Z){
 if(!museumNearby(x,z)&&!museumNearby(X,Z))return false
 const [u,v]=local(x,z),[U,V]=local(X,Z)
 return chamber.some(([a,b,c,d])=>{
  let lo=0,hi=1
  for(const [value,diff,min,max] of [[u,U-u,a,c],[v,V-v,b,d]]){
   if(Math.abs(diff)<1e-12){if(value<min||value>max)return false;continue}
   const k=(min-value)/diff,l=(max-value)/diff
   lo=Math.max(lo,Math.min(k,l));hi=Math.min(hi,Math.max(k,l))
  }
  return lo<=hi
 })
}
export function museumRise(x,z){
  const [u,v]=local(x,z)
  if(Math.abs(u)>stairWidth/2 || v<landingBack-1e-8 || v>front+1e-8) return null
  const step=Math.min(total,1+Math.floor((front-v)/tread))
  return step*riser
}
export const cheek=(x,z)=>{const [u,v]=local(x,z);return Math.abs(Math.abs(u)-3.79)<.31 && v>.12 && v<3.14}

// Four trees evidenced by the forecourt photographs; locations and trunk envelopes are estimates.
export const parkTrees=[[-9,14,12.2],[9.4,13.4,12.3],[-16.1,6.4,10.3],[16.9,7.7,10.4]]
const parkBoles=parkTrees.map(([u,v])=>world(u,v))
export const treeStem=(x,z)=>Math.abs(x-cx)<32&&Math.abs(z-cz)<32&&parkBoles.some(([X,Z])=>(X-x)**2+(Z-z)**2<.48**2)
