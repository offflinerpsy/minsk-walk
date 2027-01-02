import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import marked from '../data/crossing-stripes.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}
import kerbs from '../data/kerbs13.json' with {type:'json'}
import {avenues} from '../tools/network/stops12.js'

const map={marked,edges11},rows=Object.values(kerbs).flat()
test('Kerb faces require an OSM way, opposing banks and room outside the carriageway',()=>{
  const seen=new Set()
  for(const [id,pad,banks] of rows){
    const foot=marked.zebra.find(r=>r.id===id)
    const way=foot||marked.bikeCrossings.find(r=>r.id===id)
    assert.ok(way&&!seen.has(id));seen.add(id)
    if(pad)assert.ok(foot)
    assert.equal(banks.length,way.tags['crossing:island']==='yes'?4:2)
    banks.forEach(([x,z,k,sign,depth,inset],i)=>{
      assert.equal(sign,i%2?1:-1)
      assert.ok(Math.abs(k)<.421&&depth>=1.18&&inset>=.015)
      assert.ok(edges11[Math.floor(x/300)+','+Math.floor(z/300)])
    })
  }
  assert.ok(seen.size>=100)
})

function inspect(name,id){
  const [x,z,h,a,b,H]=avenues.find(r=>r[0]===name)[2]
  const scene=new T.Scene(),edges=createStreetEdges(scene,map)
  edges(x,z)
  const object=scene.getObjectByName('Minsk kerb '+id)
  assert.ok(object)
  const camera=new T.PerspectiveCamera(55,1.5,.18,1370)
  camera.position.set(x,ground(x,z)+h,z)
  camera.lookAt(a,ground(a,b)+H,b);camera.updateMatrixWorld()
  const g=object.geometry,p=g.attributes.position,visible=new T.Box3()
  let low=Infinity,high=-Infinity
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),Z=p.getZ(i),y=p.getY(i)-ground(X,Z)
    const surface=edges.height(X,Z)
    assert.ok(surface>=.0115&&y-surface>.0006&&y-surface<.0094,[X,Z,y,surface].join())
    low=Math.min(low,surface);high=Math.max(high,surface)
    const v=new T.Vector3().fromBufferAttribute(p,i).project(camera)
    if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))<1)visible.expandByPoint(v)
    if(id===1356596412){
      const lateral=Math.abs(16.2*(Z+3448.9)-3.2*(X+5062.4))/Math.hypot(16.2,3.2)
      assert.ok(lateral>1.119)
    }
  }
  for(let i=0;i<g.index.count;i+=3){
    const [u,v,w]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,g.index.getX(i+j)))
    assert.ok(v.sub(u).cross(w.sub(u)).y>0)
  }
  const span=visible.getSize(new T.Vector3())
  assert.ok(span.x>.35&&span.y>.06&&low<.0125&&high>.136)
  let disposed=false
  g.addEventListener('dispose',()=>disposed=true)
  edges(x+170,z);assert.ok(disposed)
  edges.dispose();assert.equal(scene.children.length,0)
  return g.userData
}

test('Bike-grade wings are visible on both sides and keep the two-metre opening clear',()=>{
  const info=inspect('bike-grade',1356596412)
  assert.equal(info.tiles,0);assert.equal(info.banks,2)
  assert.ok(info.slabs>=50)
})

test('Island crossing has four low thresholds with setback tactile pavers and relief',()=>{
  const info=inspect('island-overhead',132442661)
  assert.equal(info.banks,4)
  assert.equal(info.tiles,4*2*11);assert.equal(info.studs,info.tiles*16)
})
