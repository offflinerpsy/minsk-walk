import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground,R} from '../../src/geo.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {parkWalk} from '../tools/network/stops12.js'
import atlas from '../data/parkPaths12.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}

const bytes=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
const graph=createFootGraph(bytes)

test('park surface records match unique outdoor segments and exclude cycle ways and crossings',()=>{
  assert.equal(atlas.sha256,marked.source.sha256)
  assert.equal(atlas.graph,createHash('sha256').update(bytes).digest('hex'))
  assert.equal(graph.n,atlas.nodes)
  assert.equal(graph.m,atlas.edges)
  const avoid=new Set(['bikePaths','bikeCrossings','bikeDesignatedCrossings','bikeTracks','bikeLanes','zebra','unmarked']
    .flatMap(k=>marked[k].map(r=>r.id)))
  const pairs=new Set()
  graph.pairs((a,b)=>pairs.add(a*graph.n+b))
  let count=0,partial=0
  for(const [tag,ways] of Object.entries(atlas.ways)){
    let distance=0
    for(const [id,...items] of ways){
      assert.ok(!avoid.has(id))
      for(const item of items){
        const [key,...ranges]=Array.isArray(item)?item:[item]
        assert.ok(pairs.delete(key),'duplicate or missing edge '+key)
        const [x,z]=graph.coord(Math.floor(key/graph.n)),[u,v]=graph.coord(key%graph.n)
        const len=Math.hypot(x-u,z-v)
        assert.ok(Math.max(Math.abs(x),Math.abs(z))>R)
        assert.ok(Math.max(Math.abs(u),Math.abs(v))>R)
        if(!ranges.length)distance+=len
        else{
          partial++
          assert.equal(ranges.length%2,0)
          for(let i=0;i<ranges.length;i+=2){
            const lo=ranges[i]/100,hi=ranges[i+1]===-1?Math.floor(len*100)/100:ranges[i+1]/100
            assert.ok(lo>=0&&hi>lo&&hi<=len+.001)
            if(i)assert.ok(ranges[i]>ranges[i-1])
            distance+=hi-lo
          }
        }
        count++
      }
    }
    assert.ok(Math.abs(distance-atlas.metres[tag])<.04,tag+' '+distance)
  }
  assert.ok(count>5000&&partial>500)
})

test('Tivali changes finish at park edge, Loshitsa uses compacted earth, other walk views retain paving',()=>{
  const scene=new T.Scene(),update=createStreetEdges(scene,{},bytes)
  function sample(x,z){
    update(x,z)
    const mesh=scene.getObjectByName('Minsk paths '+Math.floor(x/300)+','+Math.floor(z/300))
    const ray=new T.Raycaster(new T.Vector3(x,ground(x,z)+1,z),new T.Vector3(0,-1,0))
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit)
    assert.ok(Math.abs(hit.distance-.996)<.0002)
    const {finish}=mesh.geometry.attributes
    assert.equal(finish.getX(hit.face.a),finish.getX(hit.face.c))
    return finish.getX(hit.face.a)
  }
  for(const [id,,[x,z]] of parkWalk)
    assert.equal(sample(x,z),id==='loshitsa'?4:id==='tivali'?5:2,id)
  const surface=t=>sample(-5852.44-20.56*t,-598.75+50.27*t)
  assert.equal(surface(.26),5)
  assert.equal(surface(.6),2)
  const mesh=scene.getObjectByName('Minsk paths -20,-2')
  const shader={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader,vertexShader:T.ShaderLib.lambert.vertexShader}
  mesh.material.onBeforeCompile(shader)
  assert.ok(shader.fragmentShader.includes('float shoulder='))
  for(const name of ['power12','puddleEnabled12','mwsAsphaltColor','mwsSlabColor'])assert.ok(shader.uniforms[name],name)
  update.dispose()
  assert.equal(scene.children.length,0)
})
