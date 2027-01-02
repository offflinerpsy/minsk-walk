import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {walkingTargets} from '../tools/network/busRoute18.mjs'
import {parkWalk} from '../tools/network/stops12.js'
import {splitParkSegments} from '../tools/network/parkRoute12.mjs'
import {accessTargets19} from '../tools/network/access19.mjs'
import {createStreetEdges} from '../tools/network/edges11.js'
import {stopObstacle} from '../tools/network/busService18.js'
import {createShelter} from '../tools/network/busStation18.js'
import info from '../data/access19.json' with {type:'json'}
import services from '../data/bus18.json' with {type:'json'}

const read=file=>readFileSync(new URL('../data/'+file,import.meta.url))
const json=name=>JSON.parse(read(name+'.json'))
const bytes=read('outdoor.bin'),graph=createFootGraph(bytes)
const {site,disconnected,nodes,edges,target}=info

test('same outbound 95, disconnected five-node Parnikovaya component stays isolated',()=>{
  const tr=json('transit'),route=tr.lines.find(r=>r.id===site.relation)
  assert.equal(tr.source.sha256,info.sha256)
  assert.equal(route.ref,'95')
  assert.equal(route.stops[route.stops.indexOf(disconnected.stop)+1],site.stop)
  assert.equal(new Set(Object.values(disconnected.isolated).flat()).size,5)
  assert.equal(disconnected.gap,41.89)
  const old=services.runs.find(r=>r.id===disconnected.id)
  assert.equal(disconnected.westEdge,old.walk.segment)
  assert.ok(old.walk.distance>57)
  for(const g of [graph,createFootGraph(read('foot-graph.bin'))]){
    assert.equal(g.nearest([old.px,old.pz],40),null)
    assert.equal(g.nearest([old.ox,old.oz],40),null)
  }
})

test('insert an interior point on the southwest leg, without a spur or an added crossing',t=>{
  const before=walkingTargets(graph,parkWalk,services.runs)
  const anchors=accessTargets19(graph,before),last=anchors.at(-1)
  assert.deepEqual(anchors.slice(0,-1),before)
  assert.ok(!anchors.some(a=>a.key==='bus-parnikovaya'))
  assert.deepEqual([last.key,last.bus,last.edge,last.offset],['bus-rail95',true,edges[1],3.6])
  assert.throws(()=>accessTargets19(graph,anchors))
  const g=createFootGraph(splitParkSegments(bytes,anchors))
  assert.equal(g.n,graph.n+anchors.length)
  assert.equal(g.m,graph.m+anchors.length)
  assert.deepEqual(g.coord(last.node),target)
  assert.deepEqual(g.coord(nodes[2]),[site.px,site.pz])
  const combined=g.route(nodes[2],last.node).meters+g.route(last.node,nodes[1]).meters
  assert.ok(Math.abs(combined-graph.route(nodes[2],nodes[1]).meters)<.001)
  for(const a of before){
    const route=g.route(a.node,last.node)
    assert.deepEqual(route.ids.slice(-3),[nodes[0],nodes[1],last.node])
    if(a.key==='park-botanical')t.diagnostic('Botanical garden → 95: '+route.meters.toFixed(2)+' m')
  }
})

test('existing graph approaches clear the standard shelter and all support feet are on pavement',t=>{
  const map={...json('map-display'),edges11:json('edges11'),marked:json('crossing-stripes')}
  const streets=createStreetEdges(new T.Scene(),map,bytes)
  const shelter=createShelter(site)
  t.after(()=>{streets.dispose();shelter.dispose()})
  streets(site.sx,site.sz)
  let count=0
  graph.pairs((a,b)=>{
    if(a!==nodes[2]&&b!==nodes[2])return
    count++
    const [x,z]=graph.coord(a),[u,v]=graph.coord(b)
    for(let i=0;i<=1000;i++){
      const X=x+(u-x)*i/1000,Z=z+(v-z)*i/1000
      assert.equal(stopObstacle(site,X,Z,null),false)
      if(a===nodes[1]||b===nodes[1])assert.ok(Math.abs(streets.height(X,Z)-.125)<.001)
    }
  })
  assert.equal(count,3)
  shelter.group.updateMatrixWorld(true)
  const m=shelter.group.getObjectByName('Shelter frame and furniture')
  const matrix=new T.Matrix4()
  let feet=0
  for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,matrix)
    if(matrix.elements[13]>.23)continue
    feet++
    for(const dx of [-.5,.5])for(const dz of [-.5,.5]){
      const q=new T.Vector3(dx,0,dz).applyMatrix4(matrix).applyMatrix4(m.matrixWorld)
      assert.ok(Math.abs(streets.height(q.x,q.z)-.125)<.001)
    }
  }
  assert.ok(feet>=7)
})
