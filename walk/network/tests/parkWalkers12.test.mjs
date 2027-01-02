import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {ground} from '../../src/geo.js'
import {parkWalk} from '../tools/network/stops12.js'
import {inventory} from '../tools/network/signals11.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {createDistrictWalkers,parkRoutes} from '../tools/network/districtWalkers11.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {blocksPark} from '../tools/network/park12.js'
import paths from '../data/parkPaths12.json' with {type:'json'}
import display from '../data/map-display.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}
import edges11 from '../data/edges11.json' with {type:'json'}
const map={...display,marked,edges11}
const data=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
const inv=inventory(map)
const groups=parkRoutes(map,data,inv)
const point=(mesh,i,dy=0)=>{
  const m=new T.Matrix4()
  mesh.getMatrixAt(i,m)
  assert.ok(m.elements.every(Number.isFinite))
  return new T.Vector3(0,dy,0).applyMatrix4(m)
}

test('Park visitors use disjoint sections of verified outdoor edges with space beside the carriageway',t=>{
  assert.equal(createHash('sha256').update(data).digest('hex'),paths.graph)
  const graph=createFootGraph(data),pairs=new Set()
  graph.pairs((a,b)=>pairs.add(a*graph.n+b))
  const featured=groups.filter(g=>g.cast)
  assert.equal(featured.length,9)
  assert.ok(groups.length>800)
  let paired=0,runners=0
  for(let i=0;i<groups.length;i++){
    const {a,b,cx,cz,actors,length}=groups[i]
    assert.ok(pairs.has(a*graph.n+b))
    const [x,z]=graph.coord(a),[X,Z]=graph.coord(b)
    const d=Math.hypot(X-x,Z-z),u=(X-x)/d,v=(Z-z)/d
    assert.ok(Math.abs((cz-z)*u-(cx-x)*v)<1e-6)
    const mid=(cx-x)*u+(cz-z)*v
    assert.ok(mid>=length/2+.99&&mid+length/2<=d-.99)
    for(let j=0;j<i;j++)
      assert.ok((groups[j].cx-cx)**2+(groups[j].cz-cz)**2>=57**2)
    if(actors.length===2){
      paired++
      const [p,q]=actors
      assert.equal(p.speed,q.speed);assert.equal(p.offset,q.offset)
      assert.notEqual(p.coat,q.coat);assert.notEqual(p.style,q.style)
      assert.ok(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-.89)<1e-6)
    }
    for(const r of actors){
      if(r.runner)runners++
      assert.ok(!blocksPark(r.x,r.z,r.x+length*r.dx,r.z+length*r.dz))
      for(let j=0;j<=Math.ceil(length);j++){
        const k=length*j/Math.ceil(length)
        assert.ok(!inv.paved(r.x+r.dx*k,r.z+r.dz*k,3))
      }
    }
  }
  assert.ok(runners>100&&paired>200)
  t.diagnostic(JSON.stringify({groups:groups.length,paired,runners}))
})

test('River or lake over a featured path removes that whole group',()=>{
  const {a,b,cx:x,cz:z}=groups.find(g=>g.cast==='runner')
  const band=[[x-4,z-4],[x+4,z-4],[x+4,z+4],[x-4,z+4]]
  for(const base of [{river:[[[x-3,z],[x+3,z]]]},{lake:[band]}]){
    const candidates=parkRoutes({base},data,inv,true)
    assert.equal(candidates.find(g=>g.a===a&&g.b===b&&g.cast).check(),false)
  }
})

test('Nine park views, visible torsos, actual pavement contact and deterministic reduced motion',t=>{
  const scene=new T.Scene(),edges=createStreetEdges(new T.Scene(),map,data)
  const update=createDistrictWalkers(scene,edges,map,data.toString('base64'),inv)
  const cam=new T.PerspectiveCamera(55,1.5,.18,1370)
  const stats={}
  for(const [id,,[x,z,h,a,b,k]] of parkWalk){
    edges(x,z)
    cam.position.set(x,ground(x,z)+h,z)
    cam.lookAt(a,ground(a,b)+k,b);cam.updateMatrixWorld(true)
    let first
    stats[id]=[]
    for(const t of [0,4.2,0]){
      const count=update(x,z,t)
      assert.ok(count>0&&count<=12)
      const torso=scene.getObjectByName('District walker jacket')
      const shoes=scene.getObjectByName('District walker shoe')
      let visible=0
      assert.equal(torso.count,count);assert.equal(shoes.count,count*2)
      for(let i=0;i<torso.count;i++){
        const p=point(torso,i,.29)
        assert.ok(Math.hypot(p.x-x,p.z-z)<100.1)
        p.project(cam)
        if(Math.abs(p.x)<.966&&Math.abs(p.y)<.94&&Math.abs(p.z)<1)visible++
      }
      for(let i=0;i<shoes.count;i++){
        const p=point(shoes,i)
        assert.ok(Math.abs(edges.height(p.x,p.z)-.004)<.0003,id+' shoe at '+[p.x,p.z])
      }
      const pose=torso.instanceMatrix.array.slice(0,16*count)
      assert.ok(visible>0,id+' at '+t)
      if(!first)first=pose
      else if(!t)assert.deepEqual(pose,first)
      else assert.notDeepEqual(pose,first)
      stats[id].push(visible)
    }
  }
  assert.equal(update(0,0),0)
  assert.ok(scene.children.every(m=>!m.visible))
  edges.dispose();update.dispose();update.dispose()
  assert.equal(scene.children.length,0)
  t.diagnostic(JSON.stringify(stats))
})

test('Steady running and walking advance the torso while each supporting sole holds position',()=>{
  for(const id of ['south-park','october-park']){
    const [x,z]=parkWalk.find(r=>r[0]===id)[2]
    const scene=new T.Scene(),update=createDistrictWalkers(scene,{height:()=>.004},map,data,inv)
    const running=id==='south-park'
    let start,last,previous=[],pinned=[0,0],high=0
    for(let frame=0;frame<=100;frame++){
      update(x,z,frame*.02)
      const belt=scene.getObjectByName('District walker waistband')
      const shoe=scene.getObjectByName('District walker shoe')
      last=point(belt,0);start??=last
      if(!running){
        const partner=point(belt,1)
        assert.ok(Math.abs(Math.hypot(last.x-partner.x,last.z-partner.z)-.89)<.002)
      }
      for(let j=0;j<2;j++){
        const sole=point(shoe,j,-.083)
        const lift=sole.y-ground(sole.x,sole.z)-.004
        high=Math.max(high,lift)
        if(lift<.001&&previous[j]&&sole.distanceTo(previous[j])<.001)pinned[j]++
        previous[j]=lift<.001?sole:null
      }
    }
    const speed=Math.hypot(last.x-start.x,last.z-start.z)/2
    assert.ok(running?speed>2.4:speed>1&&speed<1.4,id+' speed '+speed)
    assert.ok(running?high>.23:high<.13,id+' lift '+high)
    assert.ok(pinned.every(n=>n>20),id+' contact '+pinned)
    update.dispose()
  }
})

test('Real scene uses base64 graph and a lazy signal inventory for all nine parks',()=>{
 let calls=0
 const api=createDistrictWalkers(new T.Scene(),{height:()=>.004},map,data.toString('base64'),()=>{calls++;return inv})
 assert.equal(api(0,0,4.2),0)
 assert.equal(calls,0)
 for(const [name,,[x,z]] of parkWalk)assert.ok(api(x,z,4.2)>0,name)
 assert.equal(calls,1)
 api.dispose()
})
