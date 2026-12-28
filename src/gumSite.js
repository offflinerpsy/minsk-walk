// Coordinates of the existing avenue model: x along the avenue, z out of its facade.
// Independent of Three so navigation and the visible three sills share one datum.
const c = Math.cos(.693), s = Math.sin(.693)
export const gumFront = 33.22, gumDoors = [-3.63, 0, 3.63], sillHalf = 1.59
// The Lenin elevation's cap overhangs *both* longitudinal ends. These are
// shared mesh dimensions; keep the walker radius clear of the outer cap
// (not just the masonry block). The doors are on the other elevation.
export const gumLeninSide = {u:53.66, v:15.73, width:35.06}
export const gumCapWidthExtra = .61
const sideHalf = (gumLeninSide.width + gumCapWidthExtra) / 2 + .20
export const gumWorld = (u, v) => [43 + c*u + s*v, 716 - s*u + c*v]
export const gumLocal = (x, z) => [c*(x-43) - s*(z-716), s*(x-43) + c*(z-716)]
export function sillTop(i, terrain) {
  const x = 12.44 + gumDoors[i]
  return Math.max(terrain(...gumWorld(x-sillHalf,gumFront+1.06)), terrain(...gumWorld(x+sillHalf,gumFront+1.06))) + .035
}
export function apron(i, u, d, terrain) {
  const y = terrain(...gumWorld(12.44+gumDoors[i]+u,gumFront+d))
  const t = Math.max(0,Math.min(1,(d-1.06)/.64))
  return (1-t)*sillTop(i,terrain)+t*y
}
export function gumWalkY(x,z,terrain) {
  if(x<52||x>99||z<714||z>755)return null
  const [u,v]=gumLocal(x,z),d=v-gumFront
  if(d<.39||d>1.7)return null
  const i=gumDoors.findIndex(a=>Math.abs(u-12.44-a)<=sillHalf)
  return i<0?null:apron(i,u-12.44-gumDoors[i],d,terrain)
}
export function gumWall(x,z) {
  if(x<5||x>121||z<665||z>770)return false
  const [u,v]=gumLocal(x,z),d=v-gumFront
  const atDoor = gumDoors.some(a => Math.abs(u - 12.44 - a) < 1.67)
  if (u >= -28.76 && u <= 53.8 && d >= -.65 && d < (atDoor ? .97 : 1.32)) return true
  return u>=53.2 && u<=54.93 && Math.abs(v-gumLeninSide.v)<=sideHalf
}

// Intersections of the outer edge with both axes and diagonals of the terrain
// triangulation. Without these the apron can bridge a slope break by a fraction
// of a millimetre between two otherwise flush sampled vertices.
export function sillVertices(i, cell){
  const out=[-sillHalf,0,sillHalf]
  const a=gumWorld(12.44+gumDoors[i]-sillHalf,gumFront+1.7)
  const b=gumWorld(12.44+gumDoors[i]+sillHalf,gumFront+1.7)
  for(const [lo,hi] of [[a[0],b[0]],[a[1],b[1]],[a[0]+a[1],b[0]+b[1]]]){
    for(let k=Math.ceil(Math.min(lo,hi)/cell);k<=Math.floor(Math.max(lo,hi)/cell);k++){
      const t=(k*cell-lo)/(hi-lo)
      if(t>0&&t<1)out.push(-sillHalf+t*2*sillHalf)
    }
  }
  return [...new Set(out)].sort((a,b)=>a-b)
}
