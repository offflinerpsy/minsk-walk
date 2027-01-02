import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {createSignals} from '../tools/network/signals11.js'
import {radial20,laneSection20} from '../tools/network/crossing20.js'
import {lampLayout} from '../tools/network/furniture11.js'
import shell from '../data/city-shell.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}
import base from '../data/map-display.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}

const map={...base,marked,edges11},scene=new T.Scene(),edges=createStreetEdges(scene,map)
const signals=createSignals(scene,map)
const inv=signals.inventory(),{id,carriageways}=radial20
const way=marked.zebra.find(w=>w.id===id)
const [a,b]=way.points[0],[c,d]=way.points.at(-1),len=Math.hypot(c-a,d-b)
const separation=(x,z)=>Math.abs((x-a)*(d-b)-(z-b)*(c-a))/len
const lamps=lampLayout(inv,shell,map)(6050,2150)

test('Radial crossing has two independent marked banks and no signal or bicycle crossing',()=>{
 assert.equal(way.tags['crossing:island'],'yes')
 assert.equal(way.tags['crossing:markings'],radial20.markings)
 assert.equal(way.tags.bicycle,'dismount')
 assert.equal(way.tags.surface,'asphalt')
 assert.equal(way.tags.crossing,'uncontrolled')
 assert.equal(radial20.tactile,null)
 for(const r of carriageways){
  assert.ok(!inv.markers.some(m=>Math.hypot(m.x-r.x,m.z-r.z)<10))
  assert.ok(way.points.some(([x,z])=>Math.hypot(x-r.x,z-r.z)<.1))
 }
 assert.equal(inv.segments.filter(s=>laneSection20(s)).length,4)
})

test('Road mesh carries two through lanes with parking and three without parking',()=>{
 edges(6096,2161)
 signals(6096,2161,4.2)
 const paint=scene.getObjectByName('District traffic signals & lane markings').children[0]
 const p=paint.geometry.getAttribute('position')
 for(const r of carriageways){
  const s=inv.segments.find(s=>laneSection20(s)?.road===r&&laneSection20(s).at===0)
  const marks=[]
  for(let i=0;i<p.count;i+=6){
   const x=(p.getX(i+2)+p.getX(i+1))/2-s.x,z=(p.getZ(i+2)+p.getZ(i+1))/2-s.z
   const t=x*s.u+z*s.v,l=z*s.u-x*s.v
   if(Math.abs(l)>6.5||Math.abs(t-(r.parkingRight?12.4:20.4))>2)continue
   marks.push(+l.toFixed(2))
   for(let j=i;j<i+6;j++){
    assert.ok(Math.abs(edges.height(p.getX(j),p.getZ(j))-.009)<.0001)
    assert.ok(separation(p.getX(j),p.getZ(j))>2)
   }
  }
  if(r.parkingRight){
   assert.equal(marks.length,3)
   assert.equal(marks.filter(m=>m===4.05).length,2)
   assert.ok(marks.some(m=>Math.abs(m+1.225)<.01))
  }else assert.deepEqual(marks,[-2.17,2.17])
 }
 signals.dispose()
})

test('Four single-sided signs face the respective oncoming drivers, clear the shoulders and unload',()=>{
 edges(6096,2161)
 const m=scene.getObjectByName('Radial crossing '+id)
 const {posts}=m.userData
 assert.equal(posts.length,4);assert.equal(m.geometry.groups.length,0)
 assert.ok(m.geometry.index.count/3<1500)
 scene.updateMatrixWorld()
 const print=[]
 for(const [i,{X,Y,Z,u,v,mirror,node}] of posts.entries()){
  assert.equal(node,carriageways[i>>1].node)
  assert.equal(mirror,i%2===1)
  assert.ok(!inv.paved(X,Z,.55))
  assert.ok(separation(X,Z)>3.57)
  assert.ok(lamps.every(l=>Math.hypot(X-l.X,Z-l.Z)>1))
  for(const d of [-.17,.17])for(const t of [-.17,.17]){
   const x=X-u*d-v*t,z=Z-v*d+u*t
   assert.ok(Math.abs(ground(x,z)+edges.height(x,z)-Y)<.001)
  }
  const ray=new T.Raycaster(new T.Vector3(X-5*u,Y+2.69,Z-5*v),new T.Vector3(u,0,v))
  const hit=ray.intersectObject(m)[0]
  assert.ok(Math.abs(hit.distance-4.866)<.002)
  assert.ok(hit.uv.distanceTo(new T.Vector2(.5,.5))<.001)
  print.push(Math.sign(m.geometry.attributes.uv.getX(hit.face.b)-m.geometry.attributes.uv.getX(hit.face.a))||
    Math.sign(m.geometry.attributes.uv.getX(hit.face.c)-m.geometry.attributes.uv.getX(hit.face.a)))
 }
 assert.deepEqual(print,[1,-1,1,-1])
 const data=m.material.map.image.data
 assert.ok(data.length===256*256*4)
 assert.ok(data.includes(0xec)&&data.includes(0x57))
 let freed=0
 for(const item of [m.geometry,m.material,m.material.map])item.addEventListener('dispose',()=>freed++)
 edges(6300,2161)
 assert.equal(freed,3);assert.equal(scene.getObjectByName(m.name),undefined)
 edges.dispose()
})
