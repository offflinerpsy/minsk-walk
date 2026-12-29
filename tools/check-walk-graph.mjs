// Offline Chromium/CDP acceptance. GRAPH_BASELINE points to a clean offline build of the parent SHA.
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,mkdirSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
const flags=process.argv.slice(2),gl=flags.includes('--webgl'),mobile=flags.includes('--mobile'),baseline=flags.includes('--baseline')
const w=mobile?390:1350,h=mobile?844:875,key=w+'-'+(gl?'webgl':'static')+(baseline?'-main':'')
const dir='docs/walk-graph/qa',profile=mkdtempSync(join(tmpdir(),'mw81-'));mkdirSync(dir,{recursive:true})
const src=baseline?process.env.GRAPH_BASELINE:'dist/index.html',local=pathToFileURL(resolve(src)).href
const chrome=spawn(process.env.CHROME||'chromium',['--no-sandbox','--headless','--disable-dev-shm-usage','--disable-background-networking','--enable-precise-memory-info','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size='+w+','+h,...(gl?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']),'about:blank'])
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const deadline=Date.now()+(gl?1800000:240000)
let sock,report={key,buildSha256:createHash('sha256').update(readFileSync(src)).digest('hex'),checks:[],errors:[]};const check=(x,label)=>{if(!x)throw Error(label);report.checks.push(label);if(flags.includes('--functional-recheck')||flags.includes('--stepped-capture')||flags.includes('--bridge-r2'))console.log('ok',key,label)}
try{
 let port;while(!port&&Date.now()<deadline){if(existsSync(join(profile,'DevToolsActivePort')))port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];else await sleep(80);if(chrome.exitCode!==null)throw Error('Chromium exited '+chrome.exitCode)}
 const target=(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');sock=new WebSocket(target.webSocketDebuggerUrl);await new Promise((a,b)=>{sock.onopen=a;sock.onerror=b})
 let id=0;const pending=new Map();sock.onmessage=evt=>{const a=JSON.parse(evt.data);if(a.id){const t=pending.get(a.id);if(t){pending.delete(a.id);a.error?t[1](Error(a.error.message)):t[0](a.result)}}else if(a.method==='Runtime.exceptionThrown')report.errors.push(a.params.exceptionDetails.exception?.description||a.params.exceptionDetails.text)}
 const c=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);sock.send(JSON.stringify({id:n,method,params}));});
 const ev=async expression=>{const p=await c('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(p.exceptionDetails)throw Error(p.exceptionDetails.exception?.description||p.exceptionDetails.text);return p.result.value}
 await c('Runtime.enable');await c('Page.enable');await c('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false})
 await c('Page.addScriptToEvaluateOnNewDocument',{source:`window._calls=0; for (const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const p=window.WebGL2RenderingContext?.prototype;if(p && p[k]){const f=p[k];p[k]=function(...args){window._calls++;return f.apply(this,args)}}}window._measure=async()=>{const dt=[],draw=[];let t=performance.now(),s=window._calls;for(let i=0;i<32;i++){const n=await new Promise(requestAnimationFrame);if(i>1){dt.push(n-t);draw.push(window._calls-s)}s=window._calls;t=n}return {samples:dt.length,p95Ms:dt.sort((a,b)=>a-b)[Math.ceil(dt.length*.95)-1],meanDrawCalls:draw.reduce((a,b)=>a+b,0)/draw.length,heapBytes:performance.memory?.usedJSHeapSize||null}};`})
 async function wait(expr){while(Date.now()<deadline){if(await ev(expr))return;await sleep(100)}throw Error('timeout '+expr)}
 const click=id=>ev('document.getElementById('+JSON.stringify(id)+').click()')
 const bridgeR2=gl&&flags.includes('--bridge-r2')
 const stepped=gl&&(bridgeR2||flags.includes('--functional-recheck')||flags.includes('--stepped-capture'))
 if(stepped)await c('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const native=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window),jobs=new Map();let token=0,id=0,hold=false;
 const flush=t=>{const batch=[...jobs.values()];jobs.clear();batch.forEach(fn=>fn(t))};const arm=()=>{if(!hold&&!token&&jobs.size)token=native(t=>{token=0;flush(t);arm()})}
 window.requestAnimationFrame=cb=>{jobs.set(++id,cb);arm();return id};window.cancelAnimationFrame=k=>jobs.delete(k);
 window.__graphHold=()=>{hold=true;if(token)cancel(token);token=0};window.__graphStep=()=>flush(performance.now());})()`})
 const frame=async()=>{if(stepped)await ev('window.__graphStep();true')}
 const snap=async name=>{await frame();const shot=await c('Page.captureScreenshot',{format:'webp',quality:67,fromSurface:true});writeFileSync(dir+'/'+key+'-'+name+'.webp',Buffer.from(shot.data,'base64'))}
 const open=async(path)=>{await c('Page.navigate',{url:local+path});await wait("document.getElementById('loading')?.hidden===true && document.readyState==='complete'");await ev('document.fonts.ready.then(()=>true)')}
 await open('#gates')
 report.navigator=await ev('navigator.userAgent');report.viewport=await ev('[innerWidth,innerHeight,devicePixelRatio]');check(report.viewport[0]===w&&report.viewport[1]===h,'exact viewport at DPR 1')
 check((await ev("document.body.classList.contains('live')"))===gl,'actual rendering mode');await click('trailEntry');await wait("document.getElementById('dialog').open");report.firstControlMs=await ev('performance.now()');await click('close')
 if(flags.includes('--functional-recheck')){
  const previous=JSON.parse(readFileSync(dir+'/'+key+'-measurement.json'));check(previous.buildSha256===report.buildSha256,'same build as independent performance capture')
  check(previous.metrics?.samples===30&&previous.navigator===report.navigator,'separately recorded frame sample and identical Chromium')
  report.metrics=previous.metrics;report.metricSource=key+'-measurement.json';report.firstMeasurementMs=previous.firstControlMs
 }else if(bridgeR2){report.metrics=null;report.timingNote='Targeted bridge retest; only first-control time was measured on this revision. 30-interval R1 results remain in bridge-before.'}
 else report.metrics=await ev('window._measure()')
 console.log('metrics',key,JSON.stringify(report.metrics))
 if(stepped){await ev('window.__graphHold();true');report.functionalCapture=(bridgeR2?'Targeted bridge capture with no claim of native FPS; ':'After separate continuous native timing sample; ')+'visited all UI states using real scene camera and renderer, pausing its animation queue between requested frames; no synthetic pixels or geometry.'}
 if(!baseline){
  report.samples=[]; report.framePoses={}
  const stages=[['station','gates'],['town-hall','trinity'],['bridge','island']]
  for(const [from,to] of stages){
   await click('trailEntry');await click('buildOwnRoute')
   await ev(`document.getElementById('rgFrom').value='${from}';document.getElementById('rgTo').value='${to}';document.getElementById('rgTo').dispatchEvent(new Event('change'));true`)
   check(await ev("!document.getElementById('rgGo').disabled && !!document.querySelector('#rgPreview polyline')"),'select endpoints '+from+' / '+to)
   await click('rgGo');await wait("!document.getElementById('trailPanel').hidden")
   check(await ev("location.search.includes('plan-"+from+"--"+to+"')"),'share link '+from)
   const pose=async()=>{await click('rgWhere');const v=await ev("document.getElementById('rgPose').textContent");await click('close');return v}
   if(gl){
    await click('trailPlay');if(stepped){
     // The visible range is intentionally refreshed only on a new *rounded metre*.
     // One capped 0.25 s walking tick is only 0.375 m and legitimately leaves it at zero.
     for(let i=0;i<5;i++){await sleep(260);await frame();if(await ev("Number(document.getElementById('trailBar').value)>.01"))break}
     if(!await ev("Number(document.getElementById('trailBar').value)>.01"))throw Error('No visible movement after five genuine capped walking frames: '+from)
    }await wait("Number(document.getElementById('trailBar').value)>.01");await click('trailPlay');check(Number(await ev("document.getElementById('trailBar').value"))>0,'3D progress on '+from)
    const samples=await ev("(()=>{const vals=[];for(const t of [.1,.35,.6,.9,1,.5]){const bar=document.getElementById('trailBar');bar.value=Number(bar.max)*t;bar.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('rgWhere').click();const v=document.getElementById('rgPose').textContent;document.getElementById('close').click();vals.push({fraction:t,pose:v})}return vals})()")

    check(new Set(samples.map(s=>s.pose)).size===6,'six distinct actual eye poses on '+from)
    report.samples.push({from,to,eyePoses:samples})
   }
   const before=await pose();await click('trailPhoto');await wait("document.getElementById('dialog').open");check(await ev("document.querySelectorAll('#article img').length>0"),'source photo '+from);await click('close');check(before===await pose(),'same position and bearing after photo '+from)
   await click('trailMap');check(await ev("!document.getElementById('atlas').hidden&&document.querySelectorAll('#labels button:not([hidden])').length>=1"),'map and labels '+from);if(from==='station'&&!bridgeR2)await snap('map');await click('closeMap')
   const capture=async mode=>{
    const captured=await pose()
    if(gl)check(captured===before,'actual camera unchanged at '+from+' '+mode+' capture')
    report.framePoses[from+'-'+mode]=captured
    if(!bridgeR2||from==='bridge'){await snap(from+'-'+mode);(report.captured??=[]).push(from+'-'+mode)}
   }
   await capture('day');await click('time');if(gl)await click('time');await sleep(180);await capture('night');await click('time');await click('trailExit')
  }
  await click('trailEntry');await click('buildOwnRoute');await click('rgFlat');check(await ev("document.getElementById('rgGo').disabled && document.getElementById('rgSummary').textContent.includes('уклона')"),'reject unknown slope in UI');await click('close')
  await open('?walk=plan-bridge--island#bridge');if(stepped)await ev('window.__graphHold();true');await wait("!document.getElementById('trailPanel').hidden");check(await ev("document.getElementById('trailTitle').textContent.length>0"),'direct route opens');await click('trailExit')
  if(mobile)await click('mobileSearch');await ev("let q=document.getElementById('query');q.value='Ратуша';q.dispatchEvent(new Event('input',{bubbles:true}));true")
  check(await ev("!document.getElementById('results').hidden&&document.getElementById('results').textContent.toLowerCase().includes('ратуша')"),'existing search preserved')
 }
 check(!report.errors.length,'no page exception')
 report.status='pass'
} catch(e){report.status='fail';report.message=String(e);process.exitCode=1}finally{
 console.log(JSON.stringify(report));writeFileSync(dir+'/'+key+'.json',JSON.stringify(report,null,2)+'\n');try{sock?.close()}catch{}chrome.kill('SIGTERM');await Promise.race([new Promise(r=>chrome.on('exit',r)),sleep(1500)]);rmSync(profile,{force:true,recursive:true,maxRetries:5})
}

process.exit(process.exitCode||0)
