// A local frame for the public forecourt. +v faces the avenue; u follows the
// broad stairs. Heights/widths are model dimensions, not an as-built survey.
export const palaceFrame = {x:226.35,z:409.6,yaw:0.655}
const {x:cx,z:cz,yaw} = palaceFrame, c=Math.cos(yaw), s=Math.sin(yaw)
export const siteXY=(u,v)=>[cx+c*u+s*v, cz-s*u+c*v]
export const siteUV=(x,z)=>[(x-cx)*c-(z-cz)*s,(x-cx)*s+(z-cz)*c]
// Georeferenced first, not placed on the route's explanatory marker.
export const zero = {x:321.282855,z:532.4508525,box:0.83,height:0.50}
export const stairs = {topV:69.5, run:8.4, count:14, half:45, deck:4.375}
export const outsideV=stairs.topV+stairs.run
export const palacePiers=Array.from({length:13},(_,i)=>({u:(i-6)*8.63,v:Math.abs(i-6)===3?61.9:66.74,halfU:1.28,halfV:3.05}))
export function stairTop(u,step,terrain) {
  const at=terrain(...siteXY(u,outsideV))+0.045,
    top=terrain(cx,cz)+stairs.deck
  return at+(top-at)*(step/stairs.count)
}
export function plazaSurface(x,z,terrain) {
  if(Math.abs(x-cx)>136 || Math.abs(z-cz)>136) return null
  const [u,v]=siteUV(x,z)
  if(Math.abs(u)>stairs.half || v<59.5 || v>outsideV) return null
  if(v<=stairs.topV) return terrain(cx,cz)+stairs.deck
  const step=Math.min(stairs.count,Math.floor((outsideV-v)/(stairs.run/stairs.count))+1)
  return stairTop(u,step,terrain)
}
// null leaves the OSM passability unchanged. The sole access override is the
// verified exterior approach to the dark glass wall; no invented interior.
export function plazaPass(x,z){
  if(Math.abs(x-zero.x)<3 && Math.abs(z-zero.z)<3){
    const u=(x-zero.x)*c-(z-zero.z)*s,v=(x-zero.x)*s+(z-zero.z)*c
    if(Math.hypot(u,v)<1.39 || (Math.abs(u)<=zero.box+0.23 && Math.abs(v)<=zero.box+0.23))return false
    if(Math.abs(Math.abs(u)-1.37)<.37 && Math.abs(Math.abs(v)-1.37)<.37)return false
  }
  if(Math.abs(x-cx)>136 || Math.abs(z-cz)>136)return null
  const [u,v]=siteUV(x,z)
  if(v<59.5 || v>outsideV+0.4 || Math.abs(u)>56.5)return null
  if(v<=69.72 && Math.abs(u)>stairs.half-0.25)return false
  if(v>69.72 && v<outsideV-0.12 && Math.abs(u)>stairs.half-0.25 && Math.abs(u)<stairs.half+0.26)return false
  if(v<60.60)return false
  if(palacePiers.some(p=>Math.abs(u-p.u)<p.halfU+0.24 && Math.abs(v-p.v)<p.halfV+0.24))return false
  return Math.abs(u)<stairs.half-0.25 ? true : null
}
