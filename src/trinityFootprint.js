// OSM endpoints used by the yard façade. Local +Z faces the courtyard.
const dx=6, dz=-12.1
export const width=Math.hypot(dx,dz), cx=3.1, cz=-192.65, yaw=Math.atan2(dz,-dx)
const c=Math.cos(yaw), s=Math.sin(yaw), a=-width/2
export const lowerStair={toe:a+3.28,top:a+1.44,front:2.52,depth:.87}
export const yardWorld=(x,z)=>[cx+c*x+s*z,cz-s*x+c*z]
export function stairBlocks(x,z) {
  // The closed lower flight is not a staircase in the navigation graph.
  // Local rectangle plus a small body margin, not a blanket courtyard block.
  if(Math.abs(x-cx)>10||Math.abs(z-cz)>10)return false
  const X=c*(x-cx)-s*(z-cz), Z=s*(x-cx)+c*(z-cz), pad=.23
  return X>=lowerStair.top-pad && X<=lowerStair.toe+pad &&
    Z>=lowerStair.front-lowerStair.depth-pad && Z<=lowerStair.front+pad
}
