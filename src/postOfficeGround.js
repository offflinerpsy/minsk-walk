// Local frame of the raised portico: X alongside the facade, +Z into the avenue.
// Only the open apron is walkable. The three doors remain solid; there is no interior.
export const postFrame = { x:-371.3, z:1166.8, yaw:Math.atan2(-13.8,-17) }
const C=Math.cos(postFrame.yaw), S=Math.sin(postFrame.yaw)
export const postSill=.11, postFront=1.35, postRear=-2.72, postFlat=-1.85
export function postWorld(x,z) { return [postFrame.x+x*C+z*S,postFrame.z-x*S+z*C] }
export function postLocal(x,z) {
  const a=x-postFrame.x,b=z-postFrame.z
  if(Math.abs(a)>14||Math.abs(b)>14)return null
  return [a*C-b*S,a*S+b*C]
}
export function apronHeight(x,z,terrain){
  return postSill+(terrain(x,postFront)-postSill)*Math.max(0,Math.min(1,(z-postFlat)/(postFront-postFlat)))
}
export function postFloor(local,ground){
  if(!local)return null
  const [x,z]=local
  if(Math.abs(x)>5.16||z<postRear||z>postFront)return null
  const base=ground(postFrame.x,postFrame.z)
  return base+apronHeight(x,z,(u,v)=>ground(...postWorld(u,v))-base)
}
export function postCollision(local){
  if(!local)return null
  const [x,z]=local, ax=Math.abs(x)
  // The paired flanking shafts share a solid plinth. Keep the observer ~22cm clear.
  if(Math.abs(ax-8.39)<3.18+.22 && z>=-2.17 && z<=.715)return false
  if(ax>4.39 || z<postRear || z>postFront)return null
  if(z< -2.15 || (z< -1.25 && (Math.abs(ax-1.61)<.66 || Math.abs(ax-4.83)<.66)))return false
  return true
}
