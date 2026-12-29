// OSM footway surface tags verified on the numbered, versioned ways listed in
// docs/gorky-alleys.md. No blanket surface assignment to the park or unknown ways.
import city from '../data/city.json' with { type: 'json' }
import walk from '../data/gorky-alleys-walk.json' with { type: 'json' }
const paved = [10154, 4563, 558, 886, 5189, 5171, 487]
const asphalt = [17667]
export const inAlleySector = (x, z) => x > 950 && x < 1145 && z > 42 && z < 432
const legs = walk.path.slice(1).map(([x,z],i)=>{
  const [a,b]=walk.path[i]
  return {a,b,dx:x-a,dz:z-b,l:(x-a)**2+(z-b)**2}
})
const closest = (x,z,t) => {
  const u=Math.max(0,Math.min(1,((x-t.a)*t.dx+(z-t.b)*t.dz)/t.l))
  return (x-t.a-u*t.dx)**2+(z-t.b-u*t.dz)**2
}
export const alleyClear = (x,z) => !inAlleySector(x,z) || legs.every(t=>closest(x,z,t)>1.16**2)
export const parkBench = (x,z) => [[1040.5,182.3],[1037.8,185],[1111.9,231.9],[1141.9,217.5]].some(([a,b])=>Math.abs(x-a)<.05&&Math.abs(z-b)<.05)
export function paintAlleys(ctx, roads, stroke, x, z, radius) {
  if(x+radius<950||x-radius>1145||z+radius<42||z-radius>432)return
  ctx.save()
  // Restrict to the selected walking corridor so long adjoining ways are not restyled.
  ctx.beginPath()
  for(const {a,b,dx,dz,l} of legs){
    const n=3/Math.sqrt(l),ox=dz*n,oz=-dx*n
    ctx.moveTo(a+ox,b+oz);ctx.lineTo(a+dx+ox,b+dz+oz);ctx.lineTo(a+dx-ox,b+dz-oz);ctx.lineTo(a-ox,b-oz);ctx.closePath()
  }
  ctx.clip()
  // Each area is painted directly into one terrain texel field. No raised,
  // coplanar paving strip or geometric seam. Unknown surface remains as imported.
  for(const i of paved){const [,w,,p]=roads[i];stroke(ctx,p,w+.26,'#9a9b8b');stroke(ctx,p,w,'#c6b79f')}
  // Butt cap places the asphalt/material join on the exact OSM endpoint.
  ctx.lineCap='butt'
  for(const i of asphalt){const [,w,,p]=roads[i];stroke(ctx,p,w+.20,'#85877e');stroke(ctx,p,w,'#777b79')}
  ctx.restore()
}


// Free walking also respects fixtures outside the walking centreline. Reproduce
// the existing landscape.js bench orientation (one draw per imported bench)
// rather than inventing an OSM direction that the point does not contain.
let benchSeed=475
const benches=city.benches.map(([x,z])=>{
  benchSeed=(Math.imul(benchSeed,1664525)+1013904223)>>>0
  const a=(benchSeed/4294967296)*Math.PI
  return {x,z,c:Math.cos(a),s:Math.sin(a)}
}).filter(q=>parkBench(q.x,q.z))
const poles=city.lamps.filter(([x,z])=>inAlleySector(x,z))
const treeGrid=new Map()
export function rememberAlleyTrunks(planted){
  treeGrid.clear()
  for(const [x,z,h] of planted){
    if(!inAlleySector(x,z)||!alleyClear(x,z))continue
    const k=Math.floor(x/4)+','+Math.floor(z/4)
    if(!treeGrid.has(k))treeGrid.set(k,[])
    treeGrid.get(k).push([x,z,Math.max(.18,Math.min(.43,h*.032))])
  }
}
export function alleyBlocked(x,z){
  if(!inAlleySector(x,z))return false
  const margin=.16
  for(const q of benches){
    const dx=x-q.x,dz=z-q.z
    if(Math.abs(dx*q.c-dz*q.s)<=.89+margin&&Math.abs(dx*q.s+dz*q.c)<=.32+margin)return true
  }
  if(poles.some(([px,pz])=>Math.abs(x-px)<=.12+margin&&Math.abs(z-pz)<=.12+margin))return true
  const u=Math.floor(x/4),v=Math.floor(z/4)
  for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++)
    for(const [px,pz,r] of treeGrid.get(i+','+j)||[])if((x-px)**2+(z-pz)**2<(r+margin)**2)return true
  return false
}
