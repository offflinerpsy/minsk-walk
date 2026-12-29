import {spawn} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
const [chrome,build,w,h,mode,out,baseline]=process.argv.slice(2)
const width=+w,height=+h,group=baseline!=='base', matched=baseline==='matched', controlsOnly=baseline==='mobile-controls'
if(!width||!height||!['webgl','static'].includes(mode)||!fs.existsSync(build))throw Error('arguments: chromium exact-build W H static|webgl output [base]')
fs.mkdirSync(out,{recursive:true})
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'mw85-qa-'))
const mesa=mode==='webgl'&&process.env.MW85_GL==='mesa'
const glFlags=mesa?['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan','--disable-gpu-watchdog']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
const b=spawn(chrome,[...(process.env.MW85_HEADLESS==='1'?['--headless=new']:[]),'--no-first-run','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-extensions','--remote-debugging-port=0','--mute-audio','--user-data-dir='+profile,
 '--window-size='+w+','+h,...(mode==='webgl'?glFlags:['--disable-webgl']),'about:blank'],{stdio:['ignore','ignore','ignore'],env:mesa?{...process.env,LIBGL_ALWAYS_SOFTWARE:'1',GALLIUM_DRIVER:'llvmpipe',EGL_PLATFORM:'surfaceless',LP_NUM_THREADS:'3'}:process.env})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const assert=(x,msg)=>{if(!x)throw Error(msg)}
let ws,serial=0,pending=new Map(),errors=[],logs=[],skippedNet=[],stats={profile:[width,height],mode,renderer:mode==='webgl'?(mesa?'Mesa llvmpipe':'SwiftShader'):null}
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}))})
const js=async(expression)=>{const v=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result?.value}
const wait=async(expr,time=30e3)=>{const t=Date.now()+time;while(Date.now()<t){if(await js(expr))return;await sleep(115)}throw Error('not observed: '+expr)}
const c=sel=>js(`document.querySelector(${JSON.stringify(sel)}).click()`)
const oneFrame=()=>js('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
const scr=async(name)=>{const s=await send('Page.captureScreenshot',{format:'jpeg',quality:80});fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(s.data,'base64'))}
const navigate=async(s)=>{
 await send('Page.navigate',{url:pathToFileURL(path.resolve(build)).href+s})
 await wait("document.readyState==='complete'&&document.getElementById('world')",45000)
}
try{
 for(let i=0;i<100&&!fs.existsSync(path.join(profile,'DevToolsActivePort'));i++)await sleep(100)
 const port=+fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 ws=new WebSocket(pages.find(e=>e.type==='page').webSocketDebuggerUrl)
 await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject})
 ws.onmessage=e=>{
  const m=JSON.parse(e.data)
  if(m.id&&pending.has(m.id)){
   const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)
  }
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)
  if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')logs.push(m.params.args)
  if(m.method==='Network.requestWillBeSent'&&/^https?/.test(m.params.request.url))skippedNet.push(m.params.request.url)
 }
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable')
 await send('Network.setBlockedURLs',{urls:['http://*','https://*']})
 await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500})
 if(width<500)await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})
 const t=Date.now()
 if(controlsOnly){
  await navigate('?previewStats=1&walk=preview-station-gum#station-stop-preview')
  await wait("document.body.classList.contains('live')&&!!window.__stationGumStats&&!document.getElementById('transitHUD').hidden",90000)
  const boxes=await js("({button:document.getElementById('transitHUD').getBoundingClientRect().toJSON(),route:document.getElementById('trailPanel').getBoundingClientRect().toJSON()})")
  assert(boxes.button.bottom<boxes.route.top&&boxes.button.left>=0&&boxes.button.right<=width,'boarding HUD obscures route')
  stats.firstControlsMs=Date.now()-t;stats.boxes=boxes
  await c('#transitQueue');await wait("document.getElementById('transitHUD').dataset.queue==='0'")
  await c('#transitQueue');await wait("document.getElementById('transitHUD').dataset.queue==='6'")
  await scr('bus-controls-clear-'+width)
  stats.frameMs=await js(`new Promise(resolve=>{
    const xs=[];let prev
    const cb=t=>{if(prev)xs.push(t-prev);prev=t;if(xs.length>=5)resolve(xs);else requestAnimationFrame(cb)}
    requestAnimationFrame(cb)
  })`)
  stats.liveCounters=await js("window.__stationGumStats??null")
 }else if(baseline==='gum-details'){
  await navigate('?previewStats=1&walk=preview-station-gum#station')
  await wait("!document.getElementById('trailPanel').hidden",90000)
  if(mode==='webgl')await wait("document.body.classList.contains('live')&&!!window.__stationGumStats",120000)
  else assert(!await js("document.body.classList.contains('live')"),'unexpected WebGL')
  assert(await js("[innerWidth,innerHeight].join('x')")===[w,h].join('x'),'wrong viewport')
  const state=()=>js("({hash:location.hash,dir:new URLSearchParams(location.search).get('back')==='1'?-1:1,metres:+document.getElementById('trailBar').value,camera:window.__stationGumStats?.camera??null})")
  await c('#trailMarks button:nth-child(6)');await oneFrame()
  stats.comparisons=[]; stats.frameMs=[]
  const photos=[
   [5,'Перед входом','51c4d569dd8d202ec65f2fb4a04d9a77a76f6249522136ea2a7e4f33bd7eaa01',991,1000,'Svetlov Artem','CC BY 3.0','Увеличенный фрагмент: три арки видны под углом, часть порога закрывают прохожие.'],
   [6,'Взгляд вверх: круглые окна','d9024373a4c8b5675c508173b3b0e8867ae178cac648a389ea5c82edef14ddc9',940,605,'Homoatrox','CC BY-SA 3.0','Фрагмент верхнего яруса: круглый проём, фигурное обрамление и выступы карниза.']
  ]
  for(const [angle,title,sha,pw,ph,credit,lic,caption] of photos){
   if(angle===6){await c('#trailReverse');await oneFrame()}
   const before=await state();assert(before.hash==='#gum'&&Math.abs(before.metres-3534.405)<.001,'not at last route stop')
   await c('#trailPhoto');await wait("!!document.getElementById('openVisit')");await c('#openVisit')
   await wait("location.search.includes('visit=gum')");await c('[data-camera="'+(angle-1)+'"]')
   await wait("document.querySelector('#vTitle').textContent==="+JSON.stringify(title))
   await c('#vPair');await wait("!!document.getElementById('vCredit')&&!document.getElementById('vImage').hidden")
   const receipt=await js(`(async()=>{const i=document.getElementById('vImage');await i.decode();const uri=i.currentSrc||i.src;
    if(!uri.startsWith('data:image/jpeg;base64,'))throw Error('crop is not an embedded JPEG');
    const bytes=Uint8Array.from(atob(uri.slice(uri.indexOf(',')+1)),x=>x.charCodeAt(0)), hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    return {srcKind:'data:image/jpeg;base64',w:i.naturalWidth,h:i.naturalHeight,bytes:bytes.length,sha:Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''),alt:i.alt,caption:document.getElementById('vCredit').innerText,links:[...document.querySelectorAll('#vCredit a')].map(a=>[a.textContent,a.href])}})()`)
   assert(receipt.sha===sha&&receipt.w===pw&&receipt.h===ph,'decoded crop does not match accepted photograph')
   assert(receipt.alt===caption&&receipt.caption.includes(caption)&&receipt.caption.includes(credit)&&receipt.caption.includes(lic)&&receipt.caption.includes('Фрагмент оригинала'),'incorrect crop caption or credit')
   await scr('gum-crop-'+angle+'-'+mode+'-'+width)
   await c('#vReturn');await wait("document.querySelector('#vTitle').textContent==="+JSON.stringify(title))
   assert(await js("new URLSearchParams(location.search).get('angle')")===String(angle),'wrong restored comparison angle')
   await c('#vClose');await wait("!document.querySelector('#trailPanel').hidden");await oneFrame()
   const after=await state()
   assert(after.dir===before.dir&&after.hash===before.hash&&after.metres===before.metres,'route return drift')
   const drift=before.camera&&after.camera?Math.max(...after.camera.map((v,j)=>Math.abs(v-before.camera[j]))):null
   assert(mode==='static'?drift===null:drift!==null&&drift<.025,'incorrect live/static camera or drift')
   stats.comparisons.push({angle,title,before,photo:receipt,after,drift})
  }
  assert(stats.comparisons[0].before.dir!==stats.comparisons[1].before.dir,'second test must exercise reversed direction')
 }else if(matched){
  await navigate('?previewStats=1&visit=station&angle=2')
  await wait("document.getElementById('vCounter')?.textContent.includes('02 /')",90000)
  if(mode==='webgl')await wait("window.__stationGumStats?.frames>=4",90000)
  stats.firstControlsMs=Date.now()-t
  stats.frameMs=await js(`new Promise(resolve=>{
    const xs=[];let prev
    const cb=t=>{if(prev)xs.push(t-prev);prev=t;if(xs.length>=30)resolve(xs);else requestAnimationFrame(cb)}
    requestAnimationFrame(cb)
  })`)
  stats.identicalLocation='station angle2';stats.liveCounters=await js("window.__stationGumStats??null")
  if(mode==='webgl')assert(await js("document.body.classList.contains('live')&&!!window.__stationGumStats"),'WebGL context lost')
 }else if(!group){
  await navigate('?walk=avenue#independence')
  await wait("!document.getElementById('trailPanel').hidden",60000)
  stats.firstControlsMs=Date.now()-t
  const base=await js(`new Promise(resolve=>{
    const xs=[];let prev
    const cb=t=>{if(prev)xs.push(t-prev);prev=t;if(xs.length>=40)resolve(xs);else requestAnimationFrame(cb)}
    requestAnimationFrame(cb)
  })`)
  stats.frameMs=base
 }else{
  await navigate('?previewStats=1&walk=preview-station-gum#station')
  await wait("!document.getElementById('trailPanel').hidden",90000)
  if(mode==='webgl')await wait("document.body.classList.contains('live')&&!!window.__stationGumStats",90000)
  assert(await js("[innerWidth,innerHeight].join('x')")===[w,h].join('x'),'wrong profile')
  stats.firstControlsMs=Date.now()-t
  const S=()=>js("({hash:location.hash,back:new URLSearchParams(location.search).get('back'),title:document.querySelector('#trailTitle').textContent,metres:+document.querySelector('#trailBar').value,view:window.__stationGumStats?.camera,transport:window.__stationGumStats?.transport})")
  const suffix=mode+'-'+w
  if(mode==='static')assert(!(await js("document.body.classList.contains('live')")),'static profile became WebGL')
  const before=await S()
  if(mode==='static')await wait("document.getElementById('still').naturalWidth>0")
  assert((await js("[...document.querySelectorAll('#trailMarks button')].length"))===6,'route markers')
  await scr('station-day-'+suffix)
  if(mode==='webgl'){
   const playStart=Date.now();await c('#trailPlay')
   await wait(`+document.querySelector('#trailBar').value>${before.metres}+.5`,25000)
   stats.firstMotionMsAfterClick=Date.now()-playStart
   await c('#trailPlay');stats.forward=await S()
   await c('#trailReverse');await c('#trailPlay')
   await wait(`+document.querySelector('#trailBar').value<${stats.forward.metres}-.15`,25000)
   await c('#trailPlay');stats.back=await S()
  }
  await c('#trailMap');await wait("!document.querySelector('#atlas').hidden")
  assert(await js("document.querySelectorAll('#labels button').length>0"),'route map labels')
  await scr('map-'+suffix);await c('#closeMap')
  // Before entering the next view leave the camera and time untouched.
  const returns=[]
  for(const [i,id]of [[0,'station'],[2,'gates'],[3,'independence'],[4,'post-office'],[5,'gum']]){
   await c(`#trailMarks button:nth-child(${i+1})`)
   if(mode==='webgl')await oneFrame()
   const p=await S();await c('#trailPhoto');await wait("!!document.getElementById('openVisit')")
   await c('#openVisit');await wait(`location.search.includes('visit=${id}')`)
   if(id==='independence'||id==='post-office'||id==='gum'){
    const dock='#vDetailSlot button'
    await wait(`!!document.querySelector(${JSON.stringify(dock)})`)
    await c(dock);assert(await js("location.search.includes('angle=2')"),'accepted dock label')
   }
   const angle=await js("location.search")
   if(mode==='webgl'&&i===0){
    const pre=await S();await sleep(425);const frozen=await S()
    assert(pre.transport&&frozen.transport&&pre.transport.time===frozen.transport.time,'virtual bus clock advanced under a visit')
    stats.stationVisitFrozenTransport=frozen.transport
   }
   const photo=await js("!!document.querySelector('#vPair')")
   if(photo){await c('#vPair');await wait("document.getElementById('vImage')?.naturalWidth>0");await c('#vReturn');assert((await js("new URLSearchParams(location.search).get('angle')"))===new URLSearchParams(angle).get('angle'),'photo returns to same camera');}
   else {await c('[data-page="photos"]');await c('[data-photo]');await wait("document.getElementById('vImage')?.naturalWidth>0");}
   await c('#vClose');await wait("!document.querySelector('#trailPanel').hidden")
   if(mode==='webgl')await oneFrame()
   const a=await S()
   assert(a.hash===p.hash&&a.metres===p.metres&&a.back===p.back,'return to wrong stop or walking direction '+id)
   const drift=p.view&&a.view?Math.max(...a.view.map((v,j)=>Math.abs(v-p.view[j]))):null
   if(drift!==null)assert(drift<0.025,'camera drift '+id+' '+drift)
   returns.push({id,metres:p.metres,drift,angle,photo})
  }
  stats.returns=returns
  assert(returns.every(x=>x.photo),'missing verified photo comparison')
  await scr('gum-day-'+suffix)
  for(let i=0;i<3&&!(await js("document.querySelector('#time').textContent.includes('Ночь')"));i++)await c('#time')
  assert(await js("new URL(location.href).searchParams.get('time')==='night'"),'night state')
  if(mode==='webgl')await oneFrame()
  if(mode==='static')await wait("document.getElementById('still')?.naturalWidth>0")
  await scr('gum-night-'+suffix)
  await c('#trailMarks button:nth-child(2)')
  if(mode==='webgl'){
   await wait("!document.getElementById('transitHUD').hidden")
   await c('#transitQueue')
   await wait("document.getElementById('transitHUD').dataset.queue==='0'")
   await c('#transitQueue')
   await wait("document.getElementById('transitHUD').dataset.queue==='6'")
   if(process.env.MW85_CAPTURE_BOARDING==='1'){
     await wait("window.__stationGumStats?.transport.opening===1&&window.__stationGumStats?.transport.speed===0",110000)
     stats.parkedBoarding=await S()
   }
   assert(await js("document.getElementById('transitHUD').getBoundingClientRect().bottom<document.getElementById('trailPanel').getBoundingClientRect().top"),'boarding controls obscure route')
   await scr('bus-night-'+suffix)
  }
  await c('#trailExit')
  await js("document.getElementById('query').value='остановка';document.getElementById('query').dispatchEvent(new Event('input',{bubbles:true}))")
  await wait("document.getElementById('results').textContent.includes('Бобруйская')")
  await navigate('?previewStats=1&visit=post-office&angle=3')
  await wait("document.getElementById('vCounter').textContent.includes('03 /')",90000)
  stats.direct=true
  stats.frameMs=await js(`new Promise(resolve=>{
    const xs=[];let prev
    const cb=t=>{if(prev)xs.push(t-prev);prev=t;if(xs.length>=40)resolve(xs);else requestAnimationFrame(cb)}
    requestAnimationFrame(cb)
  })`)
  stats.liveCounters=await js("window.__stationGumStats??null")
  if(mode==='webgl')assert(await js("document.body.classList.contains('live')&&!!window.__stationGumStats"),'WebGL context lost')
 }
 const m=await send('Runtime.getHeapUsage').catch(()=>null)
 stats.heap=m?{used:m.usedSize,total:m.totalSize}:null
 stats.p95FrameMs=[...stats.frameMs].sort((a,b)=>a-b)[Math.ceil(stats.frameMs.length*.95)-1]
 stats.errors=errors;stats.blockedRequests=skippedNet
 assert(!errors.length,'runtime errors '+errors[0])
 console.log(JSON.stringify(stats,null,2))
}catch(e){stats.failure=e.message;stats.errors=errors;console.error(JSON.stringify(stats,null,2));process.exitCode=1}
finally{ws?.close();b.kill();await sleep(250);fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})}
