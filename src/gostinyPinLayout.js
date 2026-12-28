// Only the portico and the shopfront overview need exhibit-aware annotations.
// Keep small conservative world boxes, not a duplicate Three.js scene or a width table.
// The regression test compares these envelopes with the actual façade meshes.
import { Vector3 } from 'three'
import { city, ground } from './geo.js'

function envelopes(id, originX, originZ, angle, centres, z, halfX, halfZ, bottom, top) {
  const b = city.buildings.find(b => b[0] === id)
  const y = ground(b.cx, b.cz), c = Math.cos(angle), s = Math.sin(angle)
  return centres.map(cx => {
    const corners = []
    for (const x of [cx - halfX, cx + halfX]) for (const dz of [z - halfZ, z + halfZ])
      for (const h of [bottom, top])
        corners.push(new Vector3(originX + x*c + dz*s, y+h, originZ - x*s + dz*c))
    return corners
  })
}
const gallery = [25387321,-110.75,312.75,-1.073]
const domes = envelopes(...gallery,[-25.8,25.8],-.22,2.21,2.12,12.84,18.02)
export const exhibits = {
  columns: envelopes(25387237,-66.70,301.13,2.079,[-4.87,-2.22,2.22,4.87],4.38,.61,.58,.26,8.34),
  domes,
  // The overview's button belongs beneath the building. Its dot and the
  // entire text pill must avoid both roof silhouettes and both balcony tiers.
  shopfront: [...domes, ...envelopes(...gallery,[0],0,28.15,2.45,-.8,15.2)],
}
export function screenExhibits(key,camera,width,height,w,h) {
  return exhibits[key].flatMap(corners => {
    const a = corners.map(p=>p.clone().project(camera))
    if(a.every(p=>p.z>1)||a.every(p=>p.z< -1)) return []
    const xs=a.map(p=>(width+p.x*w)/2), ys=a.map(p=>(height-p.y*h)/2)
    return [{left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)}]
  })
}

// Find the nearest feasible centre. The forbidden regions in centre-space are
// rectangles, so the nearest legal point lies on the preferred point, a stage
// boundary, a forbidden edge, or an intersection of two such edges.
export function clearPin(x,y,width,height,footprint,obstacles,gap=8) {
  const lx=gap-footprint.left, rx=width-gap-footprint.right
  const ty=gap-footprint.top, by=height-gap-footprint.bottom
  if(rx<lx || by<ty) return null
  const clamp=(v,l,r)=>Math.max(l,Math.min(r,v))
  const boxes=obstacles.map(b=>({
    left:b.left-gap-footprint.right, right:b.right+gap-footprint.left,
    top:b.top-gap-footprint.bottom, bottom:b.bottom+gap-footprint.top,
  }))
  const xs=new Set([clamp(x,lx,rx),lx,rx]), ys=new Set([clamp(y,ty,by),ty,by])
  for(const b of boxes) {
    for(const k of [b.left,b.right]) if(k>=lx && k<=rx) xs.add(k)
    for(const k of [b.top,b.bottom]) if(k>=ty && k<=by) ys.add(k)
  }
  let best=null, score=Infinity
  for(const i of xs) for(const j of ys) {
    if(boxes.some(b=>i>b.left && i<b.right && j>b.top && j<b.bottom)) continue
    const d=(i-x)**2+(j-y)**2
    if(d<score){best={x:i,y:j};score=d}
  }
  return best
}
