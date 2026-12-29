// The only polygon replaced by the opt-in walking example is the palace itself.
// This module is independent of geo.js, so the city can import it without a cycle.
export const xy0=[386.5,431.8], angle=Math.atan2(-31.6,25.2), span=Math.hypot(25.2,31.6)
const c=Math.cos(angle),s=Math.sin(angle)
export const toLocal=(x,z)=>[c*(x-xy0[0])-s*(z-xy0[1]),s*(x-xy0[0])+c*(z-xy0[1])]
export const stepsSpec=Array.from({length:8},(_,i)=>({front:3.64-i*.41,top:1.46-(7-i)*.178,back:-4.1,width:span-.44}))
export const halfFloor=(span-.45)/2, columnZ=-1.64, columnPitch=4.06
// No room beyond the door line is exposed. Include the marble jambs and an
// 18 cm visitor radius. At the sides, do not reopen unrelated OSM contours.
export function porticoCell(x,z) {
  if(Math.abs(x-xy0[0])>30||Math.abs(z-xy0[1])>30)return null
  const [u,v]=toLocal(x,z)
  if(Math.abs(u)>span/2+.23||v>3.85||v< -8.2)return null
  if(v< -7.0)return 'wall'
  if(Math.abs(v-columnZ)<1.10 && Math.abs(u)<=19.39 &&
    Array.from({length:10},(_,i)=>(i-4.5)*columnPitch).some(q=>Math.abs(q-u)<1.10))return 'column'
  return 'walk'
}
export function treadOffset(x,z){
  if(Math.abs(x-xy0[0])>30||Math.abs(z-xy0[1])>30)return null
  const [u,v]=toLocal(x,z)
  if(v< -8.2||v>3.6400000001)return null
  for(let i=7;i>=0;i--){const t=stepsSpec[i];if(Math.abs(u)<=t.width/2+1e-10&&v>=t.back-1e-10&&v<=t.front+1e-10)return t.top}
  return Math.abs(u)<=halfFloor && v<=-4 && v>=-8.2 ? 1.46 : null
}
export function support(x,z,ground) {
  const terrain=ground(x,z),h=treadOffset(x,z)
  return h===null?terrain:Math.max(terrain,ground(...xy0)+h)
}
