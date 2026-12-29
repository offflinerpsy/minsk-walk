import { Scene, Vector3, Raycaster } from 'three'
import { ground } from '../src/geo.js'
import { center, radius, bronze, cameraViews } from '../src/additions/vianok-layout.js'
import { installVianok } from '../src/additions/vianok-fountain.js'
import { locations, stillLens } from '../src/visitSpots.js'
import assert from 'node:assert/strict'
const scene=new Scene()
installVianok(scene,ground,[null,null])
scene.updateMatrixWorld(true)
const m=scene.getObjectByName('vianok-fountain'), level=ground(...center)
const meshes=m.children.filter(o=>['coping','bronze-poses','patina-details','figure-supports','basin-base','basin-floor'].includes(o.name))
const world=([x,z,h])=>new Vector3(x,ground(x,z)+h,z)
const ring=bronze(-1.12,-.35), low=bronze(1.12,-.3)
const nc=new Vector3(.34,.55,.76).normalize(),tc=new Vector3(0,1,0).cross(nc).normalize(),uc=nc.clone().cross(tc)
const ringC=new Vector3(center[0]+ring[0],level+3.04,center[1]+ring[1]),lowC=new Vector3(center[0]+low[0],level+1.85,center[1]+low[1])
const receipts=[]
for(const [i,spots] of Object.entries(locations['vianok-fountain'])){
 const c=stillLens(cameraViews[i-1][1])
 for(const p of spots){
  const at=world(p.at), dir=at.clone().sub(c.position).normalize()
  const hit=new Raycaster(c.position,dir,0,100).intersectObjects(meshes,false)[0]
  assert.ok(hit, p.label)
  const targetToHit=hit.point.distanceTo(at)
  assert.ok(targetToHit<1e-6,p.label)
  let target,check
  if(p.label==='Борт'){
   target='coping'
   check=Math.hypot(at.x-center[0],at.z-center[1])
   assert.equal(hit.object.name,'coping')
   assert.ok(check>radius-.47&&check<radius+.001)
  }else{
   assert.ok(['bronze-poses','patina-details'].includes(hit.object.name))
   if(p.label.includes('венок')||p.label==='Венок'){
    target='wreath';const v=at.clone().sub(ringC)
    check=Math.hypot(v.dot(tc)/.33,v.dot(uc)/.25)
    assert.ok(check>.7&&check<1.31&&Math.abs(v.dot(nc))<.095&&at.y>level+3.1)
   }else{
    target='lower-figure';check=at.distanceTo(lowC)
    assert.ok(check<.54&&at.y<level+2.245)
   }
  }
  receipts.push({from:+i,to:p.to,label:p.label,target,spotX_Z_Height:p.at,originXYZ:c.position.toArray(),firstMesh:hit.object.name,face:hit.faceIndex,hitXYZ:hit.point.toArray(),depthMetres:hit.distance,targetToHitMetres:targetToHit,geometryCheck:check})
 }
}
assert.equal(receipts.length,5)
console.log(JSON.stringify({opaque:'Real Three.js meshes rendered by the scene. Translucent water and jets are excluded, so both states need separate interaction checks.',receipts},null,2))
