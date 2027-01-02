import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { pass, blockedSurface, surface, city, rand, ground, clamp } from './geo.js'
import { sample } from './mw442Control.js'
import { crossingRoad } from './additions/kupala-crossing-logic.js'
import { roadHeight } from './curbs.js'

const stops=[6,50,163,241,430,519,644,773,844]
const {sin,cos,atan2,hypot}=Math

export function flockSpots() {
  const random=rand(47893), birds=[]
  for(const d of stops) {
    const origin=sample(d)
    const roads=[]
    for(const [k,w,,p] of city.roads) if(k>=2) for(let i=2;i<p.length;i+=2) {
      const a=p[i-2],b=p[i-1],u=p[i]-a,v=p[i+1]-b
      if(hypot(a-origin.x,b-origin.z)<hypot(u,v)+w/2+5) roads.push([a,b,u,v,w/2])
    }
    const count=3+Math.floor(random()*4)
    let placed=0
    for(let i=0;i<130 && placed<count;i++) {
      const angle=random()*6.283,r=.24+random()*1.27
      const x=origin.x+r*cos(angle),z=origin.z+r*sin(angle),y=surface(x,z)
      if(!Number.isFinite(y) || birds.some(p=>hypot(x-p.x,z-p.z)<.65)) continue
      if(roads.some(([a,b,u,v,h])=>{
        const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1),0,1)
        return hypot(x-a-t*u,z-b-t*v)<h+.45
      })) continue
      let safe=true
      for(let j=0;j<=8;j++) {
        const X=x+(j===8?0:.33*cos(j*.7854)),Z=z+(j===8?0:.33*sin(j*.7854))
        if(!pass(X,Z)||blockedSurface(X,Z)||crossingRoad(X,Z)||Math.abs(surface(X,Z)-y)>.09) safe=false
      }
      if(!safe) continue
      birds.push({d,x,y,z,phase:random()*6.283,size:.88+random()*.24})
      placed++
    }
  }
  return birds
}

// Metres, +Z forward. Each of the four articulated parts is one mesh shared
// by the entire flock. The primaries overlap and fan out beyond the wrist.
function sculpt(kind,side=0) {
  const parts=[]
  function part(col,x,y,z,w,h,l,pitch=0,yaw=0,cone=false) {
    const g=cone?new T.ConeGeometry(1,2,9).rotateX(Math.PI/2):new T.SphereGeometry(1,10,7)
    g.scale(w,h,l).rotateX(pitch).rotateY(yaw).translate(x,y,z)
    const tint=new T.Color(col),colors=[]
    for(let i=0;i<g.attributes.position.count;i++) colors.push(tint.r,tint.g,tint.b)
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    parts.push(g)
  }
  if(kind==='body') {
    part(0x919aa5,0,.105,-.013,.072,.067,.133,-.18)
    part(0x687381,0,.123,.057,.062,.073,.072)
    part(0x59516a,0,.157,.062,.054,.05,.052)
    for(let i=-3;i<=3;i++) part(0x414753,i*.013,.093,-.147,.014,.009,.077,-.14,-i*.051)
    for(const s of [-1,1]) {
      part(0x9c4944,s*.027,.034,.004,.006,.034,.006,.27)
      for(const j of [-1,0,1]) part(0xd07362,s*.027+j*.008,.006,.016,.003,.003,.023,0,j*.48)
      part(0xad5750,s*.027,.005,-.014,.004,.004,.013)
    }
  } else if(kind==='head') {
    part(0x305d5b,0,.024,.005,.046,.058,.043,-.32)
    part(0x455366,0,.067,.024,.043,.045,.051)
    part(0x292739,0,.059,.089,.014,.011,.031,.18,0,true)
    part(0xd8d4c9,0,.069,.072,.014,.009,.015,.22)
    for(const s of [-1,1]) {
      part(0xd69138,s*.040,.073,.037,.005,.009,.009)
      part(0x13121d,s*.044,.073,.037,.003,.005,.005)
      part(0xffffff,s*.046,.075,.039,.0014,.0016,.0016)
    }
  } else {
    for(let i=0;i<9;i++) {
      const long=i/8
      part(i%2?0x3a414b:0x464d59,side*(.121+.074*long),-.009,-.112+.014*i,
        .018,.007,.074+.041*long,0,side*(-.78-long*.71))
    }
    part(0x9ea9b5,side*.085,0,-.035,.113,.025,.069,0,side*.19)
    for(const i of [0,1]) part(0x343b47,side*(.096+i*.036),.021,-.038,.011,.006,.056,0,-side*.36)
  }
  return mergeGeometries(parts)
}

const ease=t=>t*t*(3-2*t)
export function birdLife(scene) {
  const birds=flockSpots()
  const material=new T.MeshLambertMaterial({vertexColors:true})
  const meshes=['body','head','left','right'].map((kind,i)=>{
    const m=new T.InstancedMesh(sculpt(kind,i===2?-1:1),material,birds.length)
    m.name='Minsk pigeons • '+kind
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.castShadow=m.receiveShadow=true
    m.frustumCulled=false
    scene.add(m)
    return m
  })
  const base=new T.Object3D(),local=new T.Object3D(),matrix=new T.Matrix4(),color=new T.Color()
  base.rotation.order='YXZ'
  local.rotation.order='YZX'
  return (t,camera,mode)=>{
    let n=0
    for(const p of birds) {
      const dx=p.x-camera.x,dz=p.z-camera.z,distance=hypot(dx,dz)
      if(mode===2||distance>57) {p.flight=null;p.hold=0;continue}
      const f=p.phase,near=distance<2.25+.42*sin(f) && Math.abs(camera.y-p.y)<3
      if(near && p.flight==null) {
        p.flight=t
        p.escape=atan2(dx,dz)+.54*sin(4*f)
      }
      let age=p.flight==null?0:Math.max(0,t-p.flight)
      if(age>2.25 && near) p.hold=age
      const duration=4.5+Math.max(0,(p.hold||0)-2.25)
      if(age>=duration) {p.flight=null;p.hold=0;age=0}
      const elapsed=Math.min(age,duration-age),air=ease(clamp(elapsed/.37,0,1))
      const lift=ease(clamp(elapsed/1.32,0,1))
      const beat=sin(t*(32+3*sin(f))+f)
      const walk=t*(.72+.1*cos(f))+f, stride=sin(walk)
      const a=p.escape||0, turn=age*1.5
      const reach=3.4*Math.sin(Math.PI*clamp(elapsed/3,0,1))
      const x=p.x+.14*stride*(1-air)+reach*sin(a)+lift*1.1*(cos(turn)-1)*cos(a)
      const z=p.z+.105*sin(2*walk)*(1-air)+reach*cos(a)+lift*1.1*sin(turn)*sin(a)
      const y=surface(x,z),floor=y===ground(x,z)?roadHeight(x,z):y
      const yaw=atan2(.14*cos(walk),.21*cos(2*walk))
      const flightYaw=a+Math.PI*ease(clamp((age-1.42)/1.65,0,1))
      const blend=atan2(sin(flightYaw-yaw),cos(flightYaw-yaw))
      const peck=Math.max(0,cos(t*3.9+f))**4*(1-air)
      base.position.set(x,floor+(2.93+.36*sin(f)+beat*.036)*lift+.004*Math.abs(sin(8*t+f)),z)
      base.rotation.set(.51*peck-.16*air,yaw+air*blend,.13*air*sin(turn))
      base.scale.setScalar(p.size)
      base.updateMatrix()
      color.setScalar(.72+.38*(.5+.5*sin(f*7)))
      function draw(i) {
        const m=meshes[i]
        local.updateMatrix()
        m.setMatrixAt(n,matrix.multiplyMatrices(base.matrix,local.matrix))
        m.setColorAt(n,color)
      }
      local.position.set(0,0,0)
      local.rotation.set(0,0,0)
      draw(0)
      local.position.set(0,.151-.021*peck,.068+.008*sin(8*t+f))
      local.rotation.set(peck*1.24,.25*sin(2*t+f)*(1-air),0)
      draw(1)
      for(const s of [-1,1]) {
        local.position.set(s*.049,.139,.021)
        local.rotation.set(0,s*1.28*(1-air),s*(-.24*(1-air)+air*(.23+.97*beat)))
        local.scale.set(.61+.39*air,1,.72+.28*air)
        draw(s===-1?2:3)
      }
      local.scale.setScalar(1)
      n++
    }
    for(const m of meshes) {
      m.visible=n>0
      m.count=n
      if(n) m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
    }
  }
}
