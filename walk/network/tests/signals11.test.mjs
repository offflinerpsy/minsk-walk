import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {inventory,createSignals,aspect} from '../tools/network/signals11.js'
import map from '../data/map-display.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}

test('district signals stay off carriageways on both sides of two mapped crossings',()=>{
 const inv=inventory({...map,marked})
 for(const m of inv.markers)assert.equal(inv.paved(m.x,m.z,.4),false)
 assert.equal(inv.markers.filter(m=>Math.hypot(m.x+7802.3,m.z-2496)<10).length,2,'do not double count control points of the same crossing')
 for(const [x,z] of [[-7802.3,2496],[-5053.6,-3447.2]]){
  assert.ok(inv.markers.filter(m=>m.ped&&Math.hypot(x-m.x,z-m.z)<9).length>=2)
 }
})
test('showcase signal transitions are exclusive across conflicts and include amber',()=>{
 for(let phase=0;phase<2;phase++){
  const cycle=new Set()
  for(let i=0;i<64;i++){
    const t=i*.5,light=aspect(t,phase)
    cycle.add(light)
    if(light!==0){assert.equal(aspect(t,phase,true),0);assert.equal(aspect(t,1-phase),0)}
  }
  assert.equal(cycle.size,3)
 }
})
test('instanced lights change in place between phases and unload on return to centre',()=>{
 const scene=new T.Scene(),update=createSignals(scene,{...map,marked})
 assert.ok(update(-7809,2498,4)>0)
 const lights=scene.children[0].children.find(m=>m.geometry.type==='CircleGeometry')
 const a=Array.from(lights.instanceColor.array)
 update(-7809,2498,20)
 assert.notDeepEqual(Array.from(lights.instanceColor.array),a)
 assert.equal(update(0,0,21),0)
 assert.equal(scene.children[0].children.length,0)
 update.dispose();assert.equal(scene.children.length,0)
})
