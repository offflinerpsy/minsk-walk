import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {furnitureBatch,studied,turfMask} from '../src/greenLight.js'
import {treeFootGeometry} from '../src/treeFoot.js'
import {city} from '../src/geo.js'
test('cross-cell and negative positions, exact capacity, tight bounds, stable transforms, cleanup',()=>{
 const scene=new T.Scene(),g=new T.BoxGeometry(),m=new T.MeshBasicMaterial(),batch=furnitureBatch(scene,g,m,true,48)
 const p=[[-49,2,-1],[-5,3,-1],[-4,1,-1],[20,5,7],[97,6,0]]
 for(const v of p)batch.add(...v,1,2,1,0,'#563920')
 batch.seal();batch.seal()
 assert.equal(scene.children.length,4)
 const coords=[],mix=new T.Matrix4(),point=new T.Vector3()
 for(const mesh of scene.children){
  assert.equal(mesh.count,mesh.instanceMatrix.count)
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,mix);point.setFromMatrixPosition(mix);coords.push(point.toArray())
   assert.ok(mesh.boundingBox.containsPoint(point));assert.ok(mesh.geometry===g)
  }
 }
 assert.deepEqual(coords,p)
 batch.near(-49,-1,5);assert.equal(scene.children.filter(m=>m.visible).length,1)
 batch.near(-37,-1,5);assert.equal(scene.children[0].visible,true)
 batch.near(-29,-1,5);assert.equal(scene.children[0].visible,false)
 batch.near(-42,-1,5);assert.equal(scene.children[0].visible,false)
 batch.near(-46,-1,5);assert.equal(scene.children[0].visible,true)
 let disposed=0;for(const mesh of scene.children)mesh.addEventListener('dispose',()=>disposed++)
 batch.dispose();batch.dispose();assert.equal(disposed,4);assert.equal(scene.children.length,0)
 assert.throws(()=>batch.add(...p[0],1,2,1,0,'#555'))
})
test('turf strictly inside planting; paved, holes, road shoulders, water, intersecting rims fail',()=>{
 const rect=(a,b,c,d)=>[a,c,b,c,b,d,a,d]
 const map={grass:[[rect(0,80,0,80),rect(30,36,20,25)]],paved:[[rect(10,14,11,20)]],water:[[rect(40,50,0,8)]],pools:[],roads:[[4,6,0,[0,60,80,60]]]}
 const mask=turfMask(map,[[0,80,0,80]])
 assert.equal(mask(22,22,1),true)
 for(const q of [[12,18,1],[11,10.4,.8],[30.3,20.2,.8],[39.3,5,1],[18,54.4,.4],[0,25,1],[90,10,1]])assert.equal(mask(...q),false,q.join(','))
 assert.ok(treeFootGeometry(false).attributes.position.count < treeFootGeometry(true).attributes.position.count)
 assert.ok(studied(-158,-126)&&studied(170.7,749.2)&&!studied(1293,-776))
 const real=turfMask(city)
 assert.equal(real(47.5,769,.9),false) // transit island and hardscape: never a blade-generating bed.
})
