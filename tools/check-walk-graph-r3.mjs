// Offline Chromium/CDP acceptance. GRAPH_BASELINE points to a clean offline build of the parent SHA.
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import {trackFor} from '../src/routePlanner.js'
const flags=process.argv.slice(2),gl=flags.includes('--webgl'),mobile=flags.includes('--mobile')
const w=mobile?390:1350,h=mobile?844:875,key=w+'-'+(gl?'webgl':'static')
const dir='docs/walk-graph/qa/r3',profile=mkdtempSync(join(tmpdir(),'mw81-'));mkdirSync(dir,{recursive:true})
const src='dist/index.html',local=pathToFileURL(resolve(src)).href
const chrome=spawn(process.env.CHROME||'chromium',['--no-sandbox','--headless','--disable-dev-shm-usage','--disable-background-networking','--enable-precise-memory-info','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size='+w+','+h,...(gl?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']),'about:blank'])
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const deadline=Date.now()+(gl?1800000:240000)
let sock,report={key,buildSha256:createHash('sha256').update(readFileSync(src)).digest('hex'),checks:[],errors:[]};const check=(x,label)=>{if(!x)throw Error(label);report.checks.push(label);console.log('ok',key,label)}
try{
 let port;while(!port&&Date.now()<deadline){if(existsSync(join(profile,'DevToolsActivePort')))port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];else await sleep(80);if(chrome.exitCode!==null)throw Error('Chromium exited '+chrome.exitCode)}
 const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');sock=new WebSocket(target.webSocketDebuggerUrl);await new Promise((a,b)=>{sock.onopen=a;sock.onerror=b})
 let id=0;const pending=new Map();sock.onmessage=evt=>{const a=JSON.parse(evt.data);if(a.id){const t=pending.get(a.id);if(t){pending.delete(a.id);a.error?t[1](Error(a.error.message)):t[0](a.result)}}else if(a.method==='Runtime.exceptionThrown')report.errors.push(a.params.exceptionDetails.exception?.description||a.params.exceptionDetails.text)}
 const c=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);sock.send(JSON.stringify({id:n,method,params}));});
 const ev=async expression=>{const p=await c('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(p.exceptionDetails)throw Error(p.exceptionDetails.exception?.description||p.exceptionDetails.text);return p.result.value}
 await c('Runtime.enable');await c('Page.enable');await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false})
 if(mobile)await c('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1})
 async function wait(expr,limit=120000){const until=Math.min(Date.now()+limit,deadline);while(Date.now()<until){if(await ev(expr))return;await sleep(100)}throw Error('timeout '+expr)}
 const click=id=>ev('document.getElementById('+JSON.stringify(id)+').click()')
 if(gl)await c('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const native=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window),jobs=new Map();let token=0,id=0,hold=false;
 const flush=t=>{const batch=[...jobs.values()];jobs.clear();batch.forEach(fn=>fn(t))};const arm=()=>{if(!hold&&!token&&jobs.size)token=native(t=>{token=0;flush(t);arm()})}
 window.requestAnimationFrame=cb=>{jobs.set(++id,cb);arm();return id};window.cancelAnimationFrame=k=>jobs.delete(k);
 window.__graphHold=()=>{hold=true;if(token)cancel(token);token=0};window.__graphStep=()=>flush(performance.now());})()`})
 const open=async path=>{
  const prior=await ev('performance.timeOrigin'),dest=local+path
  if(await ev('location.href')===dest)await c('Page.reload')
  else await c('Page.navigate',{url:dest})
  await wait(`performance.timeOrigin!==${prior} && document.readyState==='complete' && document.getElementById('loading')?.hidden===true`)
  if(gl)await ev('window.__graphHold();true')
 }
 const scene=()=>{
  if(gl)return ev('window.__graphStep();true')
 }
 async function shot(name){
  for(const fromSurface of [true,false]){
   try {
    await scene();await sleep(300)
    let timer
    const reply=await Promise.race([c('Page.captureScreenshot',{format:'webp',quality:67,fromSurface}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('capture exceeded 30 s')),30000)})]).finally(()=>clearTimeout(timer))
    writeFileSync(dir+'/'+key+'-'+name+'.webp',Buffer.from(reply.data,'base64'))
    ;(report.captures??=[]).push({name,fromSurface});return
   } catch(e) {(report.captureWarnings??=[]).push({name,fromSurface,message:String(e)})}
  }
 }
 const ui=(id,at)=>ev(`document.getElementById('${id}').value='${at}';document.getElementById('${id}').dispatchEvent(new Event('change'));true`)
 const choose=async()=>{await click('trailEntry');await click('buildOwnRoute');await wait("document.getElementById('dialog').open && !!document.getElementById('rgGo')")}
 const seek=async distance=>{
  await ev(`(()=>{const b=document.getElementById('trailBar');b.value=${distance};b.dispatchEvent(new Event('input',{bubbles:true}));return true})()`)
 }
 const current=async()=>{
  await click('rgWhere')
  const q=await ev("document.getElementById('rgPose').textContent")
  await click('close')
  return q
 }
 const photo=async(label, expected)=>{
  const status=await ev("({name:document.getElementById('trailTitle').textContent, alt:document.getElementById('trailPhoto').getAttribute('aria-label'), src:document.getElementById('trailPhotoImg').currentSrc})")
  const d=await ev("document.getElementById('trailBar').value")
  const p=await current()
  console.log('photo input',label);const rect=await ev(`(()=>{const t=document.getElementById('trailPhoto'),r=t.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`)
  if(mobile){await c('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...rect,id:0}]});await c('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
  else {await c('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...rect});await c('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...rect})}
  await wait("document.getElementById('dialog').open",15000)
  check(await ev("!!document.querySelector('#article img')"),'real photo opens '+label)
  if(expected)check(status.name===expected&&status.alt.includes(expected)&&!!status.src,'photo uses real named stop '+label+' · '+status.name)
  await click('close')
  check(p===await current()&&d===await ev("document.getElementById('trailBar').value"),'same XYZ / bearing / pitch / metres after photo '+label)
  return {p,stage:status.name}
 }
 await open('#gates')
 report.navigator=await ev('navigator.userAgent')
 report.viewport=await ev('[innerWidth,innerHeight,devicePixelRatio]')
 check(report.viewport[0]===w&&report.viewport[1]===h&&report.viewport[2]===1,'exact viewport at DPR 1')
 check(await ev("document.body.classList.contains('live')")===gl,'actual rendering mode')
 report.captureMethod=gl?'Real SwiftShader camera and canvas; animation queue paused between capture frames only. No FPS scored.':'Offline native photo view, no WebGL or continuous walk.'
 report.scenarios=[]
 for(const [from,to,alternate] of [['station','gates','bridge'],['town-hall','trinity','holy-spirit'],['bridge','island','station']]){
  const baselineRoute=trackFor(from,to),next=baselineRoute.track.ahead(25,1),nearest=baselineRoute.track.nearest(25)
  const newRoute=trackFor(alternate,to)
  const seq={from,to,alternate,alternateReachable:!!newRoute.ok}
  const suffix=' '+from+' / '+to
  await choose();await ui('rgFrom',from);await ui('rgTo',to);await click('rgGo')
  await wait("!document.getElementById('trailPanel').hidden")
  if(gl)await seek(25)
  let before=await current()
  await choose()
  check(await ev("!!document.getElementById('rgResume')")===gl,'resume available only in active WebGL mode'+suffix)
  await ui('rgFrom',alternate)
  if(gl){
   check(await ev("document.getElementById('rgResume').disabled"),'changed start disables continuation'+suffix)
   await click('rgResume') // HTML disabled button must not call the handler.
  }
  check(await ev("!document.getElementById('rgGo').disabled")===!!newRoute.ok,'new start evaluated only as an independent pair'+suffix)
  if(newRoute.ok){
   const raw=await ev("document.querySelector('#rgPreview polyline').getAttribute('points')")
   check(raw.split(' ')[0]===newRoute.path[0].join(','),'separate valid new plan starts at its chosen real anchor'+suffix)
   await click('rgGo')
   const u=new URLSearchParams(await ev('location.search'))
   check(u.get('walk')==='plan-'+alternate+'--'+to&&!u.has('metres'),'alternate is a fresh route at 0 m, not continuation'+suffix)
   seq.alternatePhoto=await photo('new route '+alternate,newRoute.track.stops[0].point.title)
   const xyz=seq.alternatePhoto.p.split(' / ').map(Number)
   check(Math.hypot(xyz[0]-newRoute.path[0][0],xyz[2]-newRoute.path[0][1])<1e-5,'alternate camera is at its own real start'+suffix)
   await choose();await ui('rgFrom',from);await ui('rgTo',to);await click('rgGo')
   if(gl)await seek(25)
   before=await current()
   await choose()
  }
  if(!newRoute.ok)check(!(await ev("document.querySelector('#rgSummary').textContent")).includes('От текущей точки'),'no fabricated continuation distance'+suffix)
  await ui('rgFrom',from)
  if(gl){
   await click('rgResume')
   check(await ev("!document.getElementById('rgGo').disabled && !!document.querySelector('#rgPreview [aria-label=\"Текущая точка\"]')"),'reselecting original start restores the current point'+suffix)
   const svg=await ev(`(()=>{const root=document.getElementById('rgPreview'),p=root.querySelector('[aria-label="Текущая точка"]');return {line:root.querySelector('polyline').getAttribute('points'),p:['cx','cy'].map(k=>Number(p.getAttribute(k)))}})()`)
   check(svg.line===baselineRoute.path.map(v=>v.join(',')).join(' '),'preview retains every verified path coordinate'+suffix)
   check(Math.hypot(...svg.p.map((v,i)=>v-baselineRoute.track.sample(25)[i]))<1e-8,'blue map marker is the actual camera position'+suffix)
   seq.remainingLabel=await ev("document.getElementById('rgSummary').textContent")
   check(seq.remainingLabel.includes(Math.round(baselineRoute.length-25)+' м до финиша'),'displayed remainder uses full-route chainage'+suffix)
   await click('rgGo')
   check(before===await current(),'continuation starts at the exact same camera'+suffix)
   const query=new URLSearchParams(await ev('location.search'))
   check(query.get('walk')==='plan-'+from+'--'+to&&query.get('metres')==='25'&&!query.has('rgx')&&!query.has('rgz'),'canonical URL identifies actual start, end and chainage'+suffix)
   seq.url='?'+String(query)+await ev('location.hash')
  }else{
   await click('close')
   seq.url='?walk=plan-'+from+'--'+to+'&metres=25#'+from
   if(from!=='bridge'){
    await open(seq.url)
    await wait("!document.getElementById('trailPanel').hidden")
   }
  }
  await click('trailMap');check(await ev("!document.getElementById('atlas').hidden && !!document.querySelector('#labels button:not([hidden])')"),'actual atlas and path labels open'+suffix);await click('closeMap')
  if(from!=='bridge'||gl)seq.photo=await photo(suffix,gl?next.point.title:nearest.point.title)
  if(from==='bridge'&&gl){await shot('bridge-day');await click('time');await click('time');await shot('bridge-night');await click('time')}
  if(from==='bridge'){
   await open(seq.url)
   await wait("!document.getElementById('trailPanel').hidden")
   seq.reload=await photo('bridge reloaded'+suffix,gl?next.point.title:nearest.point.title)
   if(gl)check(before===seq.reload.p,'bridge reload preserves exact gaze and position')
   else check(Number(seq.reload.p.split(' / ')[5])===nearest.at,'static deep link selects real nearest stop, no invented camera')
   await open('?walk=plan-station--island&rgx=-94.88802703503009&rgz=-304.5928598346157#station')
   check(await ev("document.getElementById('trailPanel').hidden"),'legacy wrong start URL rejected safely')
  }
  await click('trailExit')
  report.scenarios.push(seq)
 }
 check(!report.errors.length,'no page exception')
 report.status='pass'
} catch(e){report.status='fail';report.message=String(e);process.exitCode=1}finally{
 console.log(JSON.stringify(report,null,2));writeFileSync(dir+'/'+key+'.json',JSON.stringify(report,null,2)+'\n')
 try{sock?.close()}catch{}chrome.kill('SIGTERM');await Promise.race([new Promise(r=>chrome.on('exit',r)),sleep(1500)]);rmSync(profile,{force:true,recursive:true,maxRetries:5})
}
process.exit(process.exitCode||0)
