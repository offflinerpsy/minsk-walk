import assert from 'node:assert/strict'
import { Scene, Vector3, Triangle } from 'three'
import { ground } from '../src/geo.js'
import { installVianok } from '../src/additions/vianok-fountain.js'
const scene=new Scene(),f=installVianok(scene,ground,[null,null])
const vec=(g,i)=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i))
function faces(re){const a=[];for(const o of f.group.children)for(const s of o.userData.components??[])if(re.test(s.id)){const g=o.geometry;for(let i=s.from;i<s.to;i++)a.push(new Triangle(vec(g,3*i),vec(g,3*i+1),vec(g,3*i+2)))}return a}
const q=new Vector3(), hands=[]
for(const [k,h] of [['raised','left-hand'],['raised','right-hand'],['lower','extended-hand'],['lower','inner-hand']]){
 const w=faces(new RegExp('^'+k+'-wreath$')), fingers=faces(new RegExp('^'+k+'-'+h+'-'));
 let best={dist:Infinity}
 for(const a of fingers)for(const b of w)for(const p of [a.a,a.b,a.c]){
  const dist=b.closestPointToPoint(p,q).distanceTo(p)
  if(dist<best.dist)best={dist,hand:p.toArray(),ribbon:q.toArray()}
 }
 assert.ok(w.length>0&&fingers.length>0&&best.dist<.003,[k,h,best.dist])
 hands.push({figure:k,which:h,wreathFaces:w.length,handFaces:fingers.length,nearestVertexToSurfaceMetres:best.dist,pointXYZ:best.hand,surfaceXYZ:best.ribbon})
}

console.log(JSON.stringify({method:'Minimum real palm/finger-vertex distance to matching wreath triangles, in the local mesh coordinate frame; artistic contact, not a field measurement.',hands},null,2))
