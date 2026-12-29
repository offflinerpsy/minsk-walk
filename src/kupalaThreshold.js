// Metres; X east, Z south. OSM way, never change the city-wide terrain.
export const way=25327481, cx=548.15, cz=101.53, yaw=Math.atan2(24.6,24.7), c=Math.cos(yaw), s=Math.sin(yaw)
export const world=(x,z)=>[cx+c*x+s*z,cz-s*x+c*z]
export const local=(x,z)=>[(x-cx)*c-(z-cz)*s,(x-cx)*s+(z-cz)*c]

export const riser=.165,tread=.36,total=5,front=3.16, stairWidth=7.05
export function museumRise(x,z){
  const [u,v]=local(x,z)
  if(Math.abs(u)>stairWidth/2 || v<.07 || v>front) return null
  const step=Math.min(total,1+Math.floor((front-v)/tread))
  return step*riser
}
export const cheek=(x,z)=>{const [u,v]=local(x,z);return Math.abs(Math.abs(u)-3.79)<.31 && v>.12 && v<3.14}

// Four trees evidenced by the forecourt photographs; locations and trunk envelopes are estimates.
export const parkTrees=[[-9,14,12.2],[9.4,13.4,12.3],[-16.1,6.4,10.3],[16.9,7.7,10.4]]
const parkBoles=parkTrees.map(([u,v])=>world(u,v))
export const treeStem=(x,z)=>Math.abs(x-cx)<32&&Math.abs(z-cz)<32&&parkBoles.some(([X,Z])=>(X-x)**2+(Z-z)**2<.48**2)
