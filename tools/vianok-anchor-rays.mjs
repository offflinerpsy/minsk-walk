import { Scene, Vector3, Raycaster, Triangle } from 'three'
import { ground } from '../src/geo.js'
import { center, radius, cameraViews } from '../src/additions/vianok-layout.js'
import { installVianok } from '../src/additions/vianok-fountain.js'
import { locations, stillLens } from '../src/visitSpots.js'
import assert from 'node:assert/strict'
const scene=new Scene()
installVianok(scene,ground,[null,null])
scene.updateMatrixWorld(true)
const m=scene.getObjectByName('vianok-fountain')
const meshes=m.children.filter(o=>['coping','bronze-poses','patina-details','figure-supports','basin-base','basin-floor'].includes(o.name))
const component=h=>h.object.userData.components.find(x=>h.faceIndex>=x.from&&h.faceIndex<x.to)?.id
const world=([x,z,h])=>new Vector3(x,ground(x,z)+h,z), vec=(g,i)=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i))
function matches(label,tag) {
 if(label==='Борт')return tag==='coping'
 if(label.toLowerCase().includes('венок'))return tag==='raised-wreath'
 return /^lower-(head|body|crown|profile|ear)$/.test(tag)
}
const rays=[]
for(const [i,spots] of Object.entries(locations['vianok-fountain'])){
 const c=stillLens(cameraViews[i-1][1])
 const cast=v=>new Raycaster(c.position,v.clone().sub(c.position).normalize(),0,100).intersectObjects(meshes,false)[0]
 for(const p of spots){
  if(process.argv.includes('--suggest')){
   const choices=[]
   const idealX=p.label==='Борт'?.225:0
   for(const o of meshes){
    const g=o.geometry
    for(const t of o.userData.components.filter(x=>matches(p.label,x.id))){
     for(let i=t.from;i<t.to;i+=p.label==='Борт'?2:4){
      const a=vec(g,i*3).applyMatrix4(o.matrixWorld),b=vec(g,i*3+1).applyMatrix4(o.matrixWorld),d=vec(g,i*3+2).applyMatrix4(o.matrixWorld),tri=new Triangle(a,b,d)
      const at=tri.getMidpoint(new Vector3())
      if(tri.getNormal(new Vector3()).dot(c.position.clone().sub(at))<=0)continue
      const uv=at.clone().project(c)
      if(Math.abs(uv.x)>.66||uv.y<-.51||uv.y>.54)continue
      const hit=cast(at)
      if(!hit||!matches(p.label,component(hit))||at.distanceTo(hit.point)>.006)continue
      if(p.label==='Борт'&&(Math.hypot(at.x-center[0],at.z-center[1])<radius-.22||at.z<center[1]+3))continue
      const s=Math.abs(uv.x-idealX)+.55*Math.abs(uv.y-(p.label==='Борт'?-.13:.13))
      choices.push({at:[at.x,at.z,at.y-ground(at.x,at.z)].map(x=>+x.toFixed(8)),uv:uv.toArray().map(x=>+x.toFixed(4)),score:+s.toFixed(4),component:t.id})
     }
    }
   }
   choices.sort((x,y)=>x.score-y.score)
   console.log(JSON.stringify({view:+i,label:p.label,candidates:choices.filter((_,i)=>i%9===0).slice(0,7)}))
   continue
  }
  const at=world(p.at),hit=cast(at),tag=hit&&component(hit)
  assert.ok(hit && matches(p.label,tag),`${i} ${p.label}: ${tag}`)
  const d=at.distanceTo(hit.point);assert.ok(d<.000001,`${i} ${p.label} misses surface by ${d}m`)
  const target=p.label==='Борт'?'coping':p.label.toLowerCase().includes('венок')?'wreath':'lower-figure'
  rays.push({from:+i,to:p.to,label:p.label,target,component:tag,spotX_Z_Height:p.at,originXYZ:c.position.toArray(),firstMesh:hit.object.name,face:hit.faceIndex,hitXYZ:hit.point.toArray(),targetToHitMetres:d})
 }
}
if(!process.argv.includes('--suggest')){
 assert.equal(rays.length,5)
 console.log(JSON.stringify({opaque:'First visible hit from each fixed camera on actual opaque geometry; components verified by merged face indices. Water states separately tested in browser.',receipts:rays},null,2))
}
