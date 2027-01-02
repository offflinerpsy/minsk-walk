import { path } from './mw442Control.js'
import { world } from './kupalaThreshold.js'
import { actors, at, axis, norm, length, crossingRoad } from './additions/kupala-crossing-logic.js'

// The walk, entrances and museum approach follow the same surveyed points
// as the first-person camera. The short forecourt stroll is a model choice.
const walks = [
  path.slice(0,4), path.slice(8,10), path.slice(9,18), path.slice(17,26),
  path.slice(25,38), path.slice(37,44), path.slice(43,48), path.slice(47,51),
  path.slice(50,54), path.slice(53,56), [world(-15,4.65),world(15,4.65)],
]

function line(points) {
  const edges = []
  let len = 0
  for (let i = 1; i < points.length; i++) {
    const [x,z] = points[i-1], dx = points[i][0]-x, dz = points[i][1]-z
    const d = Math.hypot(dx,dz)
    edges.push({x,z,u:dx/d,v:dz/d,len:d,end:len+=d,w:2})
  }
  const xs = points.map(p => p[0]), zs = points.map(p => p[1])
  return {edges, len, minX:Math.min(...xs), maxX:Math.max(...xs),
    minZ:Math.min(...zs),maxZ:Math.max(...zs),actors:[],park:true,car:false}
}

// Shortlist the nearby traffic lanes once. Keep the two signal-controlled
// pedestrians as the only ones allowed to step out on the avenue.
const inDistrict = (x,z) => x > 410 && x < 748 && z > -115 && z < 375
const near = (x,z,e,r) => {
  const dx=x-e.x, dz=z-e.z
  const along=Math.max(0, Math.min(e.len, dx*e.u+dz*e.v))
  return (dx-along*e.u)**2+(dz-along*e.v)**2 < r*r
}
export function district(roads, pick, coats) {
  const motor = [], paths = walks.map(line)
  for (const [kind,width,,p] of roads) {
    if (kind<2) continue
    for (let i=2;i<p.length;i+=2) {
      const x=p[i-2], z=p[i-1], dx=p[i]-x, dz=p[i+1]-z
      if (Math.max(x,p[i])<398 || Math.min(x,p[i])>760 ||
          Math.max(z,p[i+1])< -127 || Math.min(z,p[i+1])>387) continue
      const len=Math.hypot(dx,dz)
      if (len) motor.push({x,z,u:dx/len,v:dz/len,len,r:width/2+.25})
    }
  }
  const edges = paths.flatMap(p=>p.edges)
  function reserved(x,z,park) {
    if (!inDistrict(x,z)) return false
    if (crossingRoad(x,z) || motor.some(e=>near(x,z,e,e.r))) return true
    return !park && edges.some(e=>near(x,z,e,1.38))
  }
  let id=0
  const outfit = (runner=false) => {
    const k=id++
    return {
      style:runner ? 3 : (k*5+1)%6, color:runner?pick([0xcc4731,0x318380,0x366aa6]):pick(coats),
      scale:[.995,1.075,1.03,1.12,.97,1.045,1.09][k%7], phase:(k*.381966+.17)%1,
      skin:pick([0xfff9ef,0xecd3bd,0xffffff,0xf3dfd1]), runner,
      trousers:pick([0x243952,0x34434e,0x544740,0x383844,0x50678a]),
      pack:!runner && k%4===2 ? pick([0x753e32,0x3f5069,0x916841]):0,
      lane:.38, phone:!runner && k%7===3,
    }
  }
  for (const [index,p] of paths.entries()) {
    const n=Math.max(1,Math.round(p.len/30))
    for (const dir of [1,-1]) {
      const running=[3,6,7,8].includes(index) && dir<0
      const speed=dir*(running ? 2.66 : 1.04+((index+dir+5)%5)*.122)
      for (let j=0;j<n;j++) {
        const offset=(j+(dir>0?.23:.67))*p.len/n
        const a={...outfit(running && j===0),speed,dir,offset,lane:.18}
        if (running && j!==0) a.speed=-1.48
        if (dir>0 && !j && [0,2,3,5,7,9].includes(index)) {
          a.partner=-1
          a.phone=false
          p.actors.push({...outfit(),speed,dir,partner:1,offset:offset+.17,phone:false})
        } else if ((index===10 || index===4 || index===6) && dir>0 && j===0) {
          a.pause=true
          a.phone=true
        }
        p.actors.push(a)
      }
    }
  }
  const waiting = [
    {...outfit(),color:0x54809a,style:0,pack:0x874b38,phone:false},
    {...outfit(),color:0xda753f,style:1,pack:0,phone:false},
  ]
  const vehicles = [
    {color:0xae6a46,style:0,scale:1}, {color:0x727b8b,style:2,scale:1},
    {color:0xe6e2d7,style:2,scale:.98}, {color:0x365457,style:1,scale:1.04},
  ]
  function signalActors(t,cx,cy,cz,ground,cars,people,clip,pos) {
    if ((cx-631)**2+(cz-296)**2>410**2) return
    const sim=actors(t)
    // The adjacent lanes share the protected signal clock. A small lag on
    // release leaves the tail of each car well clear before the next invitation.
    for (const [i,m] of actors(t-1.15).cars.entries()) {
      const s=m.s+3.25, n=m.n-(i?1.8:1.25)*m.dir
      sim.cars.push({...m,s,n,p:at(s,n)})
    }
    for (const car of [true,false]) {
      for (const [i,m] of (car ? sim.cars : sim.walkers).entries()) {
        if (m.visible===false) continue
        const [x,z]=m.p, y=ground(x,z)+.024, dir=m.dir, [u,v]=car?norm:axis
        const dist=(cx-x)**2+(cy-y-.8)**2+(cz-z)**2
        if (dist>(car?340:190)**2) continue
        pos.set(x,y+.8,z)
        if (clip.planes.some(p=>p.distanceToPoint(pos)<(car?-3:-1.1))) continue
        const a=car?vehicles[i]:waiting[i]
        const d=car?m.n:m.s
        const reveal=Math.min(1, (Math.sqrt(dist)-(car?2.2:.67))*3, car?(60-Math.abs(d))/10:1)
        if (reveal<=0) continue
        Object.assign(a,{x,y,z,dir,protected:true,u:u*dir,v:v*dir,d,dist,reveal,braking:m.stop,
          motion:car?1:m.walking?Math.min(1,(d+1.2)*2,(length+1.2-d)*2):0})
        if (car) cars.push(a)
        else people.push(a)
      }
    }
  }
  return {paths,reserved,signalActors}
}

// Analytic integral of a smooth 1 s deceleration, a pause and the reverse
// ramp. A visitor stops to check a phone and resumes without a pose reset.
export function promenadeTime(t,a) {
  const period=36, lap=Math.floor(t/period), u=t-lap*period
  const q=Math.min(1,Math.max(0,Math.abs(u-18)-2))
  a.motion=q*q*(3-2*q)
  return lap*31+15.5+Math.sign(u-18)*(q*q*q*(1-q*.5)+Math.max(0,Math.abs(u-18)-3))
}
