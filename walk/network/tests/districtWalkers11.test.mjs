import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {createDistrictWalkers} from '../tools/network/districtWalkers11.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {createGarden} from '../tools/network/garden11.js'
import {inventory} from '../tools/network/signals11.js'
import {neighbourhood} from '../tools/network/stops11.js'
import {ground} from '../../src/geo.js'

const read=name=>readFileSync(new URL('../data/'+name,import.meta.url))
const data=read('outdoor.bin')
const map={...JSON.parse(read('map-display.json')),edges11:JSON.parse(read('edges11.json')),
  marked:JSON.parse(read('crossing-stripes.json'))}
const stops=[['zebra-west','',[-7809.45,2498.15,1.77,-7802.3,2496,.45],1],
  ...neighbourhood.filter(([name])=>['west-sign','courtyard','street-junction'].includes(name))]

test('district shoes stay on their path, outside the road and clear of pedestrian fixtures',()=>{
  const inv=inventory(map)
  const edges=createStreetEdges(new T.Scene(),map,data)
  const scene=new T.Scene(),update=createDistrictWalkers(scene,edges)
  const yard=new T.Scene(),garden=createGarden(yard,map,data,edges)
  const m=new T.Matrix4(),pos=new T.Vector3()
  for(const [id,,[x,z]] of stops){
    if(id==='west-sign')continue
    edges(x,z)
    const expected=id==='street-junction'?2:3
    assert.equal(update(x,z,0),expected)
    const shoes=scene.getObjectByName('District walker shoe')
    const obstacles=inv.markers.filter(q=>Math.hypot(q.x-x,q.z-z)<70).map(q=>[q.x,q.z,.72])
    garden(x,z,0)
    for(const batch of yard.children){
      if(batch.name.endsWith('pigeons'))continue
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,m)
        const [a,,b]=m.elements.slice(12)
        obstacles.push([a,b,batch.name.endsWith('bin')?.57:1.22])
      }
    }
    const previous=[],planted=Array(expected*2).fill(0)
    for(let i=0;i<=900;i++){
      update(x,z,i*.05)
      assert.equal(shoes.count,expected*2)
      for(let j=0;j<shoes.count;j++){
        shoes.getMatrixAt(j,m)
        assert.ok(m.elements.every(Number.isFinite))
        const [u,,v]=m.elements.slice(12)
        const h=edges.height(u,v)
        assert.equal(inv.paved(u,v,1.25),false)
        assert.ok(Math.abs(h-.004)<.0001||Math.abs(h-.125)<.0001)
        for(const [a,b,r] of obstacles)assert.ok(Math.hypot(u-a,v-b)>r,id+' fixture '+[a,b])
        pos.set(0,-.083,0).applyMatrix4(m)
        const above=pos.y-ground(u,v)-h
        assert.ok(above>=-.001&&above<.15)
        if(above<.001&&previous[j]&&pos.distanceTo(previous[j])<.001)planted[j]++
        previous[j]=above<.001?pos.clone():null
      }
    }
    assert.ok(planted.every(n=>n>210),id+' contact '+planted)
  }
  update.dispose();garden.dispose();edges.dispose()
  assert.equal(scene.children.length,0)
})

test('each district view frames walkers at both QA times and reduced motion is deterministic',()=>{
  const scene=new T.Scene(),update=createDistrictWalkers(scene,{height:()=>0})
  const cam=new T.PerspectiveCamera(55,1.5,.18,1370),m=new T.Matrix4()
  for(const [id,,[x,z,h,a,b,k],zoom] of stops){
    cam.position.set(x,ground(x,z)+h,z)
    cam.lookAt(a,ground(a,b)+k,b)
    cam.zoom=zoom
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
    let first
    for(const t of [0,4.2,0]){
      update(x,z,t)
      const torso=scene.getObjectByName('District walker jacket')
      let visible=0
      for(let i=0;i<torso.count;i++){
        torso.getMatrixAt(i,m)
        const point=new T.Vector3(0,.29,0).applyMatrix4(m).project(cam)
        if(Math.abs(point.x)<.966&&Math.abs(point.y)<.94&&Math.abs(point.z)<1)visible++
      }
      assert.ok(visible>=(id==='west-sign'?1:2),id+' '+visible)
      if(!first)first=torso.instanceMatrix.array.slice()
      else if(!t)assert.deepEqual(torso.instanceMatrix.array,first)
      else assert.notDeepEqual(torso.instanceMatrix.array,first)
    }
  }
  assert.equal(update(0,0,1),0)
  assert.ok(scene.children.every(m=>m.isInstancedMesh&&m.castShadow&&!m.visible))
  update.dispose();update.dispose()
  assert.equal(scene.children.length,0)
})
