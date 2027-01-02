import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {inventory} from '../tools/network/signals11.js'
import {createFurniture,lampLayout} from '../tools/network/furniture11.js'
import {streetLight,bindStreetLight} from '../tools/network/light12.js'
import {ground} from '../../src/geo.js'
import map from '../data/map-display.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}
import shell from '../data/city-shell.json' with {type:'json'}
import trees from '../data/outer-trees.json' with {type:'json'}

const layers={...map,marked},city={...shell,trees}
const inv=inventory(layers),layout=lampLayout(inv,city,layers)
const shader=(scene,terrain=false)=>{
 const s={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader}
 bindStreetLight(s,scene,terrain)
 assert.match(s.fragmentShader,/outgoingLight\+=warm12/)
 assert.equal(s.fragmentShader.includes('wet11'),!terrain)
 return s.uniforms
}
function sample({pool12,origin12},x,z){
 const {width,data}=pool12.value.image
 return data[4*(Math.floor(x-origin12.value.x)+width*Math.floor(z-origin12.value.y))]
}

test('night field is aligned with the road, fades to zero and follows the lamp across cell boundaries',()=>{
 const scene=new T.Scene(),light=streetLight(scene),s=shader(scene)
 const lamps=[{lx:30.5,lz:38.5,h:7.369,u:1,v:0}]
 light(50,50,lamps,0)
 assert.equal(s.pool12.value,null)
 light(50,50,lamps,1)
 const tex=s.pool12.value,version=tex.version
 assert.equal(tex.image.data.byteLength,1024*1024)
 assert.ok(s.power12.value>0&&s.power12.value<1)
 assert.equal(shader(scene,true).pool12,s.pool12)
 assert.equal(shader(new T.Scene()).pool12.value,null)
 const profile=()=>Array.from({length:16},(_,k)=>sample(s,30.5+k,38.5))
 const curve=profile()
 assert.equal(curve[0],255)
 assert.equal(curve[15],0)
 assert.ok(curve.every((n,i)=>!i||n<=curve[i-1]))
 assert.ok(curve[7]>sample(s,30.5,45.5))
 light(50,50,lamps,2)
 assert.equal(s.power12.value,1)
 light(50,50,lamps,3)
 assert.equal(s.power12.value,0)
 assert.equal(tex.version,version)
 light(150,50,[...lamps],2)
 assert.equal(s.pool12.value,tex)
 assert.deepEqual(profile(),curve)
 let disposed=false
 tex.addEventListener('dispose',()=>disposed=true)
 light.dispose()
 assert.ok(disposed)
 assert.equal(s.power12.value,0)
})

test('adjacent district windows retain all shared lights and keep mast and signal clearances',()=>{
 const key=p=>[p.X,p.Z,p.lx,p.lz].join(',')
 let checked=0
 for(const [cx,cz] of [[-7850,2450],[-5050,-3450],[5750,-2850],[4150,1650],[-2450,-150]]){
  const windows=[],seen=new Map()
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   const x=cx+100*i,z=cz+100*j,lamps=layout(x,z)
   const visible=new Set(lamps.map(key))
   assert.equal(visible.size,lamps.length)
   windows.push({x,z,visible})
   for(const p of lamps){
    assert.ok(!lamps.some(q=>p!==q&&Math.hypot(p.X-q.X,p.Z-q.Z)<17))
    if(seen.has(key(p)))continue
    seen.set(key(p),p)
    assert.ok(!inv.paved(p.X,p.Z,.4))
    assert.ok(inv.paved(p.lx,p.lz))
    assert.ok(!inv.markers.some(m=>Math.hypot(m.x-p.X,m.z-p.Z)<5))
   }
  }
  for(const {x,z,visible} of windows)for(const [id,p] of seen){
   assert.equal(visible.has(id),Math.hypot(p.X-x,p.Z-z)<=275)
  }
  checked+=seen.size
 }
 assert.ok(checked>400)
})

test('western crossing uses instanced fittings, the lens and pavement share coordinates and phases reuse geometry',t=>{
 const old=globalThis.document
 const ctx=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 t.after(()=>{globalThis.document=old})
 const scene=new T.Scene(),s=shader(scene)
 const update=createFurniture(scene,()=>inv,city,layers)
 const count=update(-7806,2484,0),group=scene.children[0]
 assert.ok(count>0)
 assert.ok(group.children.every(m=>m.isInstancedMesh))
 const bulbs=group.children.find(m=>m.geometry.type==='SphereGeometry')
 assert.equal(bulbs.count,count)
 update(-7805,2485,2)
 assert.ok(group.children.includes(bulbs))
 const pos=new T.Matrix4()
 const lamps=layout(-7850,2450)
 assert.ok(lamps.some(p=>Math.hypot(p.lx+7798.021,p.lz-2501.389)<.002))
 for(const [i,p] of lamps.entries()){
  bulbs.getMatrixAt(i,pos)
  const lens=new T.Vector3().setFromMatrixPosition(pos)
  assert.ok(lens.distanceTo(new T.Vector3(p.lx,ground(p.X,p.Z)+p.h,p.lz))<.001)
  if(p.d<182)assert.ok(sample(s,lens.x,lens.z)>240)
 }
 assert.equal(update(0,0,2),0)
 assert.equal(s.power12.value,0)
 assert.equal(group.children.length,0)
 update.dispose()
 assert.equal(scene.children.length,0)
})

test('duplicate ways at a seam cannot create a second pole or override a mapped obstruction',()=>{
 const x=30000,z=30000
 const s={x:x-15,z,d:30,u:1,v:0,w:7.2}
 const mock={markers:[],crossings:[],paved:()=>false,near:()=>[s,{...s}]}
 const check=(data,buildings)=>lampLayout(mock,buildings,data)(x+50,z-50)
 assert.equal(check().length,1)
 assert.equal(check({base:{river:[[[x,z-20],[x,z+20]]]}}).length,0)
 assert.equal(check({base:{lake:[[[x-2,z-8],[x+2,z-8],[x+2,z],[x-2,z]]]}}).length,0)
 assert.equal(check({marked:{zebra:[{points:[[x,z-7],[x,z+4]]}]}}).length,0)
 assert.equal(check({marked:{bikePaths:[{id:1,points:[[x-8,z-4],[x+8,z-4]],tags:{highway:'cycleway'}}]}}).length,0)
 const ring=[x-1,z-5,x+1,z-5,x+1,z-3,x-1,z-3].map(n=>n*10)
 assert.equal(check(null,{tiles:{'99,99':[[1,3,1,0,ring]]}}).length,0)
 assert.equal(check(null,{tiles:{},trees:{tiles:{'99,99':[[1,10*x,10*z-42]]}}}).length,0)
})
