import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {bikeFeatures,createBikeLanes} from '../tools/network/bike11.js'
import marked from '../data/crossing-stripes.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}
import supplement from '../data/bike12.json' with {type:'json'}

const map={marked,edges11}
const graph=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
function ray(x,z){
  return new T.Raycaster(new T.Vector3(x,ground(x,z)+1,z),new T.Vector3(0,-1,0))
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0003,`${a} vs ${b}`)

test('Recovered facilities have real shared nodes and remain separate from bike paint',()=>{
  assert.equal(supplement.source.sha256,marked.source.sha256)
  const features=new Map(bikeFeatures(marked).map(r=>[r.id,r]))
  assert.equal(features.get(1356596412).width,2)
  assert.equal(features.get(40113857).width,2)
  assert.equal(supplement.footways.length,48)
  let n=0
  for(const w of supplement.footways){
    assert.equal(w.nodes.length,w.points.length)
    assert.ok(Object.keys(w.shared).length)
    for(const id of Object.keys(w.shared)){
      assert.ok(w.nodes.includes(Number(id)))
      assert.ok(w.shared[id].every(anchor=>anchor!==w.id))
    }
    n+=w.nodes.length-1
    assert.ok(!features.has(w.id))
  }
  assert.equal(n,310)
  const narrow=supplement.footways.find(w=>w.id===1059868507)
  // Modelled corner of building 165377806 falls inside the default 1.05 m half-width.
  const [a,b]=narrow.points.map(([x,z])=>new T.Vector3(x,0,z))
  const wall=new T.Vector3(-2778.8,0,-2786)
  const distance=new T.Line3(a,b).closestPointToPoint(wall,true,new T.Vector3()).distanceTo(wall)
  assert.ok(distance<1.05&&narrow.halfWidth+.05<distance)
})

test('West connector has continuous asphalt over the 4.33 m gap. Sub-metre paving survives',()=>{
  const scene=new T.Scene(),edges=createStreetEdges(scene,map,graph),bike=createBikeLanes(scene,map,graph,edges)
  const w=supplement.footways.find(r=>r.id===1573787647)
  assert.deepEqual(w.nodes,[482776434,14334708757,14334708756])
  assert.deepEqual(w.shared[14334708756],[1356596412])
  assert.deepEqual(w.shared[14334708757],[1530986360])
  assert.equal(w.highway,'footway')
  assert.equal(w.surface,'asphalt')
  edges(...w.points[1]);bike(...w.points[1])
  for(let i=1;i<w.points.length;i++){
    const [x,z]=w.points[i-1],[u,v]=w.points[i]
    for(let k=0;k<=40;k++){
      const a=x+(u-x)*k/40,b=z+(v-z)*k/40
      near(edges.height(a,b),.004)
      const hits=ray(a,b).intersectObjects(scene.children)
      assert.ok(hits.some(h=>h.object.geometry.attributes.finish?.getX(h.face.a)===3))
      if(i===2&&k===20)assert.ok(!hits.some(h=>h.object.geometry.attributes.bikeData))
    }
  }
  bike.dispose()
  const short=supplement.footways.find(r=>r.id===1336500457)
  const j=short.points.findIndex(([x,z])=>x===4244.68&&z===4707.83)
  const [x,z]=short.points[j],[u,v]=short.points[j+1]
  assert.ok(Math.hypot(x-u,z-v)<.75)
  edges(x,z)
  const path=scene.getObjectByName('Minsk paths 14,15')
  for(let i=0;i<=10;i++){
    const hit=ray(x+(u-x)*i/10,z+(v-z)*i/10).intersectObject(path)[0]
    near(1-hit.distance,.004)
  }
  edges.dispose()
  assert.equal(scene.children.length,0)
})

test('Square cells at 1356596412 stay whole. A blocked corner rejects both marks',()=>{
  const scene=new T.Scene(),edges=createStreetEdges(scene,map)
  const [x,z]=[-5053.6,-3447.2]
  edges(x,z)
  const crossing=marked.bikeCrossings.find(r=>r.id===1356596412)
  const lanes=createBikeLanes(scene,{marked:{bikeCrossings:[crossing]}},null,edges)
  lanes(x,z)
  const g=scene.getObjectByName('Minsk cycleways -17,-12').geometry
  const {position:p,bikeData:b,squareMetres:q}=g.attributes
  const cells=new Map()
  for(let k=0;k<g.index.count;k+=3){
    const triangle=g.index.array.subarray(k,k+3)
    assert.ok(triangle.every(i=>(q.getX(i)>=0)===(q.getX(triangle[0])>=0)))
  }
  for(let i=0;i<p.count;i++){
    if(q.getX(i)<0)continue
    const base=(b.getY(i)-q.getX(i)).toFixed(3)
    if(!cells.has(base))cells.set(base,[])
    cells.get(base).push(q.getX(i))
    near(edges.height(p.getX(i),p.getZ(i)),.009)
  }
  assert.equal(cells.size,4)
  for(const samples of cells.values()){
    near(Math.min(...samples),0)
    near(Math.max(...samples),.84)
  }
  lanes.dispose();edges.dispose()
  const fake={marked:{bikeCrossings:[{id:1,points:[[3600,3600],[3600.84,3600]],tags:{width:'2'}}]}}
  const clipped=createBikeLanes(scene,fake,null,{height:(x,z)=>x>3600.60&&z>3600.9 ? .012 : .009})
  clipped(3600,3600)
  const attr=scene.getObjectByName('Minsk cycleways 12,12').geometry.attributes.squareMetres
  for(let i=0;i<attr.count;i++)assert.equal(attr.getX(i),-1)
  clipped.dispose()
})

test('Two verified carriageways per island. No paint on the median or raised paving',()=>{
  const scene=new T.Scene(),edges=createStreetEdges(scene,map)
  const rows=Object.values(supplement.islands).flat()
  assert.equal(rows.length,11)
  for(const row of rows){
    const way=marked.zebra.find(r=>r.id===row.id)
    assert.equal(way.tags['crossing:island'],'yes')
    const [a,b]=Object.values(row.shared)
    assert.ok(a.length&&b.length&&!a.some(id=>b.includes(id)))
    assert.equal(row.groups.length,2)
    edges(...way.points[0])
    for(const group of row.groups)for(const [, ...ring] of group){
      for(const [x,z] of ring)near(edges.height(x,z),.009)
    }
  }
  edges(6095,2162)
  const marks=scene.getObjectByName('Minsk streets 20,7').getObjectByName('Minsk island zebra')
  assert.ok(marks.geometry.userData.ids.includes(132442661))
  const [p,q]=marked.zebra.find(r=>r.id===132442661).points.slice(1,3)
  for(const pt of [p,q])assert.ok(ray(...pt).intersectObject(marks).length)
  const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2
  near(edges.height(x,z),.012)
  assert.equal(ray(x,z).intersectObject(marks).length,0)
  let disposed=false
  marks.geometry.addEventListener('dispose',()=>disposed=true)
  edges(0,0)
  assert.ok(disposed)
  edges.dispose()
})

test('Canopy flight altitude and depth precision at the path and plaza triangle centres',async t=>{
  const {neighbourhood}=await import('../tools/network/stops11.js')
  const [x,z,h,a,b,k]=neighbourhood.find(r=>r[0]==='canopy-flight')[2]
  const scene=new T.Scene(),edges=createStreetEdges(scene,map,graph)
  edges(x,z)
  const eye=new T.Vector3(x,ground(x,z)+h,z),target=new T.Vector3(a,ground(a,b)+k,b)
  const camera=new T.PerspectiveCamera(55,16/9,.18,1370)
  camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld()
  function measure(clip){
    camera.near=clip;camera.updateProjectionMatrix()
    const stats=[{n:0,ties:0},{n:0,ties:0}]
    const quantize=q=>Math.round((q.z+1)*8388607.5)
    for(const obj of scene.children.filter(o=>o.name.startsWith('Minsk paths'))){
      const p=obj.geometry.attributes.position
      for(let i=0;i<p.count;i+=3){
        const v=new T.Vector3()
        for(let j=0;j<3;j++)v.add(new T.Vector3().fromBufferAttribute(p,i+j))
        v.multiplyScalar(1/3)
        const projected=v.clone().project(camera)
        if(Math.max(Math.abs(projected.x),Math.abs(projected.y))>=1)continue
        const dy=v.y-ground(v.x,v.z),type=Number(dy>.003)
        near(dy,type ? .004 : .002)
        // Both axes outside the DEM here. Intersect the same camera ray with the flat ground.
        const groundPoint=eye.clone().lerp(v,h/(h-dy))
        assert.ok(Math.abs(groundPoint.y-ground(groundPoint.x,groundPoint.z))<.00001)
        stats[type].n++
        if(quantize(groundPoint.project(camera))===quantize(projected))stats[type].ties++
      }
    }
    return stats
  }
  const base=measure(.18),flight=measure(Math.min(4,h*.05))
  assert.ok(base.every(r=>r.ties>0))
  assert.ok(flight.every(r=>r.n>0&&r.ties===0))
  t.diagnostic(JSON.stringify({base,flight}))
  edges.dispose()
})
