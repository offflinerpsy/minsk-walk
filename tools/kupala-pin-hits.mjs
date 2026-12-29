import assert from 'node:assert/strict'
import * as T from 'three'
import { makeCircus } from '../src/additions/circus.js'
import { installKupala } from '../src/additions/kupala-crossing.js'
import { at, path, length } from '../src/additions/kupala-crossing-logic.js'
import { crossingBase, ground } from '../src/geo.js'
import visit from '../data/visit-kupala-crossing.json' with {type:'json'}
import { writeFileSync } from 'node:fs'
const scenery=new T.Scene(),circus=makeCircus();scenery.add(circus)
circus.position.y=ground(circus.position.x,circus.position.z)
const tick=installKupala(scenery,crossingBase,true);tick(6,{x:632,z:294})
scenery.updateMatrixWorld(true)
const meshes=[];scenery.traverse(o=>{if(o.isMesh&&o.visible)meshes.push(o)})
const p=([x,z,h])=>new T.Vector3(x,ground(x,z)+h,z)
const parse=({point})=>[point.x,point.z,point.y-ground(point.x,point.z)].map(n=>+n.toFixed(6))
const hit=(view,x,z,y)=>{
 const eye=p(visit.views[view-1].pose),target=new T.Vector3(x,y,z),ray=new T.Raycaster(eye,target.sub(eye).normalize())
 return ray.intersectObjects(meshes,false)[0]
}
const segment=(a,b,m)=>[a[0]*(1-m)+b[0]*m,a[1]*(1-m)+b[1]*m]
const domeType=o=>o.geometry.type==='LatheGeometry'&&o.material.color.getHex()===0x84919b
const spec=[
 [2,at(-.36,.32),.018,o=>o.name==='circus-kerb','circus-kerb'],
 [3,at(length+.31,.13),.006,o=>o.name==='park-flush-kerb','park-flush-kerb'],
 [4,segment(path[11],path[10],.37),.078,o=>/single-park-step|stone-nosing/.test(o.name),'single-park-step'],
 [5,[710.51,326.26],16,domeType,'dome lathe depth'],
];
const proof=[];
for(const [i,[x,z],height,check,ref] of spec){
  const declared=visit.views[i-1].spot?.at;
  let target=declared;
  if(!target||process.argv.includes('--find')){
    const found=[];
    for(const dx of [0,-.13,.13,-.28,.28])for(let j=0;j<64;j++){
      const h=i===5?13+j*.215:height-.12+j*.0042;
      const r=hit(i,x+dx,z,ground(x+dx,z)+h);
      if(r&&check(r.object))found.push({at:parse(r),first:r.object.name||ref})
    }
    assert.ok(found.length,[i,ref]);target=found[Math.floor(found.length*.55)].at;
  }
  const eye=p(visit.views[i-1].pose),aim=p(target),r=hit(i,aim.x,aim.z,aim.y);
  assert.ok(r&&check(r.object),JSON.stringify({i,target,first:r?.object.name||r?.object.geometry.type}))
  const delta=aim.distanceTo(r.point);
  assert.ok(delta<.012,JSON.stringify({i,target,delta,first:parse(r)}));
  proof.push({view:i,target,firstMesh:r.object.name||ref,actualPoint:parse(r),distanceFromEyeM:r.point.distanceTo(eye),anchorErrorM:delta});
}
if(process.argv.includes('--find'))console.log(JSON.stringify(proof,null,2));
else {writeFileSync('docs/evidence/kupala-crossing/pin-first-hit.json',JSON.stringify(proof,null,2)+'\n');console.log(proof.length,'verified first hits')}
