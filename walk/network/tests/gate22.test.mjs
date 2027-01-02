import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {insideRing,footRoom} from '../tools/network/roam11.js'
import {gate22 as q,gateRise22,blocksGate22,createGate22} from '../tools/network/gate22.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'

const read=file=>readFileSync(new URL('../data/'+file,import.meta.url))
const load=k=>JSON.parse(read(k+'.json'))
const site=load('reach22').sites.find(r=>r.site==='r14620332')
const at=(d,s=0)=>[q.gate[0]+q.out[0]*d+q.out[1]*s,q.gate[1]+q.out[1]*d-q.out[0]*s]
const near=(a,b,t=.00001)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const scene=new T.Scene(),add=createGate22(scene)
add(...q.gate)
scene.updateMatrixWorld(true)
const [metal,stone]=scene.children[0].children

test('Exterior pavers touch the gate, remain outside the fee boundary and end on the mapped track',()=>{
 assert.deepEqual(site.proof.at(-1).slice(0,4),[533578602,'footway',5144603647,5176353587])
 near(q.depth,5.52033188)
 const g=stone.geometry,pos=g.attributes.position
 let touch=0
 for(let i=0;i<pos.count;i++){
  const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(stone.matrixWorld)
  assert.ok(Number.isFinite(p.x+p.y+p.z))
  const d=(p.x-q.gate[0])*q.out[0]+(p.z-q.gate[1])*q.out[1]
  if(Math.hypot(p.x-q.gate[0],p.z-q.gate[1])<1e-6)touch++
  assert.ok(d<=q.depth+.00001)
  // Permit Float32 rounding on the boundary by testing 2 microns outward.
  assert.ok(!insideRing(p.x+q.out[0]*2e-6,p.z+q.out[1]*2e-6,site.ring))
 }
 assert.ok(touch>0)
 assert.equal(gateRise22(...at(-.01)),0)
 assert.equal(gateRise22(...at(q.depth+.01)),0)
 for(let d=.02;d<q.depth;d+=.055)for(const s of [-.56,-.19,0,.19,.56]){
   const [x,z]=at(d,s)
   const hit=new T.Raycaster(new T.Vector3(x,q.level+2,z),new T.Vector3(0,-1,0)).intersectObject(stone)[0]
   assert.ok(hit)
   near(hit.point.y,ground(x,z)+gateRise22(x,z),.0121)
 }
})

test('Door is open, posts meet ground and the fence and swung leaf stop the walker',()=>{
 const box=new T.Box3().setFromObject(metal)
 near(box.min.y,q.level-.07)
 near(box.max.y,q.level+1.948)
 for(const [a,b] of [...q.spans,[q.hinge,q.leaf]]){
   const [x,z]=a.map((v,i)=>(v+b[i])/2)
   assert.equal(ground(x,z),q.level)
   assert.ok(blocksGate22(x,z))
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),u=Math.sin(angle),v=-Math.cos(angle)
   assert.ok(blocksGate22(x-u,z-v,x+u,z+v))
   assert.ok(!blocksGate22(x,z,x+u,z+v))
 }
 for(let d=-1.6;d<q.depth;d+=.05)for(const s of [-.4,0,.4])assert.ok(!blocksGate22(...at(d,s)))
 const across=new T.Vector3(q.out[1],0,-q.out[0])
 for(const sign of [1,-1]){
   const ray=new T.Raycaster(new T.Vector3(q.gate[0],q.level+1,q.gate[1]),across.clone().multiplyScalar(sign))
   near(ray.intersectObject(metal)[0].distance,.764,.001)
 }
})

test('Camera poses have clear sight of the threshold and stand on the exterior walkable floor',()=>{
 const move=footRoom(load('city-shell'),load('map-display'))
 const g=createFootGraph(read('outdoor.bin'))
 assert.deepEqual(g.coord(site.node),[5429.43,6297.04])
 for(const [x,z] of [g.coord(site.node),[5424.82,6303.774],[5423.58,6299.07]]){
   assert.equal(move(x,z,q.level,x,z),q.level)
   assert.ok(!blocksGate22(x,z))
   const eye=new T.Vector3(x,q.level+gateRise22(x,z)+1.77,z)
   const aim=new T.Vector3(q.gate[0],q.level+.95,q.gate[1]).sub(eye)
   const ray=new T.Raycaster(eye,aim.clone().normalize(),0,aim.length())
   assert.equal(ray.intersectObject(metal).length,0)
 }
})
test('Street integration leaves the exterior path alone and frees both batches',()=>{
 const s=new T.Scene()
 const update=createStreetEdges(s,{})
 update(...q.gate)
 assert.equal(s.children.length,1)
 assert.equal(s.children[0].children.length,2)
 near(update.height(...at(3)),.025)
 near(update.height(...at(6)),0)
 let disposed=0
 for(const m of s.children[0].children)m.geometry.addEventListener('dispose',()=>disposed++)
 update(...at(171))
 assert.equal(disposed,2)
 assert.equal(s.children.length,0)
 update(...q.gate)
 update.dispose()
 assert.equal(s.children.length,0)
})
