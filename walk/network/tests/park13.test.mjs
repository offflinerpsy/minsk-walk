import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createPark} from '../tools/network/park12.js'
import {plantAround,shrub,tuft,paving,shade,border} from '../tools/network/planting13.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {parkWalk} from '../tools/network/stops12.js'
import {ground} from '../../src/geo.js'

test('groundcover stays in the verified path clearance and off the seat, connector and flower bed',()=>{
  // park12.test checks all graph segments are at least 2.51 m from seat and bed centres.
  // All possible tuft rotations fit in a disk. Shrubs face the bench direction.
  const bush=shrub(),grass=tuft()
  for(const geo of [bush,grass]){
    const p=geo.attributes.position
    for(let j=0;j<p.count;j++)assert.ok(Math.hypot(p.getX(j),p.getZ(j))<=1)
  }
  for(const kind of [0,2])for(let seed=0;seed<24;seed++){
    plantAround([kind,0,0,0],[],seed,(type,x,z,yaw,w,d)=>{
      function safe(a,b,r=0){
        assert.ok(Math.hypot(a,b)+r<=1.46)
        if(kind===0){
          assert.ok(Math.abs(a)>=1.12+r||b<=-.53-r||b>=.62+r)
          assert.ok(Math.abs(a)>=.66+r||b<=.62-r)
        }else assert.ok(Math.abs(a)>=.831+r||Math.abs(b)>=.503+r)
      }
      if(type==='tuft'){
        assert.equal(w,d)
        safe(x,z,w)
      }else{
        assert.equal(yaw,0)
        const p=bush.attributes.position
        for(let j=0;j<p.count;j++)safe(x+w*p.getX(j),z+d*p.getZ(j))
      }
    })
  }
  // A neighbouring bin or another bench's connector suppresses the side tuft.
  for(const obstacle of [[1,1.26,-.26,0],[0,1.26,-2,0,'',0,2.5]]){
    const row=[0,0,0,0]
    let seen=0
    plantAround(row,[row,obstacle],1,(_,x,z)=>{
      seen++
      assert.ok(Math.hypot(x-1.26,z+.26)>.1)
    })
    assert.ok(seen)
  }
})

test('planting geometry, tapered contact shade and staggered chipped blocks are finite',()=>{
  const beds=[0,1,2].map(border)
  assert.equal(new Set(beds.map(g=>g.index.count)).size,3)
  for(const g of beds)assert.ok(g.index.count/3<2500)
  const pad=paving(),contact=shade()
  assert.equal(pad.attributes.uv.count,pad.attributes.position.count)
  assert.equal(contact.attributes.color.itemSize,4)
  assert.ok(contact.attributes.color.getW(0)>.5)
  assert.equal(contact.attributes.color.getW(contact.attributes.color.count-1),0)
  for(const g of [pad,contact,shrub(),tuft(),...beds]){
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
    g.dispose()
  }
})

test('the nine walk cameras reuse bounded batches on real paths and release the aggregate texture',t=>{
  const path=new T.Scene(),scene=new T.Scene()
  const bytes=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
  const edges=createStreetEdges(path,{},bytes),update=createPark(scene,edges)
  const matrix=new T.Matrix4(),camera=new T.PerspectiveCamera(55,1.5,.18,1370)
  let peak=0
  const beds=new Set()
  for(const [id,,[x,z,y,X,Z,Y]] of parkWalk){
    edges(x,z)
    update(x,z,0)
    camera.position.set(x,ground(x,z)+y,z)
    camera.lookAt(X,ground(X,Z)+Y,Z)
    camera.updateMatrixWorld(true)
    const target=['october-park','tivali','medvezhino','botanical'].includes(id)
    const shown=new Set()
    let triangles=0
    for(const m of scene.children){
      if(!m.visible)continue
      assert.ok(m.count<=m.instanceMatrix.count)
      triangles+=m.geometry.index.count/3*m.count
      const name=m.name.split(' ').at(-1)
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix)
        const p=new T.Vector3().setFromMatrixPosition(matrix)
        if(name==='tuft'||name==='shrub'){
          assert.equal(edges.height(p.x,p.z),0)
          assert.ok(Math.abs(ground(p.x,p.z)-p.y)<.006)
        }
        if(p.distanceTo(camera.position)>16)continue
        p.y+=name==='shrub'?.3:.06
        p.project(camera)
        if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1){
          shown.add(name)
          if(target&&['bed','salvia','poppy'].includes(name))beds.add(name)
        }
      }
    }
    assert.ok(scene.children.length<=10)
    assert.ok(triangles<65000)
    if(target)for(const name of ['shrub','tuft','shade','bench'])assert.ok(shown.has(name),id+' '+name)
    peak=Math.max(peak,triangles)
    t.diagnostic(id+' '+triangles+' triangles')
  }
  assert.equal(beds.size,3)
  const texture=scene.getObjectByName('Minsk park paving').material.map
  let released=0
  texture.addEventListener('dispose',()=>released++)
  update.dispose();update.dispose();edges.dispose()
  assert.equal(released,1)
  assert.equal(scene.children.length,0)
  t.diagnostic('peak '+peak)
})
