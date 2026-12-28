// Only the public entrance and the central planted island visible in the
// dated courtyard photograph. Not a cadastral map. Waypoints follow mapped
// footways around the bed; camera detours do not imply a free route indoors.
export const gate=[241.8,262.7], gateAngle=Math.atan2(50.99,65.5)
export const bed=[215.55,231.80,7.05]
export const approach=[[243.65,265.0],gate,[238,257.3],[237.5,255.6],[222.4,237.6],
 [223.3,236.7],[224.4,234.4],[224.9,231.9],[224.7,229.3],[223.8,227],[220.3,223.3],[215.0,221.9],[212.54,221.04],[208.99,226.52]]
export function blockedManor(x,z){
 if(x<197||x>252||z<219||z>278)return false
 if(Math.hypot(x-bed[0],z-bed[1]) < bed[2]+.06)return true
 const dx=x-gate[0],dz=z-gate[1],c=Math.cos(gateAngle),s=Math.sin(gateAngle)
 const u=Math.abs(dx*c-dz*s),v=dx*s+dz*c
 return u>=1.54 && u<=10.75 && Math.abs(v)<.31
}
