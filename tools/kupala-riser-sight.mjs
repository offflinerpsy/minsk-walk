// True riser material (group 1), tested through its visible above-ground face.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import * as T from 'three'
import { crossingBase, ground, surface } from '../src/geo.js'
import { installKupala } from '../src/additions/kupala-crossing.js'
const sc=new T.Scene(),tick=installKupala(sc,crossingBase,true);
tick(6,{x:626,z:258.270});sc.updateMatrixWorld(true)
const mesh=sc.getObjectByName('single-park-step'),geom=mesh.geometry
const coords=geom.attributes.position
const corner=i=>new T.Vector3().fromBufferAttribute(coords,i)
const samples=[]
for(let i=0;i<19;i++)for(let j=0;j<7;j++){
 const p=corner(0).lerp(corner(1),.02+i*.96/18),base=crossingBase(p.x,p.z)
 p.y=base+(p.y-base)*(.08+j*.84/6);
 samples.push(p)
}
const doc=JSON.parse(readFileSync('data/visit-kupala-crossing.json','utf8')), now=doc.views[3].pose,old=[633.0195,266.55237,1.77,629.104,261.856,.16];
const desired=[626,258.270,1.77,629.491,262.155,.47]
const point=([x,z,h])=>new T.Vector3(x,ground(x,z)+h,z)
const ms=[];sc.traverseVisible(o=>{if(o.isMesh)ms.push(o)})
const run=(ref)=>{
 const eye=point(ref),visible=[];
 for(const q of samples){
  const ray=new T.Raycaster(eye,q.clone().sub(eye).normalize(),.15,q.distanceTo(eye)+.023)
  const r=ray.intersectObjects(ms,false)[0]
  visible.push(!!r&&r.object===mesh&&r.face.materialIndex===1&&r.point.distanceTo(q)<.002)
 }
 return {pose:ref,count:visible.length,riserFirstHits:visible.filter(Boolean).length}
}
const tangentTarget=corner(0).lerp(corner(1),.82);const base=crossingBase(tangentTarget.x,tangentTarget.z);tangentTarget.y=base+(tangentTarget.y-base)*.56
const anchor=[tangentTarget.x,tangentTarget.z,tangentTarget.y-ground(tangentTarget.x,tangentTarget.z)].map(z=>+z.toFixed(7))
const source=[run(old),run(desired)]
assert.equal(source[0].riserFirstHits,0)
assert.equal(source[1].riserFirstHits,133)
if(process.argv.includes('--find')){console.log(JSON.stringify({anchor,source},null,2));process.exit(0)}
assert.deepEqual(now,desired)
assert.deepEqual(doc.views[3].spot.at,anchor)
const arrow=new T.Raycaster(point(now),point(anchor).sub(point(now)).normalize())
const marker=arrow.intersectObjects(ms,false)[0]
assert.equal(marker.object,mesh);assert.equal(marker.face.materialIndex,1)
const lens=new T.PerspectiveCamera(55,1.6,.18,1370)
const toFrame=([x,z,h])=>new T.Vector3(x,surface(x,z)+h,z)
lens.position.copy(toFrame(now));lens.lookAt(toFrame(now.slice(3)));lens.updateMatrixWorld()
const screenTargets=[0,6,63,69,126,132].map(i=>({
 world:samples[i].toArray(),
 postcardNdc:samples[i].clone().project(lens).toArray()
}))
for(const row of screenTargets)assert.ok(Math.abs(row.postcardNdc[0])<.9&&Math.abs(row.postcardNdc[1])<.9)
writeFileSync('docs/evidence/kupala-crossing/riser-visibility-r3.json',JSON.stringify({
 matrix:'19×7 samples; XZ at the real vertical face; sample heights from local terrain to nosing; exact Three.js group 1 first contact.',
 old:source[0],parkApproach:source[1],spot:anchor,spotFirstMaterialIndex:marker.face.materialIndex,screenTargets
},null,2)+'\n');
console.log('sidewalk',source[0].riserFirstHits,'park',source[1].riserFirstHits,'of 133; pin contacts the riser, not the horizontal tread.')
