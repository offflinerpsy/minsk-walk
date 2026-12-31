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
// This is a local material interpretation, not a correction to the
// imported footprints. At the park entrance paved[1001] overlaps the park
// green landuse; keeping it above all vegetation made the whole wedge a plaza.
export function paintAlleyVerge(ctx, x, z, radius) {
  if (Math.hypot(Math.max(0,Math.abs(x-987)-radius),Math.max(0,Math.abs(z-78)-radius))>58)return
  ctx.save()
  ctx.beginPath()
  for (const ring of city.paved[1001]) {
    ctx.moveTo(ring[0],ring[1])
    for (let i=2;i<ring.length;i+=2) ctx.lineTo(ring[i],ring[i+1])
    ctx.closePath()
  }
  ctx.clip('evenodd')
  const fade = ctx.createRadialGradient(987,78,34,987,78,58)
  fade.addColorStop(0,'#849951')
  fade.addColorStop(.36,'#849951f0')
  fade.addColorStop(.7,'#84995166')
  fade.addColorStop(1,'#84995100')
  ctx.fillStyle = fade
  ctx.fillRect(928,19,118,118)
  ctx.restore()
}

export function paintAlleys(ctx, roads, stroke, x, z, radius) {
  if(x+radius<950||x-radius>1145||z+radius<30||z-radius>432)return
  ctx.save()
  // Use complete mapped axes; the earlier 6 m visit clip caused a square
  // cutoff in the middle of the strand. The asphalt cap is at node 382892770.
  for(const i of paved){const [,w,,p]=roads[i];stroke(ctx,p,w+.24,'#8c8e7f');stroke(ctx,p,w+.11,'#b1ada0');stroke(ctx,p,w,'#c6b79f')}
  ctx.lineCap='butt'
  for(const i of asphalt){const [,w,,p]=roads[i];stroke(ctx,p,w+.24,'#899180');stroke(ctx,p,w+.11,'#b5b2a4');stroke(ctx,p,w,'#777b79')}
  ctx.restore()
}

// Documentary photographs show irregular trunks on both sides, not surveyed
// positions. Place only local clusters, off the actual imported paved axes.
const nearRoads = city.roads.flatMap(([kind,w,bridge,p])=>{
  if(!p.some((x,i)=>!(i%2)&&x>943&&x<1048&&p[i+1]>33&&p[i+1]<147))return []
  const lines=[]
  for(let i=2;i<p.length;i+=2){
    const [a,b,x,z]=p.slice(i-2,i+2);const dx=x-a,dz=z-b,l=dx*dx+dz*dz
    if(l>0)lines.push({a,b,dx,dz,l,margin:w/2+1.05})
  }
  return lines
})
export function vergeTrees() {
  const bands = [[[1020.3,53.7],[978.1,86]],[[960.4,48.4],[981.1,93.2]],[[984.6,96.1],[1018.1,122.8]]]
  return bands.flatMap(([[a,b],[x,z]],band)=>{
    const dx=x-a,dz=z-b,length=Math.hypot(dx,dz),n=Math.floor(length/5.1)
    return [-1,1].flatMap(side=>Array.from({length:n},(_,i)=>{
      const t=(i+.31+((i+band)%3)*.17)/n
      const offset=side*(2.55+((i*7+band*3)%6)*.43)
      return [a+t*dx-dz/length*offset,b+t*dz+dx/length*offset,
        8.8+((band*7+i*3+(side+1))%9)*.57]
    }))
  }).filter(([x,z])=>alleyClear(x,z)&&nearRoads.every(e=>closest(x,z,e)>e.margin**2))
}

// Low model kerb where the river-side verge turns. Stop its other edges
// short of mapped entrances, so no edging ever crosses a walkable branch.
export const seamAxis = [[956.3,43.02],[965.5,55.1],[970.7,68.9],[973.1,74.45]]
export function seamKerb(){
  const out=[]
  for(let i=1;i<seamAxis.length;i++){
    const [x,z]=seamAxis[i-1], [a,b]=seamAxis[i]
    const n=Math.ceil(Math.hypot(a-x,b-z)/.46)
    for(let j=0;j<n;j++)out.push([x+(a-x)*j/n,z+(b-z)*j/n])
  }
  out.push(seamAxis.at(-1))
  return out.map(([x,z],i)=>{
    const [a,b]=out[Math.max(0,i-1)],[c,d]=out[Math.min(out.length-1,i+1)]
    const n=Math.hypot(c-a,d-b),nx=(b-d)/n,nz=(c-a)/n
    return [[x+nx*1.0,z+nz*1.0],[x+nx*1.14,z+nz*1.14]]
  })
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
