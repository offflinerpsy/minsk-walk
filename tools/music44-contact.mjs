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
const supports=och.filter(m=>[0x917867,0x947665].includes(m.material.color.getHex()))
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
rails.forEach((m,i)=>inspect(m,supports,ochre.w,'#3/'+(i<8?'верх':'низ')+'/'+(i%8+1)))
const corner=setup(25327528,[62.8,266.5,60.5,265.2])
const oak=corner.g.children.find(m=>m.material.color.getHex()===0x553d33&&m.position.y<3&&m.scale.y>1.9)
const sill=corner.g.children.find(m=>m.material.color.getHex()===0xa39886)
inspect(oak,[sill],corner.w,'#1/полотно-порог')
// Shoebox sidewalls must extend down into paving at all sample points.
const seated=[]
for (const [meshes,w,base] of [[supports,ochre.w,ochre.base],[[sill],corner.w,corner.base]]) {
  for(const m of meshes){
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
  const t=och.find(m=>m.scale.x===1.82&&Math.abs(m.position.x-a)<.01&&m.position.z>1.1)
  const caps=och.filter(m=>m.material.color.getHex()===0x484844&&Math.abs(m.position.x-a)<1.0)
  const toe=front(t).map(q=>new T.Vector3(q.x,hit(q.x,q.z,q.y+3,[terrainMesh]),q.z))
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
export const measured={units:'metres; gaps in mm, signed positive means air',railPosts:rails.length,contacts:rows,footprintSamples:rows.length*5,seatedMaxMm:Math.max(...seated),seatedMinMm:Math.min(...seated),screenBounds:bounds}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(measured,null,2))
