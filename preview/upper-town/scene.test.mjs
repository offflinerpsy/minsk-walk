import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import spec from '../data/plot-upper-town.json' with {type:'json'}
import {oldTown,upperTown as t} from '../src/trail.js'
import {city,pass,walkStep,surface} from '../src/geo.js'
import {visits,readVisit,pairedView} from '../src/visitData.js'
import {toStreet,stair,deck} from '../src/manorSite.js'
test('the inherited town hall join has one exact OSM position and one geometry',()=>{
 assert.deepEqual(t.path[0],oldTown.path[0])
 assert.deepEqual(t.path[0],t.path.at(-1))
 assert.equal(city.buildings.filter(b=>b[0]===25387231).length,1)
 assert.equal((fs.readFileSync('src/blocks.js','utf8').match(/25387231, \['hall'/g)??[]).length,1)
 assert.equal(t.stops.length,8)
 assert.equal(new Set(t.stops.map(s=>s.id)).size,8)
})
test('joined OSM foot paths and repeatable camera at the same chainage both ways',()=>{
 const edges=spec.osmEdges??spec.modelEdges
 assert.equal(edges.length,t.path.length-1)
 if(spec.osmEdges) assert.ok(edges.every(e=>e.way>0 && ['footway','pedestrian','path','steps'].includes(e.kind)))
 else assert.ok(edges.every(e=>e.accessVerified===false && (e.offsetM??0)<=.27 && Number.isInteger(e.modelRoadIndex)))
 for(let i=0;i<t.marks.length-1;i++){
   const a=t.marks[i],b=t.marks[i+1];assert.ok(b>a)
   const n=Math.ceil((b-a)/.1);let last
   for(let j=0;j<=n;j++){
     const d=a+(b-a)*j/n,f=t.trailView(d,1,null,.04),r=t.trailView(d,-1,null,.04)
     assert.deepEqual([f.x,f.floor,f.z],[r.x,r.floor,r.z])
     assert.ok(Number.isFinite(f.heading)&&Number.isFinite(r.heading))
     assert.ok(pass(f.x,f.z),`blocked at ${i}/${d}: ${f.x},${f.z}`)
     if(last) {
       assert.notEqual(walkStep(last.x,last.z,last.floor,f.x,f.z),null)
       assert.notEqual(walkStep(f.x,f.z,f.floor,last.x,last.z),null)
     }
     last=f
   }
 }
})
test('five base visits and six exact gallery ids; direct cameras and assigned photographs',()=>{
 assert.deepEqual(visits.map(v=>v.id),['station','gates','red-church','town-hall','opera','freedom','gostiny-dvor','holy-spirit','mary','joseph','vankovich'])
 for(const v of visits.slice(5))for(const [a,c] of v.views.entries()){
   const seen=readVisit(new URLSearchParams({visit:v.id,angle:String(a+1)}))
   assert.deepEqual([seen.v.id,seen.angle],[v.id,a])
   if(!c.match)continue
   const i=v.photos.findIndex(p=>p.photo===c.match);assert.ok(i>=0,c.match)
   assert.equal(pairedView(v,i,a),a);assert.ok(fs.existsSync('public/'+c.match))
 }
})
test('each pair of manor treads joins, with the same 11cm vertical change in both directions',()=>{
 const l=[...stair].reverse().concat([deck])
 for(let i=1;i<l.length;i++){
   const a=l[i-1],b=l[i];assert.ok(Math.abs(a.near-b.far)<1e-9)
   const u=toStreet(0,a.near+.005),v=toStreet(0,b.far-.005),y=surface(...u),Y=surface(...v)
   assert.ok(Math.abs(Y-y-.11)<1e-8)
   assert.equal(walkStep(...u,y,...v),Y);assert.equal(walkStep(...v,Y,...u),y)
 }
})
test('gallery re-entry keeps each occurrence of Town Hall, heading and the next stop', async ctx => {
 // A route end and its start share a place ID, but not a distance or marker.
 const elements = new Map()
 const node = () => ({
   children: [], dataset: {}, style: {setProperty() {}},
   classList: {add() {}, remove() {}, toggle() {}}, setAttribute() {},
   append(child) { this.children.push(child) }, replaceChildren() { this.children.length = 0 },
 })
 const el = id => { if (!elements.has(id)) elements.set(id, node()); return elements.get(id) }
 const globals = {document: {getElementById: el, body: node(), createElement: node, querySelectorAll: () => []},
   ASSETS: {}, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}}
 for (const [key, val] of Object.entries(globals)) {
   const old = Object.getOwnPropertyDescriptor(globalThis, key)
   Object.defineProperty(globalThis, key, {value: val, configurable: true})
   ctx.after(() => { if (old) Object.defineProperty(globalThis, key, old); else delete globalThis[key] })
 }
 const {walkPanel} = await import('../src/walkPanel.js')
 const noop = () => {}, world = {walkAt: noop, reset: noop}, map = {follow: noop, update: noop, show: noop}
 const last = t.stops.length - 1
 assert.equal(t.stops[0].point.id, t.stops[last].point.id)
 for (const live of [false, true]) for (const index of [last, 0]) for (const dir of [1, -1]) {
   const trail = walkPanel({getWorld: () => live ? world : null, map, before: noop, after: noop,
     changePlace: noop, night: () => false, openPhoto: noop, openJoseph: noop, openUpperTown: noop})
   trail.start('town-hall', false, null, t)
   el('trailMarks').children[index].onclick()
   if (trail.position().dir !== dir) trail.reverse()
   const before = trail.position(), camera = trail.viewState()
   assert.deepEqual(before, {d: t.stops[index].at, dir})
   trail.leave()
   trail.start(t.stops[index].point.id, dir === -1, before.d, t, camera, true)
   ctx.diagnostic(JSON.stringify({rendererDouble:live ? "world" : "static", marker:index+1, before, after:trail.position()}))
   assert.deepEqual(trail.position(), before)
   assert.deepEqual(trail.viewState(), camera)
   assert.equal(Number(el('trailBar').value), before.d)
   assert.equal(el('trailStage').textContent, `Остановка ${index+1} из ${last+1}`)
   const inward = index === 0 ? 1 : -1
   const stepButton = el(dir === inward ? 'trailNext' : 'trailPrev')
   assert.equal(stepButton.disabled, false)
   stepButton.onclick()
   assert.deepEqual(trail.position(), {d:t.stops[index+inward].at,dir})
   trail.leave()
 }
})
