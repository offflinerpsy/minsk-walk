import { measurement } from './measure.mjs'
const m=measurement(), params=new URLSearchParams(location.search), events=[], fingers=new Set()
const mode=params.get('class')||'unspecified', launch=location.search+location.hash
const canvas=document.querySelector('#world'), viewport=()=>[innerWidth,innerHeight,devicePixelRatio]
const initialSize=viewport(),mark=(kind,data={})=>events.push({kind,at:performance.now(),...data})
const bench=window.stationBench={
 input(e,dx,dy){m.input(performance.now(),e.isTrusted&&e.pointerType==='touch'&&fingers.size===1&&(dx!==0||dy!==0))},
 draw(cam,transition){m.draw(performance.now(),[cam.position.x,cam.position.y,cam.position.z,cam.rotation.x,cam.rotation.y],transition)},
 report(){return {schema:1,revision:document.querySelector('[name="bench-rev"]').content,
   class:mode,run:params.get('run')||null,launch,agent:navigator.userAgent,
   screenAtStart:initialSize,currentScreen:viewport(),timer:'completed application scene draws (not GPU presentation timestamps)',
   mode:document.body.classList.contains('live')?'webgl':!document.querySelector('#fallback').hidden?'static':'loading',
   requestedStatic:params.get('static')==='1',navigationType:performance.getEntriesByType('navigation')[0]?.type||null,
   firstDrawMs:bench.firstDraw??null,...m.get(),events:[...events]}}
}
const original=bench.draw
bench.draw=(cam,t)=>{if(bench.firstDraw==null)bench.firstDraw=performance.now();original(cam,t)}
addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')fingers.add(e.pointerId)},true)
for(const k of ['pointerup','pointercancel'])addEventListener(k,e=>fingers.delete(e.pointerId),true)
for(const name of ['webglcontextlost','webglcontextrestored'])canvas.addEventListener(name,e=>{
  mark(name,{trusted:e.isTrusted});m.invalidate(name)
},true)
document.addEventListener('visibilitychange',()=>{mark('visibility',{hidden:document.hidden});if(document.hidden)m.invalidate('hidden')})
addEventListener('resize',()=>mark('viewport',{size:viewport()}))
const box=document.createElement('details');box.id='stationBench';box.style.cssText='position:fixed;z-index:5000;right:7px;top:70px;max-width:90vw;background:#fff;color:#102825;border:1px solid #25422d;padding:4px;font:14px system-ui'
box.innerHTML='<summary>Замер №17</summary><button type="button">Сохранить JSON</button>'
box.querySelector('button').onclick=()=>{
 const data=JSON.stringify(bench.report(),null,2),url=URL.createObjectURL(new Blob([data],{type:'application/json'}))
 const a=document.createElement('a');a.download='station-'+mode+'-'+(params.get('run')||'x')+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
document.body.appendChild(box)
