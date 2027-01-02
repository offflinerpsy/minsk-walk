// SPDX-License-Identifier: MIT
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {createStreetEdges} from '../tools/network/edges11.js'
import {lampLayout} from '../tools/network/furniture11.js'
import {inventory} from '../tools/network/signals11.js'
import data from '../data/bus18.json' with {type:'json'}

const read=file=>readFileSync(new URL('../data/'+file,import.meta.url))
const json=name=>JSON.parse(read(name+'.json'))
const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const point=(r,t,d)=>[r.x+t*r.u-d*r.v,r.z+t*r.v+d*r.u]
const right=(r,x,z)=>(z-r.z)*r.u-(x-r.x)*r.v
const along=(r,x,z)=>(x-r.x)*r.u+(z-r.z)*r.v

test('ordered bus stops bracket each run, boarding and the nearest foot edge lie to the right',()=>{
  const {lines,nodes,source}=json('transit')
  assert.equal(data.sha256,source.sha256)
  assert.equal(data.runs.length,2)
  const graph=read('outdoor.bin'),count=graph.readInt32LE(0)
  for(const r of data.runs){
    const route=lines.find(q=>q.id===r.relation)
    assert.equal(route.mode,'bus')
    assert.equal(route.ref,r.ref)
    assert.ok(route.direction.startsWith(r.to))
    const n=route.stops.indexOf(r.stop)
    assert.ok(n>0&&n<route.stops.length-1)
    const positions=route.stops.slice(n-1,n+2).map(id=>{
      const {lon,lat}=nodes.find(q=>q.id===id)
      return along(r,(lon-27.557)*65700,(53.907-lat)*111300)
    })
    assert.ok(positions[0]<0&&positions[2]>r.length)
    near(positions[1],r.at)
    near(Math.hypot(r.u,r.v),1)
    assert.ok(r.length>80&&Math.min(r.at,r.length-r.at)>=32)
    assert.ok(right(r,r.px,r.pz)>r.curb)
    near(right(r,r.sx,r.sz),r.curb+1.35)
    assert.ok(r.shelter&&r.shelterGaps.walk>1.1&&r.gaps.walk>1.15)
    const w=r.walk
    const node=j=>{
      const off=8+8*graph.readInt32LE(8+8*(count+w.segment)+4*j)
      return new T.Vector2(graph.readInt32LE(off)/100,graph.readInt32LE(off+4)/100)
    }
    const p=node(0),d=node(1).sub(p),s=new T.Vector2(r.sx,r.sz)
    p.addScaledVector(d,T.MathUtils.clamp(s.clone().sub(p).dot(d)/d.lengthSq(),0,1))
    near(p.x,w.x);near(p.y,w.z);near(p.distanceTo(s),w.distance,.006)
    assert.ok(right(r,p.x,p.y)>right(r,r.sx,r.sz))
  }
})

test('12 × 2.5 m sweeps stay on rendered asphalt and the full shelter footprint sits on pavement',t=>{
  const map={...json('map-display'),edges11:json('edges11'),marked:json('crossing-stripes')}
  const edges=createStreetEdges(new T.Scene(),map,read('outdoor.bin'))
  t.after(()=>edges.dispose())
  const lamps=lampLayout(inventory(map),json('city-shell'),map)
  for(const r of data.runs){
    edges(r.sx,r.sz)
    let probes=0
    for(let a=-6;a<=r.length+6;a+=.5)for(const d of [-1.25,0,1.25]){
      near(edges.height(...point(r,a,d)),.009)
      probes++
    }
    for(let dt=-6;dt<=6;dt+=.25){
      for(const [offset,h] of [[-.03,.009],[.09,.137],[.25,.125],[.5,.125]])
        near(edges.height(...point(r,r.at+dt,r.curb+offset)),h)
    }
    const alongShelter=along(r,r.sx,r.sz)
    for(let i=-12;i<=12;i++)for(let j=-4;j<=4;j++)
      near(edges.height(...point(r,alongShelter+i*.2,r.curb+1.35+j*.2)),.125)
    const gap=Math.min(...lamps(r.sx,r.sz).map(l=>Math.hypot(l.X-r.sx,l.Z-r.sz)))
    assert.ok(gap>5)
    t.diagnostic(r.id+' road samples '+probes+', closest lamp '+gap.toFixed(2)+' m')
  }
})
