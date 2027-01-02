import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {parkWalk} from '../tools/network/stops12.js'
import {grove,createUnderstory} from '../tools/network/understory14.js'
import {fixture} from '../tools/network/garden11.js'
import {timberMaterial} from '../tools/network/timber13.js'
import {ground} from '../../src/geo.js'
import atlas from '../data/green11.json' with {type:'json'}

test('Woodland anchors stay on screened park/wood trees and fit the terrain',()=>{
 const scene=new T.Scene(),update=createUnderstory(scene),matrix=new T.Matrix4()
 for(const [id,,[x,z]] of parkWalk){
   const rows=grove(x,z)
   assert.deepEqual(rows,grove(x,z))
   for(const {u,v} of rows){
     const i=Math.floor(u/atlas.cell),j=Math.floor(v/atlas.cell)
     const bytes=Buffer.from(atlas.tiles[i+','+j],'base64')
     let found=false
     for(let k=0;k<bytes.length;k+=3)if(i*atlas.cell+bytes[k]*.5===u&&j*atlas.cell+bytes[k+1]*.5===v&&[2,4].includes(bytes[k+2]))found=true
     assert.ok(found)
   }
   const count=update(x,z)
   assert.ok(count>0&&count<=192,id)
   for(const mesh of scene.children){
     assert.ok(mesh.count<=count)
     const {position:p}=mesh.geometry.attributes
     for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getZ(i))*1.1<1.57)
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,matrix)
       const [u,y,v]=matrix.elements.slice(12)
       assert.ok(Math.abs(y-ground(u,v)-.008)<.001)
     }
   }
   const version=scene.children[0].instanceMatrix.version
   assert.equal(update(x+.5,z),count)
   assert.equal(scene.children[0].instanceMatrix.version,version)
 }
 assert.equal(update(0,0),0)
 assert.ok(scene.children.every(m=>!m.visible))
 update.dispose();update.dispose()
 assert.equal(scene.children.length,0)
})
test('Metal samples a clean texel, UVs and mipmaps survive the offline build',()=>{
 const mat=timberMaterial()
 assert.ok(mat.map.generateMipmaps)
 for(const kind of ['bench','bin']){
   const g=fixture(kind),uv=g.attributes.uv
   assert.ok(uv.count===g.attributes.position.count)
   assert.ok(uv.array.every(Number.isFinite))
   assert.ok(uv.array.some(x=>x>.5))
   assert.ok(uv.array.some(x=>x<.09))
   g.dispose()
 }
 let disposed=0
 mat.map.addEventListener('dispose',()=>disposed++)
 mat.dispose()
 assert.equal(disposed,1)
})
