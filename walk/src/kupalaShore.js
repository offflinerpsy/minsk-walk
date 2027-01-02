// Estimated short embankment section, not the location of a surveyed quay.
// These are adjacent vertices of the water cutout used by map.js/geo.js, not
// guessed points on the river surface. The two clipped end fractions retain
// approximately the previous 16 m extent around the mapped approach (an estimate).
const A=[519.2,-38.3], B=[553.3,-69.1], C=[635.6,-139.3]
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
export const shoreline=[.85,.925,1].map(t=>mix(A,B,t))
shoreline.push(mix(B,C,.042),mix(B,C,.084))
const side=(a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);return [-dz/l,dx/l]}
const sides=shoreline.slice(1).map((b,i)=>side(shoreline[i],b))
const sections=shoreline.map((p,i)=>{
 const a=sides[Math.max(0,i-1)],b=sides[Math.min(i,sides.length-1)]
 const k=1+a[0]*b[0]+a[1]*b[1];return {p,n:a.map((v,j)=>(v+b[j])/k)}
})
const at=({p,n},s)=>p.map((v,i)=>v+n[i]*s)
// The cap, modelled 0.665 m above ground, and the local length are visual
// estimates from the archival stone waterfront, not evidence of current dimensions.
// Centre line on the dry side, shared by rendering and buffered collision.
export const bankLip=sections.map(s=>at(s,.2))
export const bankBuffer=.557 // widest cap edge 0.26 m + capsule 0.29 m, with rounding margin
export function bankSectionRings(ground) {
 return sections.map(s=>{
  const h=ground(...at(s,.2))
  // River-shader datum is -0.62 m. A buried heel anchors on the dry side;
  // the water-facing wall continues beneath the model water (no claim about bed depth).
  const base=Math.min(-.74,h-.20)
  const profile=[[-.06,base],[.43,base],[.43,h+.545],[.46,h+.567],[.46,h+.642],[.435,h+.665],
   [.012,h+.665],[-.012,h+.643],[-.012,h+.57],[.035,h+.545],[.035,h+.032],[-.06,h-.045]]
  return profile.map(([u,y])=>{const [x,z]=at(s,u);return [x,y,z]})
 })
}
// Ring offsets are ordered from water to land around the closed face. The
// cross-section is constant in topology; end caps and adjacent strips meet
// exactly, including the slight bend in the mapped shoreline.
