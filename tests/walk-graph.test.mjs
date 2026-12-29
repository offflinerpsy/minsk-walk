import {test} from 'node:test'
import assert from 'node:assert/strict'
import {anchors,graph,buildGraph,segmentOK,locateOnPath,recoverRoute} from '../src/walkGraph.js'
import {trackFor,readPlan,canContinue,continuePlan} from '../src/routePlanner.js'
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
test('legacy coordinate links migrate onto the same full route without advertising a fake stop',()=>{
 const base=trackFor('bridge','island'),p=base.track.sample(25)
 assert.deepEqual(p,[-94.88802703503009,-304.5928598346157])
 const old=new URLSearchParams({walk:base.track.key,rgx:p[0],rgz:p[1]})
 const t=readPlan(old)
 assert.equal(t.startMetres,25)
 assert.deepEqual(t.path,base.track.path);assert.deepEqual(t.sample(t.startMetres),p)
 assert.equal(t.stops[0].id,'bridge');assert.equal(t.stops[0].at,0)
 assert.equal(t.ahead(t.startMetres,1).id,'island')
 assert.equal(t.staticPhoto(t.ahead(t.startMetres,1),false),'street/island.jpg')
 old.set('metres','3.5');assert.equal(readPlan(old)?.startMetres,28.5)
 old.delete('metres');old.set('walk','plan-station--island');assert.equal(readPlan(old),null)
 old.set('walk',base.track.key);old.set('rgx','999999');assert.equal(readPlan(old),null)
 old.delete('rgx');assert.equal(readPlan(old),null)
})

for(const [from,to,d,other] of [
 ['station','gates',25,'bridge'],
 ['town-hall','trinity',25,'holy-spirit'],
 ['bridge','island',25,'station'],
]) test('Keep route/photo/camera and reject start or mode changes in '+from+' → '+to,()=>{
 const base=trackFor(from,to),expected=base.track.sample(d),previous=base.track.planner
 const same=continuePlan(previous,from,to,'walk',expected)
 assert.ok(same.ok)
 assert.ok(Math.abs(same.resumeMetres-d)<1e-10)
 assert.equal(same.track.stops[0].id,from);assert.equal(same.track.stops.at(-1).id,to)
 assert.deepEqual(same.track.path,base.track.path)
 const next=readPlan(new URLSearchParams({walk:same.track.key,metres:same.resumeMetres}))
 assert.deepEqual(next.trailView(next.startMetres,1,null,0),same.track.trailView(same.resumeMetres,1,null,0))
 assert.equal(canContinue(previous,other,to,'walk'),false)
 assert.equal(continuePlan(previous,other,to,'walk',expected).ok,false)
 assert.equal(continuePlan(previous,from,to,'step-free',expected).ok,false)
 assert.equal(continuePlan(previous,from,to,'walk',[expected[0]+200,expected[1]]).ok,false)
})

test('Canonical graph link accepts exact along-line progress and rejects partial or out-of-range coordinates',()=>{
 const params=new URLSearchParams({walk:'plan-bridge--island',metres:'0.526125723544'})
 assert.equal(readPlan(params).startMetres,.526125723544)
 for(const s of ['','Infinity','NaN','0x10','-1','200','10x']){
   params.set('metres',s);assert.equal(readPlan(params),null)
 }
 params.set('metres','25');params.set('rgx','');params.set('rgz','0');assert.equal(readPlan(params),null)
 params.delete('rgx');params.delete('rgz');params.set('rgmode','bogus');assert.equal(readPlan(params),null)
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
