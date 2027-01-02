import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {bikeFeatures} from '../tools/network/bike11.js'
import {bikeGuard21} from '../tools/network/verges21.js'
import marked from '../data/crossing-stripes.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}

const scene=new T.Scene()
const edges=createStreetEdges(scene,{marked,edges11},readFileSync(new URL('../data/outdoor.bin',import.meta.url)))
const guard=bikeGuard21(bikeFeatures(marked))
const mesh=()=>scene.getObjectByName('Minsk verges')
const coord=({X,Z,u,v},d,t)=>[X+u*d-v*t,Z+v*d+u*t]
function sample(row,d,t){
 const [x,z]=coord(row,d,t)
 const hit=new T.Raycaster(new T.Vector3(x,ground(x,z)+.5,z),new T.Vector3(0,-1,0)).intersectObject(mesh())[0]
 return hit?.point.y-ground(x,z)
}

test('Gutter, top bevel, paving and soil have physical profiles on Radial Street',t=>{
 edges(6077.6,2159.65)
 const g=mesh().geometry,rows=g.userData.rows
 assert.ok(rows.length>=100&&rows.length<=192)
 assert.ok(g.index.count/3<=192*240)
 assert.equal(g.groups.length,0)
 const road=rows.find(r=>!r.lawn&&!r.freeA&&!r.freeB),lawn=rows.find(r=>r.lawn&&!r.freeA&&!r.freeB)
 assert.ok(road.d2<5&&lawn.d2<6)
 for(const [offset,min,max] of [[-.2,.013,.020],[-.06,.010,.013],[.07,.142,.147],[.33,.13,.133]]){
  const h=sample(road,.24,offset)
  assert.ok(h>=min&&h<=max,[offset,h])
 }
 assert.ok(sample(road,.004,.07)<.14)
 assert.ok(sample(lawn,.27,-.1)>.13)
 assert.ok(sample(lawn,.27,.035)>.08)
 assert.ok(sample(lawn,.27,.23)<.05)
 const p=g.attributes.position
 for(let k=0;k<g.index.count;k+=3){
  const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,g.index.getX(k+j)))
  const normal=b.sub(a).cross(c.sub(a))
  assert.ok(normal.length()>1e-7&&normal.y>-.00001)
 }
 t.diagnostic(JSON.stringify({rows:rows.length,lawn:rows.filter(r=>r.lawn).length,triangles:g.index.count/3}))
})

test('Free ends ease down into the supporting surface, shared ends stay closed',()=>{
 edges(6077.6,2159.65)
 const g=mesh().geometry,rows=g.userData.rows
 const p=g.attributes.position
 for(const lawn of [false,true])for(const side of [1,-1]){
  const r=rows.find(r=>r.lawn===lawn&&(side===1?r.freeA:r.freeB))
  const t=lawn?.093:-.23
  const h=[.006,.125,.25,.375,.5].map(f=>sample(r,r.pitch*(side===1?f:1-f),t))
  assert.ok(h[0]<(lawn?.001:.009),h)
  assert.ok(h.at(-1)>(lawn?.06:.013),h)
  assert.ok(h[2]>h[0]&&h[2]<h.at(-1),h)
 }
 const lookup=new Map(rows.map(r=>[r.id,r]))
 for(const row of rows){
  const {X,Z,u,v,pitch,start,end,lawn}=row
  for(let i=start;i<end;i++){
   const x=p.getX(i),z=p.getZ(i),s=(x-X)*u+(z-Z)*v,t=(z-Z)*u-(x-X)*v
   const y=p.getY(i)-ground(x,z)
   if(row.freeA&&s<.001||row.freeB&&s>pitch-.001){
    if(lawn&&t>0)assert.ok(y<=0)
    if(!lawn&&t<0)assert.ok(y<.009)
    if(lawn&&t<0||!lawn&&t>.18)assert.ok(y<.125)
    if(!lawn&&t>0&&t<.18)assert.ok(y<.137)
   }
  }
  if(row.freeB)continue
  const next=lookup.get(row.run+(row.k+1))
  assert.ok(next&&!next.freeA)
  function profile(r,d){
   const result=[]
   for(let i=r.start;i<r.end;i++){
    const dx=p.getX(i)-X,dz=p.getZ(i)-Z
    if(Math.abs(dx*u+dz*v-d)<.001)result.push([p.getX(i),p.getY(i),p.getZ(i)])
   }
   return result
  }
  assert.deepEqual(profile(row,pitch),profile(next,pitch))
 }
})

test('Three near cameras frame both edges and the roadside profile',()=>{
 edges(6077.6,2159.65)
 const poses=[
  [6077.6,2159.65,1.68,6079.91,2164.67,.48,null],
  [6079.47,2159.13,.62,6079.02,2160.90,.126,false],
  [6075.51,2161.77,.75,6077.64,2163.86,.19,true]
 ]
 const g=mesh().geometry
 for(const [x,z,h,a,b,H,lawn] of poses){
  const camera=new T.PerspectiveCamera(55,1.6,.18,1370)
  camera.position.set(x,ground(x,z)+h,z)
  camera.lookAt(a,ground(a,b)+H,b);camera.updateMatrixWorld()
  for(const kind of lawn===null?[true,false]:[lawn]){
   const visible=new T.Box3()
   for(const r of g.userData.rows){
    if(r.lawn!==kind||Math.hypot(x-r.X,z-r.Z)>6)continue
    for(let i=r.start;i<r.end;i++){
     const q=new T.Vector3().fromBufferAttribute(g.attributes.position,i).project(camera)
     if(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<1)visible.expandByPoint(q)
    }
   }
   const span=visible.getSize(new T.Vector3())
   assert.ok(span.y>.21&&span.x>.13,[x,kind,span.x,span.y].join())
  }
 }
})

test('Openings stay clear at Radial, the western cycle crossing and both Denissovskaya arms',()=>{
 for(const id of [132442661,1356596412,71291435,1436666485]){
  const way=[...marked.zebra,...marked.bikeCrossings,...marked.bikeDesignatedCrossings].find(w=>w.id===id)
  const [a,b]=way.points[0],[c,d]=way.points.at(-1),len=Math.hypot(c-a,d-b)
  const u=(c-a)/len,v=(d-b)/len
  edges((a+c)/2,(b+d)/2)
  const g=mesh().geometry,p=g.attributes.position
  for(const r of g.userData.rows){
   const [cx,cz]=coord(r,r.pitch/2,0)
   assert.ok(!guard(cx,cz))
   for(let i=r.start;i<r.end;i++){
    const x=p.getX(i)-a,z=p.getZ(i)-b
    if(x*u+z*v>=0&&x*u+z*v<=len)assert.ok(Math.abs(z*u-x*v)>(id===132442661?3.27:2.47),[id,x,z,z*u-x*v])
   }
   for(let k=0;k<=10;k++){
    const d=k*r.pitch/10
    for(const [t,h] of r.lawn?[[-.14,.125],[.02,0],[.25,0],[.36,0]]:
     [[-.38,.009],[-.015,.009],[.1,.137],[.22,.125],[.47,.125]]){
     const [x,z]=coord(r,d,t)
     assert.ok(Math.abs(edges.height(x,z)-h)<.0003,[x,z,t,h,edges.height(x,z)])
    }
   }
  }
 }
 const old=mesh()
 let freed=false
 old.geometry.addEventListener('dispose',()=>freed=true)
 edges(0,0)
 assert.ok(freed&&!mesh())
 edges.dispose()
 assert.equal(scene.children.length,0)
})
