import test from 'node:test'
import assert from 'node:assert/strict'
import {atlas} from '../src/atlas.js'
import {crossingWalk,oldTown} from '../src/trail.js'
import {points} from '../src/geo.js'

// Directly exercise the actual atlas handlers, with a no-op drawing surface.
// The companion Chromium receipt uses real pointer capture and compatibility clicks.
function fakeDocument(w,h){
 const gradient={addColorStop(){}}
 const make=(tag='div')=>{
  const node={tag,children:[],style:{},dataset:{},hidden:false,attrs:{},capture:null,
   classList:{toggle(k,value){this[k]=value}},
   append(b){b.parent=this;this.children.push(b)},
   remove(){this.parent.children=this.parent.children.filter(b=>b!==this)},
   setAttribute(k,v){this.attrs[k]=v},
   querySelector(k){return this[k]??=(make())},
   setPointerCapture(id){this.capture=id},
   hasPointerCapture(id){return this.capture===id},
   releasePointerCapture(id){assert.equal(this.capture,id);this.capture=null;this.onlostpointercapture?.({pointerId:id})}
  }
  const ctx=new Proxy({canvas:node,measureText:txt=>({width:txt.length*7}),createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(obj,k)=>obj[k]??(()=>{})})
  node.getContext=()=>ctx
  return node
 }
 const byId=Object.fromEntries(['bigmap','atlas','labels','compass','atlasTop','closeMap','map','mini','in','out','home'].map(k=>[k,make(k)]))
 byId.atlas.hidden=true
 const prior=Object.fromEntries(['document','innerWidth','innerHeight','devicePixelRatio','addEventListener'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
 for(const [k,v] of Object.entries({document:{createElement:make,getElementById:id=>byId[id]},innerWidth:w,innerHeight:h,devicePixelRatio:1,addEventListener(){}}))Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true})
 return {...byId,restore(){for(const [k,v]of Object.entries(prior)){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}}}
}
const getLabelPos=b=>[parseFloat(b.style.left),parseFloat(b.style.top)+6]
const evt=(clientX,clientY,opts={})=>({clientX,clientY,isPrimary:true,pointerId:1,pointerType:'mouse',button:0,buttons:1,...opts})
function withAtlas(w,h,use){
 const dom=fakeDocument(w,h),selected=[]
 try{
  const instance=atlas(p=>selected.push(p),(...xy)=>selected.push(xy));let d=0
  const run={track:crossingWalk,position:()=>({d,dir:1}),visit:s=>{d=s.at;selected.push(s)}}
  instance.follow(run)
  use(dom,instance,selected,run)
 }finally{dom.restore()}
}
const tap=(canvas,x,y,type='mouse')=>{
 canvas.onpointerdown(evt(x,y,{pointerType:type}))
 canvas.onpointerup(evt(x,y,{pointerType:type,buttons:0}))
 canvas.releasePointerCapture(1)
 canvas.onclick(evt(Math.floor(x),Math.floor(y),{pointerType:type,buttons:0}))
}
for(const [w,h] of [[1350,875],[390,844]])test('crossing map '+w+': repeated stops remain independent; each reopen clears pointer state',()=>withAtlas(w,h,(dom,map,selected)=>{
 const canvas=dom.bigmap
 const route=()=>dom.labels.children.filter(b=>b.dataset.trailStop)
 map.show();assert.equal(dom.atlas.classList.repeatedStops,true);assert.equal(route().length,5);assert.equal(new Set(route().map(b=>b.attrs['aria-label'])).size,5)
 assert.equal(dom.labels.children.filter(b=>!b.hidden).length,5)
 const fixed=route().map(getLabelPos)
 const type=w===390?'touch':'mouse'
 for(const order of [[4,5,3,2,1],[5,3,2,1,4]])for(const i of order){
  map.show()
  canvas.onpointermove(evt(...fixed[i-1],{buttons:0,pointerType:type}))
  assert.deepEqual(route().map(getLabelPos),fixed)
  tap(canvas,...fixed[i-1],type)
  assert.equal(dom.atlas.hidden,true)
  assert.equal(selected.at(-1),crossingWalk.stops[i-1])
 }
 for(let i=0;i<5;i++){map.show();route()[i].onclick();assert.equal(selected.at(-1),crossingWalk.stops[i])}
}))
test('map capture: pan, excursion out and back, cancel, lost capture, hide/show, foreign pointer and normal city selection',()=>withAtlas(1350,875,(dom,map,selected)=>{
 const c=dom.bigmap,route=()=>dom.labels.children.filter(b=>b.dataset.trailStop)
 map.show();const saved=route().map(getLabelPos),start=saved[3]
 c.onpointerdown(evt(...start));c.onpointermove(evt(start[0]+28,start[1]-35))
 const offset=route().map(getLabelPos);assert.ok(offset.every((p,i)=>Math.abs(p[0]-saved[i][0]-28)<1e-8&&Math.abs(p[1]-saved[i][1]+35)<1e-8))
 c.onpointermove(evt(...start));c.onpointerup(evt(...start,{buttons:0}));c.releasePointerCapture(1);c.onclick(evt(...start,{buttons:0}))
 assert.equal(dom.atlas.hidden,false);assert.equal(selected.length,0);assert.deepEqual(route().map(getLabelPos),saved)
 c.onpointerdown(evt(...start));c.onpointermove(evt(start[0]+99,start[1],{pointerId:2}));assert.deepEqual(route().map(getLabelPos),saved)
 c.onpointercancel(evt(...start,{buttons:0}));c.onpointermove(evt(start[0]+99,start[1],{buttons:0}));assert.deepEqual(route().map(getLabelPos),saved)
 c.onpointerdown(evt(...start));c.releasePointerCapture(1);c.onpointermove(evt(start[0]+99,start[1],{buttons:0}));assert.deepEqual(route().map(getLabelPos),saved)
 c.onpointerdown(evt(...start));c.onpointermove(evt(start[0]+39,start[1]));map.hide();map.show();assert.deepEqual(route().map(getLabelPos),saved)
 c.onpointermove(evt(start[0]-90,start[1]+100,{buttons:0}));assert.deepEqual(route().map(getLabelPos),saved)
 tap(c,...start);assert.equal(selected.at(-1),crossingWalk.stops[3])
 // Unique-point old-town map and general-city map retain their existing labels.
 let current=0;map.follow({track:oldTown,position:()=>({d:current,dir:1}),visit:s=>{current=s.at;selected.push(s)}})
 map.show();assert.equal(dom.atlas.classList.repeatedStops,false);assert.equal(route().length,0);const regular=dom.labels.children.find(b=>!b.hidden);assert.ok(regular);regular.onclick();assert.equal(selected.at(-1).id,oldTown.stops.find(s=>s.point.title===regular.title)?.id)
 map.follow(null);map.show();assert.equal(route().length,0);const city=dom.labels.children.find(b=>!b.hidden);assert.ok(city);city.onclick();assert.equal(selected.at(-1),points.find(p=>p.title===city.title))
}))
