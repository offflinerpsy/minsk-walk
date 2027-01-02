// Camera-only adjustments in metres, in projected scene space. The graph,
// minimap and distance meter remain on the original OSM route. Endpoint shifts
// interpolate on both adjacent segments, equally in either direction.
const corrections=new Map([
 ['212.86/484.18',[-.681,.589]], // side of the Palace, stop on October Square
 ['132.73/246.14',[-.37,-.49]],  // bend by Internatsionalnaya
 ['135.51/243.77',[-.24,-.32]]
])
export function cameraTrack22(graphTrack){
 const offsets=graphTrack.path.map(([x,z])=>corrections.get(x+'/'+z))
 if(!offsets.some(Boolean))return graphTrack
 const path=graphTrack.path
 return {...graphTrack,sample(d){
   const s=graphTrack.sample(d),i=s.index,a=offsets[i-1],b=offsets[i]
   if(!a&&!b)return s
   const [x,z]=s.position,[X,Z]=path[i-1],[u,v]=path[i]
   const t=Math.min(1,Math.hypot(x-X,z-Z)/(Math.hypot(u-X,v-Z)||1))
   const mix=k=>(a?.[k]||0)*(1-t)+(b?.[k]||0)*t
   return {...s,position:[x+mix(0),z+mix(1)]}
 }}
}
