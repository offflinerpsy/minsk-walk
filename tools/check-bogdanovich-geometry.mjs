// Local metrology for the R2 reconstruction, not a survey of the physical building.
import * as T from 'three'
import { pathToFileURL } from 'node:url'
import { city, ground, R, samples, surface } from '../src/geo.js'
import { museumID, makeElevation, elevation } from '../src/oldfront.js'
import { museumLegend, museumRail } from '../src/bogdanovichDetails.js'
import { visitFor } from '../src/visitData.js'

const dims=(vertices)=>new T.Box3().setFromPoints(vertices)
const vertices=(mesh)=>Array.from({length:mesh.geometry.attributes.position.count},
  (_,i)=>new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld))
const extent=(parts)=>dims(parts.flatMap(vertices))

// PlaneGeometry's grid uses two triangles per cell, not bilinear interpolation.
function meshHeight(x,z) {
  const ds=2*R/(samples-1), px=(x+R)/ds, pz=(z+R)/ds, a=px%1,b=pz%1
  const dx=Math.floor(px)*ds-R,dz=Math.floor(pz)*ds-R
  const ne=ground(dx+ds,dz),sw=ground(dx,dz+ds)
  return a+b<=1
    ? ground(dx,dz)*(1-a-b)+ne*a+sw*b
    : ground(dx+ds,dz+ds)*(a+b-1)+sw*(1-a)+ne*(1-b)
}
const round=(v)=>+v.toFixed(5)
export function measureMuseum() {
  const building=city.buildings.find((b)=>b[0]===museumID), loop=building[1][0]
  const [x,z,X,Z,width,v,u]=Array.from({length:loop.length/2-1},(_,i)=>{
    const [x,z,X,Z]=loop.slice(i*2,i*2+4),width=Math.hypot(X-x,Z-z)
    return [x,z,X,Z,width,(Z-z)/width,(X-x)/width]
  }).find((a)=>elevation(museumID,a[4],a[6],a[5])==='museum')
  const origin=new T.Vector3((x+X)/2,ground(building.cx,building.cz)+.46,(z+Z)/2)
  const rotation=Math.atan2(v,-u), m=makeElevation('museum',width)
  const modelScale=m.scale.x
  m.updateMatrixWorld(true)
  const lower=m.children.filter((mesh)=>/^museum-lower-tread-\d$/.test(mesh.name))
  const world=(p)=>p.clone().applyAxisAngle(new T.Vector3(0,1,0),rotation).add(origin)
  const steps=lower.map((mesh)=>{
    const {min,max}=extent([mesh]), clearance=[], buried=[]
    for(let i=0;i<=90;i++) for(let j=0;j<=22;j++){
      const p=world(new T.Vector3(T.MathUtils.lerp(min.x,max.x,i/90),max.y,T.MathUtils.lerp(min.z,max.z,j/22)))
      const g=meshHeight(p.x,p.z)-origin.y
      clearance.push(max.y-g);buried.push(g-min.y)
    }
    return {tread:mesh.name.slice(-1)*1,top:round(max.y),grid:clearance.length,
      clearance:[round(Math.min(...clearance)),round(Math.max(...clearance))],
      closestBurial:round(Math.min(...buried))}
  })
  const scrolls=m.children.filter((mesh)=>mesh.name==='museum-railing-scroll')
  const posts=m.children.filter((mesh)=>Math.abs(mesh.position.z-museumRail.z)<.00001 && Math.abs(mesh.position.y-(museumRail.y+museumRail.height/2))<.00001 && Math.abs(mesh.scale.y-museumRail.height)<.00001)
  const attachment=scrolls.map((mesh)=>{
    const pos=vertices(mesh); const post=posts.find((p)=>Math.abs(p.position.x-mesh.userData.anchor[0])<.00001)
    const box=extent([post])
    return {post:round(post.position.x*modelScale),inPost:pos.filter((p)=>box.containsPoint(p)).length,
      depthDeviation:round(Math.abs(mesh.userData.anchor[2]-post.position.z))}
  })
  const signs=m.children.filter((mesh)=>mesh.userData.museumGlyph!==undefined)
  const lantern=(sign)=>m.children.filter((mesh)=>mesh.userData.museumLantern===sign)
  const fields={left:lantern(-1),lettering:signs,right:lantern(1),foot:[lower.at(-1)]}
  const modes=[[390,362.90625],[918,875],[1280,800]]
  const [s,t]=visitFor('bogdanovich').views.slice(4).map((view)=>view.pose)
  const project=(meshes,pose,aspect)=>{
    const [cx,cz,h,tx,tz,aim]=pose
    const fov=Math.min(97,Math.max(55,2*Math.atan(.735/aspect)*180/Math.PI))
    const k=new T.PerspectiveCamera(fov,aspect,.18,1370)
    k.position.set(cx,surface(cx,cz)+h,cz);k.lookAt(tx,surface(tx,tz)+aim,tz);k.updateMatrixWorld(true)
    return dims(meshes.flatMap(vertices).map((p)=>world(p).project(k)))
  }
  const screens=modes.map(([w,h])=>{
    const bounds=Object.fromEntries(Object.entries(fields).map(([key,meshes])=>[key,project(meshes,key==='foot'?s:t,w/h)]))
    return {frame:[w,h],signLetterSize:round((bounds.lettering.max.y-bounds.lettering.min.y)*h/2),
      leftGap:round((bounds.lettering.min.x-bounds.left.max.x)*w/2),
      rightGap:round((bounds.right.min.x-bounds.lettering.max.x)*w/2),
      stepJoinBottom:round((1-bounds.foot.min.y)*h/2)}
  })
  return {legend:museumLegend,characterSlots:new Set(signs.map((m)=>m.userData.museumGlyph)).size,
    steps,attachment,railDepth:museumRail.z,screens}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(measureMuseum(),null,2))
