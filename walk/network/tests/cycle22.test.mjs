import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {createBikeLanes} from '../tools/network/bike11.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {createSignals,aspect} from '../tools/network/signals11.js'
import {hasCycle22,lanes22} from '../tools/network/cycle22.js'
import marked from '../data/crossing-stripes.json' with {type:'json'}
import roads from '../data/map-display.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}
import site from '../data/cycle22.json' with {type:'json'}

const [x,z]=site.points[0],[a,b]=site.points.at(-1),l=Math.hypot(a-x,b-z)
const u=(a-x)/l,v=(b-z)/l
const coord=(d,t)=>[x+d*u+t*v,z+d*v-t*u]
const map={marked,edges11},scene=new T.Scene()
test('Both at-grade crossings are joined to the same tagged island and through routes',()=>{
 assert.equal(site.sha256,marked.source.sha256)
 assert.equal(hasCycle22(marked),true)
 assert.ok(!hasCycle22({...marked,bikePaths:marked.bikePaths.filter(w=>w.id!==site.ways[2])}))
 assert.deepEqual(site.lanes,[4,3,4])
 for(const [i,wid] of site.ways.entries()){
  const way=[...marked.bikePaths,...marked.bikeDesignatedCrossings].find(w=>w.id===wid)
  const expected=[[0],[0,1,2],[2,3],[3,4,5],[5]][i]
  for(const k of expected)assert.ok(way.points.some(([X,Z])=>Math.hypot(X-site.points[k][0],Z-site.points[k][1])<.11))
 }
})

test('Two complete 15-pair bands, ribbed refuge, no holes or overlapping T joins',()=>{
 const edges=createStreetEdges(scene,map)
 edges(370,3880)
 const bike=createBikeLanes(scene,map,null,edges)
 bike(370,3880)
 const m=scene.getObjectByName('Minsk cycleways 1,12')
 const g=m.geometry,{first,end,spans,traces}=g.userData.cycle22
 assert.equal(first,0);assert.equal(traces.length,11)
 assert.deepEqual(spans.map(s=>s.count),[15,15])
 const {position:p,squareMetres:s}=g.attributes
 for(let i=0;i<end;i++){
  const X=p.getX(i),Z=p.getZ(i),ht=edges.height(X,Z)
  if(s.getX(i)>=0)assert.ok(Math.abs(ht-.009)<.0003)
  assert.ok(ht<=.0123&&p.getY(i)-ground(X,Z)-ht>.0086)
 }
 for(const {base,count} of spans)for(let i=0;i<count;i++)for(const d of [-.22,0,.22])
  for(const side of [-1,1])for(const t of [.76,.975,1.19])
   assert.ok(Math.abs(edges.height(...coord(base+i*.84+.42+d,t*side))-.009)<.0003)
 const ray=new T.Raycaster()
 function hits(d,t){
  const [X,Z]=coord(d,t)
  ray.set(new T.Vector3(X,ground(X,Z)+.5,Z),new T.Vector3(0,-1,0))
  return ray.intersectObjects([m,scene.getObjectByName('Minsk cycleways 1,13')])
 }
 for(const t of [-1.09,.09,1.09]){
  for(let d=.123;d<l;d+=.227){
   const pick=hits(d,t)
   assert.equal(pick.length,1,[t,d,pick.length])
  }
 }
 const crossing=hits(28.85,.14)[0]
 assert.ok(crossing.face.a<end&&s.getX(crossing.face.a)>=0)
 const island=hits(25.94,-.14)[0]
 assert.equal(s.getX(island.face.a),-2)
 assert.ok(.5-island.distance>.021)
 let disposed=false;g.addEventListener('dispose',()=>disposed=true)
 bike(0,0);assert.ok(disposed)
 bike.dispose();edges.dispose()
 assert.equal(scene.children.length,0)
})

test('One-way approaches get upstream-facing heads, button pairs and safe alternating phases',()=>{
 const update=createSignals(scene,{...roads,marked})
 update(370,3880,4.2)
 const inv=update.inventory(),poles=inv.markers.filter(m=>m.control22)
 assert.equal(poles.length,4)
 assert.equal(inv.markers.filter(m=>Math.hypot(m.x-370,m.z-3880)<24).length,4)
 assert.equal(inv.segments.filter(lanes22).length,1)
 for(const m of poles){
  assert.equal(inv.paved(m.x,m.z,.5),false)
  assert.ok(Math.abs((m.x-x)*v-(m.z-z)*u)>2.45)
  assert.ok((m.control22===site.nodes[1]?-1:1)*m.u>.98)
  const other=poles.find(o=>m!==o&&o.control22===m.control22)
  assert.ok((other.x-m.x)*m.across[0]+(other.z-m.z)*m.across[1]>14)
  for(let t=0;t<32;t+=.25)if(aspect(t,m.phase,true)===2)assert.equal(aspect(t,m.phase),0)
 }
 const group=scene.getObjectByName('District traffic signals & lane markings')
 const lights=group.children.find(m=>m.geometry.type==='CircleGeometry')
 const pose=new T.Matrix4(),frames=[]
 for(let i=0;i<lights.count;i++){
  lights.getMatrixAt(i,pose)
  const code=Math.round(new T.Vector3().setFromMatrixColumn(pose,2).length())
  if(code>1)frames.push({i,code})
 }
 assert.equal(frames.length,8)
 for(const t of [4.2,19.4]){
  update(370,3880,t)
  for(const {i,code} of frames){
   const c=new T.Color();lights.getColorAt(i,c)
   assert.equal(Math.max(c.g,c.r)>.7,code===(t<10?2:3))
  }
 }
 update.dispose()
 assert.equal(scene.children.length,0)
})
