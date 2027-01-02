import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createFootGraph,approachXY,measureWalk} from '../tools/network/virtual-route.mjs'
import {walkingTargets} from '../tools/network/busRoute18.mjs'
import {accessTargets19} from '../tools/network/access19.mjs'
import {splitParkSegments} from '../tools/network/parkRoute12.mjs'
import {parkWalk} from '../tools/network/stops12.js'
import {cityWalkPresets,joinCityWalk,reverseCityWalk} from '../tools/network/cityWalk20.mjs'
const read=file=>readFileSync(new URL('../data/'+file,import.meta.url))
const bytes=read('outdoor.bin'),g=createFootGraph(bytes)
const graph=createFootGraph(splitParkSegments(bytes,accessTargets19(g,walkingTargets(g,parkWalk,JSON.parse(read('bus18.json')).runs))))
const places=JSON.parse(read('walks.json')).places
const anchors=new Map(places.map(p=>{
 const xy=[(p.lon-27.557)*65700,(53.907-p.lat)*111300]
 const anchor=graph.nearest(approachXY({...p,xy}))
 assert.ok(anchor&&anchor.offset<1,p.id)
 return [p.id,{id:anchor.id,key:p.id,title:p.title}]
}))
test('All 25 places have separate approaches. Tours follow actual walking edges in both directions',t=>{
 const routes=cityWalkPresets()
 const links=new Set(),n=graph.n
 graph.pairs((a,b)=>links.add(Math.min(a,b)*n+Math.max(a,b)))
 assert.deepEqual(new Set(routes.at(-1)[2]),new Set(anchors.keys()))
 assert.equal(routes.at(-1)[2].length,25)
 assert.equal(new Set(Array.from(anchors.values(),a=>a.id)).size,25)
 for(const [,label,keys] of routes){
  const walk=joinCityWalk(graph,keys.map(k=>anchors.get(k)))
  assert.ok(walk,label)
  t.diagnostic([label,keys.length,walk.meters.toFixed(2),walk.ids.length].join(' / '))
  for(const track of [walk,reverseCityWalk(walk)]){
   const trace=measureWalk(track.path)
   assert.ok(Math.abs(trace.total-track.meters)<.0001)
   for(const {xy,index,at,id} of track.stops){
    assert.equal(track.ids[index],id)
    const p=trace.sample(at).position
    assert.ok(Math.hypot(p[0]-xy[0],p[1]-xy[1])<.001)
   }
   for(let i=1;i<track.ids.length;i++){
    const a=track.ids[i-1],b=track.ids[i]
    assert.ok(links.has(Math.min(a,b)*n+Math.max(a,b)))
   }
  }
  assert.deepEqual(reverseCityWalk(reverseCityWalk(walk)).ids,walk.ids)
 }
})
test('Missing, duplicate and disconnected stops do not create straight shortcuts',()=>{
 const targets=Array.from(anchors.values())
 assert.equal(joinCityWalk(graph,[targets[0],undefined,targets[1]]),null)
 assert.equal(joinCityWalk(graph,[targets[0],targets[0]]),null)
 assert.equal(joinCityWalk({...graph,route:()=>null},targets.slice(0,2)),null)
})
