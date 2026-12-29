// OSM node 3588199861 v12, local coordinates. Positive local Z faces ESE.
export const center = [1138.09482, 401.73735]
export const yaw = Math.PI / 3
const c=Math.cos(yaw), s=Math.sin(yaw)
export const worldAt=(u,v)=>[center[0]+c*u+s*v, center[1]-s*u+c*v]
export const localAt=(x,z)=>[c*(x-center[0])-s*(z-center[1]),s*(x-center[0])+c*(z-center[1])]
export const guard=[10.5,7.8]
export function wheelYard(x,z) {
 if(Math.abs(x-center[0])+Math.abs(z-center[1])>34) return false
 const [u,v]=localAt(x,z)
 return Math.abs(u)<=guard[0]+.24 && Math.abs(v)<=guard[1]+.24
}
// Synthetic planting is not evidence of a real, mapped tree. Keep its canopy
// clear of the fenced foundation and the wheel's swept envelope.
export function wheelCanopyOverlap(x,z,height){
 if(Math.abs(x-center[0])+Math.abs(z-center[1])>73) return false
 const [u,v]=localAt(x,z).map(Math.abs),r=.55*height+1
 return (u<guard[0]+r && v<guard[1]+r) || (u<26+r && v<2.2+r)
}
