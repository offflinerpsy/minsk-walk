import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {parkWalk} from '../tools/network/stops12.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {parkAnchors,splitParkSegments} from '../tools/network/parkRoute12.mjs'
const bytes=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
const before=createFootGraph(bytes)
const anchors=parkAnchors(before,parkWalk)
const after=createFootGraph(splitParkSegments(bytes,anchors))
test('Nine route endpoints split existing park paths only and preserve node numbers',()=>{
 assert.equal(after.n-before.n,9)
 assert.equal(after.m-before.m,9)
 const adjacent=new Map(anchors.map(p=>[p.node,new Set()]))
 after.pairs((a,b)=>{adjacent.get(a)?.add(b);adjacent.get(b)?.add(a)})
 for(const [i,{a,b,node,offset}] of anchors.entries()){
  assert.deepEqual(after.coord(node),parkWalk[i][2].slice(0,2))
  assert.ok(offset<=.008)
  assert.deepEqual(adjacent.get(node),new Set([a,b]))
  assert.deepEqual(after.coord(a),before.coord(a))
  assert.deepEqual(after.coord(b),before.coord(b))
 }
 assert.throws(()=>parkAnchors(before,[['elsewhere','No road',[50000,50000]]]))
 assert.throws(()=>splitParkSegments(bytes,[{...anchors[0],a:-1}]))
})
test('All 36 park pairs route in both directions with the same length',t=>{
 let total=0
 for(const u of anchors)for(const v of anchors)if(u.node<v.node){
  const route=after.route(u.node,v.node)
  assert.ok(route?.meters>0)
  assert.deepEqual(route.path[0],after.coord(u.node))
  assert.deepEqual(route.path.at(-1),after.coord(v.node))
  assert.ok(Math.abs(route.meters-after.route(v.node,u.node).meters)<1e-6)
  total++
 }
 assert.equal(total,36)
 t.diagnostic('72 directional walks on the OSM graph')
})
