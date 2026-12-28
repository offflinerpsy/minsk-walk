// Inspect the final model meshes, not the layout's design constants. The reference
// ground comes from a ray/triangle mesh identical to the landscape triangulation.
import * as T from 'three'
import { city, ground, R, samples } from '../src/geo.js'
import { musicLaneElevation } from '../src/musicLane.js'
import visit from '../data/visit-music.json' with {type:'json'}
import {pathToFileURL} from 'node:url'
const terrain=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2)
const attr=terrain.attributes.position
for(let i=0;i<attr.count;i++)attr.setY(i,ground(attr.getX(i),attr.getZ(i)))
const local=[]
const tri=terrain.index
for(let i=0;i<tri.count;i+=3){
  const f=[tri.getX(i),tri.getX(i+1),tri.getX(i+2)],xs=f.map(k=>attr.getX(k)),zs=f.map(k=>attr.getZ(k))
  if(Math.max(...xs)>45&&Math.min(...xs)<181&&Math.max(...zs)>182&&Math.min(...zs)<273)local.push(...f)
}
terrain.setIndex(local)
const terrainMesh=new T.Mesh(terrain,new T.MeshBasicMaterial({side:T.DoubleSide}))
terrainMesh.updateMatrixWorld()
const down=new T.Vector3(0,-1,0),ray=new T.Raycaster()
function hit(x,z,originY,objects) {
  ray.set(new T.Vector3(x,originY,z),down)
  return ray.intersectObjects(objects,false)[0]?.point.y
}
function setup(id,edge) {
  const b=city.buildings.find(b=>b[0]===id),base=ground(b.cx,b.cz)
  const [x,z,X,Z]=edge,W=Math.hypot(X-x,Z-z),u=(X-x)/W,v=(Z-z)/W
  const g=musicLaneElevation(id,...edge,base)
  g.position.set((x+X)/2,base,(z+Z)/2);g.rotation.y=Math.atan2(v,-u);g.updateMatrixWorld(true)
  return {g, base, w:(a,y,d)=>g.localToWorld(new T.Vector3(a,y,d))}
}
const rows=[]
const ochre=setup(25327509,[153.8,225.4,132.7,243.1]),och=ochre.g.children
const rails=och.filter(m=>[.029,.045].includes(m.scale.x) && [.034,.05].includes(m.scale.z)).sort((a,b)=>a.position.x-b.position.x)
const supports=och.filter(m=>[0xca9479,0x947665,0x83776b].includes(m.material.color.getHex()))
const rnd=n=>+n.toFixed(7)
function inspect(m,sup,w,name) {
  const p=m.position,s=m.scale,out=[]
  // Centre and all four lower corners, not just the midpoint.
  for(const [ax,dz] of [[0,0],[-1,-1],[-1,1],[1,-1],[1,1]]){
    const V=w(p.x+ax*s.x*.49999,p.y-s.y/2,p.z+dz*s.z*.49999)
    const top=hit(V.x,V.z,V.y+.1,sup)
    if(top===undefined)throw Error('No support at '+name+': '+[ax,dz])
    const terrainY=hit(V.x,V.z,V.y+.5,[terrainMesh])
    out.push({x:rnd(V.x),z:rnd(V.z),baseY:rnd(V.y),supportTopY:rnd(top),signedGapMm:rnd(1000*(V.y-top)),terrainY:rnd(terrainY)})
  }
  rows.push({name,samples:out})
}
rails.forEach((m,i)=>inspect(m,supports,ochre.w,'#3/'+(i<8?'верх':'низ')+'/'+(i<8?i+1:i-7)))
const corner=setup(25327528,[62.8,266.5,60.5,265.2])
const oak=corner.g.children.find(m=>m.material.color.getHex()===0x553d33&&m.position.y<3&&m.scale.y>1.9)
const sill=corner.g.children.find(m=>m.material.color.getHex()===0xa39886)
inspect(oak,[sill],corner.w,'#1/полотно-порог')
// Shoebox sidewalls must extend down into paving at all sample points.
const seated=[]
for (const [meshes,w,base] of [[supports,ochre.w,ochre.base],[[sill],corner.w,corner.base]]) {
  for(const m of meshes){
    if(m.material.color.getHex()===0x83776b)continue // finish cap sits on masonry, not terrain
    const p=m.geometry.attributes.position, pts=[]
    for(let i=0;i<p.count;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);pts.push(v)
    }
    const lower=pts.filter(a=>pts.some(b=>Math.abs(a.x-b.x)<1e-5&&Math.abs(a.z-b.z)<1e-5&&b.y>a.y+.01))
    for(const p of lower)seated.push(rnd(1000*(p.y-hit(p.x,p.z,p.y+3,[terrainMesh]))))
  }
}
const muse=setup(25327511,[174.1,200.5,163,214])
const v=(m,x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(m.matrixWorld)
const front=(m)=>[v(m,-.5,-.5,.5),v(m,.5,-.5,.5)]
const focus={}
const W=Math.hypot(21.1,17.7)
for(const [n,a] of [[3,-4*W/9],[8,2*W/9]]) {
  // The upper apron tapers into the road; the lower treads run along
  // (not away from) the facade. Measure the actual approach edge for each.
  const t=och.find(m=>m.name=== (n===3?'upper-paved-apron':'lower-tread-4'))
  const caps=och.filter(m=>m.material.color.getHex()===0x484844&&Math.abs(m.position.x-a)<1.0)
  const endpts=n===3?[-.60,.60].map(dx=>ochre.w(a+dx,0,1.54)):[v(t,.5,0,-.5),v(t,.5,0,.5)]
  const toe=endpts.map(q=>new T.Vector3(q.x,hit(q.x,q.z,q.y+3,[terrainMesh]),q.z))
  focus[n]={toe, canopy:caps.flatMap(m=>[v(m,-.5,.5,.5),v(m,.5,.5,.5)])}
}
focus[1]={threshold:front(oak),balcony:[corner.w(-1.08,4.38,.85),corner.w(1.08,4.38,.85)]}
const portal=muse.g.children, bed=portal.find(m=>m.material.color.getHex()===0x837c73)
focus[5]={threshold:[v(bed,-.5,.5,.5),v(bed,.5,.5,.5)],lanterns:portal.filter(m=>m.material.color.getHex()===0xf9c772).flatMap(m=>[v(m,-.5,.5,.5),v(m,.5,.5,.5)]),arch:[muse.w(0,7.31,.4),muse.w(-1.18,6.13,.4),muse.w(1.18,6.13,.4)]}
const bounds=[]
for(const [idx,groups] of Object.entries(focus)){
  const {pose,minFov}=visit.views[Number(idx)-1], [x,z,h,X,Z,H]=pose
  for(const [width,height,mode] of [[390,363,'gl'],[918,875,'gl'],[1280,800,'poster']]){
    const fov=Math.max(minFov,mode==='poster'?55:Math.min(97,Math.max(55,2*Math.atan(.735*height/width)*180/Math.PI)))
    const cam=new T.PerspectiveCamera(fov,width/height,.1,1e4)
    cam.position.set(x,ground(x,z)+h,z);cam.lookAt(X,ground(X,Z)+H,Z);cam.updateMatrixWorld()
    for(const [feature,pts] of Object.entries(groups)){
      const loc=pts.map(p=>p.clone().project(cam)), xs=loc.map(p=>(p.x+1)*width/2), ys=loc.map(p=>(1-p.y)*height/2)
      bounds.push({angle:+idx,feature,width,height,mode, x:[rnd(Math.min(...xs)),rnd(Math.max(...xs))],y:[rnd(Math.min(...ys)),rnd(Math.max(...ys))]})
    }
  }
}
// Deliberately independent of the construction profile: derive each closed
// leaf/block from its own box dimensions. Probe its entire width (edges
// included). Counted samples cover the original 0.344–0.460 m void.
const joints=[]
const approach=och.filter(m=>m.name==='upper-paved-apron'||m.name.startsWith('lower-'))
for (const [i,a] of [[0,-4*W/9],[1,2*W/9]]){
  const block=och.find(m=>m.material.color.getHex()===0x383637&&m.scale.x===1.13&&Math.abs(m.position.x-a)<.01)
  const leaf=och.find(m=>Math.abs(m.scale.x-1.0)<1e-6&&Math.abs(m.scale.y-2.29)<1e-6&&Math.abs(m.position.x-a)<.01)
  const front=block.position.z+block.scale.z/2, bottom=leaf.position.y-leaf.scale.y/2+ochre.base
  const seam=[],cut=[],flat=[], landings=[],toes=[],toeEmbed=[]
  const sample=(A,D,arr)=>{
    const P=ochre.w(A,0,D),top=hit(P.x,P.z,bottom+.4,arr)
    return top
  }
  for(let k=0;k<=80;k++){
    const A=a+(k/80-.5)*block.scale.x
    for(let j=0;j<=32;j++){
      const d=front+(0.50-front)*j/32
      const y=sample(A,d,approach)
      if(y===undefined)throw Error('Open transverse seam at '+A+', '+d)
      seam.push((bottom-y)*1000)
    }
    for(const d of [.344,.4,.47]){
      const y=sample(A,d,approach)
      if(y===undefined)throw Error('Missing surface at control plane '+d)
      cut.push({k,widthOffset:rnd(A-a),d,topY:rnd(y),leafBottomY:rnd(bottom),gapMm:rnd((bottom-y)*1000)})
    }
    if(!i){
      let old
      for(let j=0;j<=96;j++){
        const d=.50+j*.0125
        const road=sample(A,d,[terrainMesh]),apron=sample(A,d,approach)
        const top=Math.max(road,apron??-Infinity)
        if(old!==undefined)flat.push(1000*Math.abs(old-top))
        old=top
      }
    }
  }
  if(i){
    // Cross all four lateral nosings along the facade at 65 positions across
    // the usable depth. The solid top of one tread continues to each riser.
    const endBody=och.find(m=>m.material.color.getHex()===0xca9479 && Math.abs(m.position.x-(a+1.06+3.5*.43))<.002)
    const bodyBottom=endBody.position.y-endBody.scale.y/2+ochre.base
    for(let k=0;k<=64;k++){
      const D=.165+k/64*1.47
      const end=1.06+4*.43
      const toe=sample(a+end-.002,D,approach)
      const road=sample(a+end+.002,D,[terrainMesh])
      if(!Number.isFinite(toe)||!Number.isFinite(road))throw Error('No toe/pavement meeting')
      toes.push((toe-road)*1000)
      toeEmbed.push((road-bodyBottom)*1000)
      for(const offset of [1.06,1.49,1.92,2.35]){
        const h1=sample(a+offset-.002,D,approach),h2=sample(a+offset+.002,D,approach)
        if(!Number.isFinite(h1)||!Number.isFinite(h2))throw Error('Open lateral nosing')
        landings.push((h1-h2)*1000)
      }
    }
  }
  joints.push({location:i?'lower':'upper',blockWidthM:block.scale.x,leafBottom:rnd(bottom),rearOfScan:rnd(front),frontOfScan:.5,widthRows:81,depthColumns:33,probes:seam.length,gapMm:[rnd(Math.min(...seam)),rnd(Math.max(...seam))],controlPlanes:cut,...(!i?{maxUpperApproachChangePer12_5mm:rnd(Math.max(...flat))}:{lateralNosingProbes:landings.length,riserMm:[rnd(Math.min(...landings)),rnd(Math.max(...landings))],toeToPavingMm:[rnd(Math.min(...toes)),rnd(Math.max(...toes))],toeDepthSamples:toes.length,toeSolidBelowPavingMm:[rnd(Math.min(...toeEmbed)),rnd(Math.max(...toeEmbed))]})})
}
export const measured={units:'metres; gaps in mm, signed positive means air',railPosts:rails.length,joints,contacts:rows,footprintSamples:rows.length*5,seatedMaxMm:Math.max(...seated),seatedMinMm:Math.min(...seated),screenBounds:bounds}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(measured,null,2))
