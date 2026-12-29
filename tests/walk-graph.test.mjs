import {test} from 'node:test'
import assert from 'node:assert/strict'
import {anchors,graph,buildGraph,segmentOK,locateOnPath,recoverRoute} from '../src/walkGraph.js'
import {trackFor,readPlan} from '../src/routePlanner.js'
import {surface,walkStep,wet,houseAt} from '../src/geo.js'
const g=graph()
for(const [a,b,len] of [[0,1,683.9134],[2,4,649.8033],[5,6,75.9939]]) for(const dir of [1,-1]){
 const from=anchors[dir===1?a:b],to=anchors[dir===1?b:a]
 test('Real visitor step, eye and OSM path '+from[0]+' → '+to[0],()=>{
 const plan=trackFor(from[0],to[0])
 assert.ok(plan.ok);assert.ok(Math.abs(plan.length-len)<.003);assert.equal(plan.nodes.at(-1),to[2]);assert.equal(plan.nodes[0],from[2])
 assert.ok(plan.edges.every(e=>!e.closed && e.kind!=='underground'));assert.ok(!plan.edges.some(e=>[53039877,28473428,109372948,25444973,281771022,1454668464].includes(e.way)))
 const t=plan.track;let p=t.sample(0),floor=surface(...p)
 for(let i=0;i<=Math.ceil(len/.15);i++){
 const d=Math.min(t.length,i*.15),q=t.sample(d),y=walkStep(...p,floor,...q);assert.notEqual(y,null,JSON.stringify(q));const pose=t.trailView(d,1,null,0)
 assert.ok(Math.abs(y-pose.floor)<.07,JSON.stringify(q));assert.deepEqual([pose.x,pose.z],q);assert.ok(!wet(...q)&&!houseAt(...q))
 p=q;floor=y
 }
 assert.equal(readPlan(new URLSearchParams('walk='+t.key))?.key,t.key)
 })
}
test('real water and building barriers; same movement predicate as visitors',()=>{
 const water=[-90,-316],house=[-400,1800];assert.ok(wet(...water));assert.ok(houseAt(...house));for(const p of [water,house]){
 assert.equal(segmentOK([p[0]-.1,p[1]],p),false);assert.equal(walkStep(p[0]-.1,p[1],surface(...p),...p),null)
 }})
test('actual closed underground, denied way and tagged barrier',()=>{
 for(const [id,why] of [[25522463,'underground'],[78407337,'denied'],[33173201,'barrier']]){
 assert.ok(g.edges.some(e=>e.way===id&&g.why(e,'walk')===why),id)}
 const p=g.route(anchors[0][2],anchors[6][2]);assert.equal(p.ok,false);assert.notEqual(p.last,anchors[6][2]);assert.ok(p.reason.includes('прерывается'))
})
test('unknown gradient never proves step-free; no fabricated dropped kerb',()=>{
 const r=g.route(anchors[0][2],anchors[1][2],'step-free');assert.equal(r.ok,false);assert.equal(r.nodes.length,1);assert.match(r.reason,/уклона/)
})
test('same projections at different levels or disjoint node IDs do not join',()=>{
 const x=-385.1,z=1759.36,ns=[[1,x,z,0,''],[2,x+.2,z,0,''],[3,x+.2,z,0,''],[4,x+.3,z,0,'']]
 for(const way of [[2,1,'sidewalk',0,0,0,[3,4]],[2,1,'bridge',1,0,0,[3,4]]]){
 const a=buildGraph({nodes:ns,ways:[[1,1,'sidewalk',0,0,0,[1,2]],way]})
 assert.equal(a.route(1,4).ok,false)
 }})
test('deviation must stop or recalculate locally, never through water/walls',()=>{
 const r=g.route(anchors[5][2],anchors[6][2]);assert.ok(locateOnPath(r.path,r.path[1]).off<1e-5)
 assert.ok(locateOnPath(r.path,[-90,-316]).off>1);assert.equal(recoverRoute(g,[-90,-316],anchors[6][2]).ok,false)
 assert.ok(recoverRoute(g,r.path.at(-2),anchors[6][2]).ok)
})
test('OSM fence crossings retain both way IDs, coordinates and barrier type',async()=>{
 const {default:d}=await import('../data/walk-graph.json',{with:{type:'json'}})
 for(const [way,left,right,barrier,type,x,z] of d.obstructed){
  const e=g.edges.find(e=>e.way===way&&e.n[0]===left&&e.m[0]===right)
  assert.ok(e&&e.fence&&Number.isFinite(x)&&Number.isFinite(z)&&barrier&&type)
  assert.ok(g.why(e,'walk'))
 }
 assert.equal(d.obstructed.length,11)
})
test('resume halfway along a real bridge edge; no teleport; share the rebuilt route',()=>{
 const base=trackFor('bridge','island'),i=base.edges.findIndex(e=>e.way===258255181&&e.length>10),e=base.edges[i]
 const p=e.aPos.map((v,k)=>(v+e.bPos[k])/2),goal=anchors.at(-1)[2]
 const r=recoverRoute(g,p,goal,'walk',base.edges)
 assert.ok(r.ok);assert.deepEqual(r.path[0],p);assert.ok(r.length<base.length)
 const t=readPlan(new URLSearchParams({walk:base.track.key,rgx:p[0],rgz:p[1]}))
 assert.ok(Math.abs(t.length-r.length)<.001);assert.deepEqual(t.path[0],p)
 assert.equal(readPlan(new URLSearchParams({walk:base.track.key,rgx:'999999',rgz:'0'})),null)
})

test('water requires the actual bridge edge, not an unrelated line below the same deck',()=>{const e=g.edges.find(e=>e.way===258255181&&e.length>30);assert.ok(e);assert.ok(segmentOK(e.aPos,e.bPos,true));assert.equal(segmentOK(e.aPos,e.bPos,false),false)})

test('clipping an OSM bridge inside the box does not turn the cut into an abutment',()=>{const n=[[1,-385,1759,0,''],[2,-385.1,1759,0,''],[3,-385.2,1759,0,'']],g=buildGraph({nodes:n,ways:[[11,1,'bridge',1,0,0,[2,3]],[12,1,'sidewalk',0,0,0,[1,2]]],bridgeEnds:[[11,500,3]]});assert.ok(!g.adj.get('2@0').some(e=>e.kind==='abutment'))})

test('Only graph itineraries that use the mapped bridge request the single plant correction',async()=>{
 const {bridgeDeckPlant,bridgeWalkWay}=await import('../src/routeDecor.js')
 const {roadHeight}=await import('../src/curbs.js')
 const [x,z,h]=[-111.88287511467934,-309.5739919692278,13.925299355760217]
 assert.equal(bridgeWalkWay,258255181)
 assert.equal(bridgeDeckPlant(x,z,h),true)
 assert.ok(surface(x,z)-roadHeight(x,z)>1.5)
 for(const plant of [[x+.04,z,h],[x,z-.04,h],[x,z,h+.08],[-115.9431416541338,-324.73557740449905,7.1794730122201145]])assert.equal(bridgeDeckPlant(...plant),false)
 assert.ok(trackFor('bridge','island').track.bridgeWalkDetail)
 assert.ok(trackFor('island','bridge').track.bridgeWalkDetail)
 assert.equal(trackFor('station','gates').track.bridgeWalkDetail,false)
 assert.equal(trackFor('town-hall','trinity').track.bridgeWalkDetail,false)
})
