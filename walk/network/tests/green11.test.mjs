import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createGreenery} from '../tools/network/green11.js'
import {createFootGraph,measureWalk} from '../tools/network/virtual-route.mjs'
import atlas from '../data/green11.json' with {type:'json'}

const read=name=>readFileSync(new URL('../data/'+name,import.meta.url))
const graph=createFootGraph(read('outdoor.bin'))
const shell=JSON.parse(read('city-shell.json'))
const map=JSON.parse(read('map-display.json'))

test('all green11 placements clear the outdoor graph, drawn roads and surveyed trees',()=>{
  const bins=new Map(),counts=atlas.classes.map(()=>0)
  const hash=(i,j)=>i*10000+j
  let shrubs=0
  for(const [id,packed] of Object.entries(atlas.tiles)){
    const [a,b]=id.split(',').map(Number)
    const bytes=Buffer.from(packed,'base64')
    assert.equal(bytes.length%3,0)
    for(let k=0;k<bytes.length;k+=3){
      const x=a*atlas.cell+bytes[k]/2,z=b*atlas.cell+bytes[k+1]/2
      assert.ok(Math.max(Math.abs(x),Math.abs(z))>2405)
      const key=hash(Math.floor(x/15),Math.floor(z/15))
      if(!bins.has(key))bins.set(key,[])
      bins.get(key).push([x,z])
      counts[bytes[k+2]&7]++
      shrubs+=bytes[k+2]>>3
    }
  }
  assert.equal(shrubs,atlas.shrubs)
  assert.deepEqual(counts,atlas.classes.map(k=>atlas.counts[k]))
  assert.equal(atlas.sha256,shell.meta.sha256)
  function clear([x,z],[a,b],radius){
    const dx=a-x,dz=b-z,dd=dx*dx+dz*dz||1
    for(let i=Math.floor((Math.min(x,a)-radius)/15);i<=(Math.max(x,a)+radius)/15;i++)
      for(let j=Math.floor((Math.min(z,b)-radius)/15);j<=(Math.max(z,b)+radius)/15;j++){
        const bin=bins.get(hash(i,j))
        if(!bin)continue
        for(const [u,v] of bin){
          const f=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/dd))
          if((u-x-f*dx)**2+(v-z-f*dz)**2<radius*radius-1e-6)
            assert.fail('Mask violation at '+[u,v]+' near '+[x,z])
        }
      }
  }
  graph.pairs((a,b)=>clear(graph.coord(a),graph.coord(b),2.35))
  for(const [layer,r] of [['main',8.5],['road',5.2],['lane',4.2],['river',4.6]])
    for(const line of map.base[layer])for(let i=1;i<line.length;i++)clear(line[i-1],line[i],r)
  for(const tile of Object.values(JSON.parse(read('outer-trees.json')).tiles))
    for(const [,x,z] of tile)clear([x/10,z/10],[x/10,z/10],5)
  for(const tile of Object.values(shell.tiles))for(const [,,,,ring] of tile)
    for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2)
      clear([ring[j]/10,ring[j+1]/10],[ring[i]/10,ring[i+1]/10],3.6)
})

test('green11 follows R10 route and western crossing with reusable, disposable batches',()=>{
  const scene=new T.Scene()
  const update=createGreenery(scene,shell,map,read('outdoor.bin'))
  const route=graph.route(graph.nearest([5829.5,-2717.8]).id,graph.nearest([-41.9,403.15]).id)
  const walk=measureWalk(route.path),d=walk.total*.02
  const [x,z]=walk.sample(d).position
  assert.ok(Math.abs(d-148.644)<.001)
  const [a,b]=walk.sample(d-49*.35).position,[u,v]=walk.sample(d+49).position
  const angle=Math.atan2(a-u,b-v)
  function inspect(name,X,Z){
    const count=update(X,Z,1)
    let local=0,triangles=0,trees=0,shrubs=0,shadow=0
    const original=[...scene.children]
    assert.equal(update(X,Z,2),count)
    assert.ok(original.every((m,i)=>scene.children[i]===m))
    for(const m of scene.children){
      assert.ok(m.isInstancedMesh)
      triangles+=m.count*m.geometry.attributes.position.count/3
      if(m.castShadow)shadow+=m.count
      if(m.name.endsWith('shrubs'))shrubs+=m.count
      else trees+=m.count
      for(let i=0;i<m.count;i++){
        const p=m.instanceMatrix.array
        if(Math.hypot(p[16*i+12]-X,p[16*i+14]-Z)<100)local++
      }
    }
    console.log(name,{X,Z,trees,shrubs,local,shadow,triangles,batches:scene.children.length})
    assert.equal(count,trees+shrubs)
    assert.ok(local>25&&trees>2000&&shrubs>50&&shadow>100)
    assert.ok(triangles<300000&&scene.children.length<220)
  }
  inspect('walking-district',x,z)
  inspect('over-district',x+Math.sin(angle)*15.7,z+Math.cos(angle)*15.7)
  inspect('zebra-west',-7809.45,2498.15)
  assert.equal(update(0,0,3),0)
  assert.equal(scene.children.length,0)
  update(x,z,4)
  const n=scene.children.length
  let disposed=0
  for(const mesh of scene.children)mesh.addEventListener('dispose',()=>disposed++)
  update.dispose()
  assert.equal(disposed,n)
  assert.equal(scene.children.length,0)
})
