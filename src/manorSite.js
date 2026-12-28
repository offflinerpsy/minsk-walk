// One local frame for the drawn porch, collision volumes and walking height.
// Local +Z points out through the door; the building uses OSM centre elevation.
export const origin=[205.5,222.6], bearing=.806, anchor=[200.6,217.3]
const S=Math.sin(bearing), C=Math.cos(bearing)
export const toStreet=(u,v)=>[origin[0]+C*u+S*v,origin[1]-S*u+C*v]
export const toManor=(x,z)=>[(x-origin[0])*C-(z-origin[1])*S,(x-origin[0])*S+(z-origin[1])*C]
export const columnXs=[-7.8,-5.59,-3.36,-1.12,1.12,3.36,5.59,7.8],columnZ=3.1
// The drawn 31 m front is separate from the mapped OSM shell. At pedestrian
// height its deepest trim (handle) projects to v=1.389 m. A single rounded
// envelope avoids snagging on every individual window while sidestepping.
export const facade={half:15.5,back:.015,tip:1.39,clearance:.40}
export const deck={half:8.25,near:.81,far:3.47,top:.87}, stairWidth=2.12
// Lower tread clears the local high side while staying reachable from the low side.
// Tops are level; the four edges meet, without overlaps or slivers of empty air.
export const stair=Array.from({length:4},(_,j)=>({half:stairWidth/2,near:deck.far+j*.30,far:deck.far+(j+1)*.30,top:.87-(j+1)*.11}))
export const nearManor=(x,z)=>Math.abs(x-origin[0])<15&&Math.abs(z-origin[1])<15
export function porchTop(x,z){
 if(!nearManor(x,z))return null
 const [u,v]=toManor(x,z)
 for(const b of [deck,...stair])if(Math.abs(u)<=b.half && v>=b.near && v<=b.far)return b.top
 return null
}
// Only the public entrance and the central planted island visible in the
// dated courtyard photograph. Not a cadastral map. Waypoints follow mapped
// footways around the bed; camera detours do not imply a free route indoors.
export const gate=[241.8,262.7], gateAngle=Math.atan2(50.99,65.5)
export const bed=[215.55,231.80,7.05]
export const approach=[[243.65,265.0],gate,[238,257.3],[237.5,255.6],[222.4,237.6],
 [223.3,236.7],[224.4,234.4],[224.9,231.9],[224.7,229.3],[223.8,227],[220.3,223.3],[215.0,221.9],[212.54,221.04],[208.99,226.52]]
export function blockedManor(x,z){
 if(nearManor(x,z)){
   const [u,v]=toManor(x,z)
   const {half,back,tip,clearance}=facade
   if(Math.hypot(Math.max(0,Math.abs(u)-half),Math.max(0,back-v,v-tip))<=clearance)return true
   // Circle for the walker's body against the 53 cm square plinth (Minkowski sum).
   if(Math.abs(v-columnZ)<.50 && columnXs.some(c=>Math.hypot(Math.max(0,Math.abs(u-c)-.265),Math.max(0,Math.abs(v-columnZ)-.265))<=.22))return true
 }
 if(x<197||x>252||z<219||z>278)return false
 if(Math.hypot(x-bed[0],z-bed[1]) < bed[2]+.06)return true
 const dx=x-gate[0],dz=z-gate[1],c=Math.cos(gateAngle),s=Math.sin(gateAngle)
 const u=Math.abs(dx*c-dz*s),v=dx*s+dz*c
 return u>=1.54 && u<=10.75 && Math.abs(v)<.31
}
