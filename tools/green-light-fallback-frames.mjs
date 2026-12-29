// Native Chromium screenshots of the unmodified standalone fallback HTML.
import {spawn} from 'node:child_process'
import {readFile,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
const width=+process.argv[2],height=width===390?844:875
const file=pathToFileURL(resolve('dist/index.html')).href,out=resolve(process.argv[3]),work=await mkdtemp(join(tmpdir(),'mw82-flat-'))
await mkdir(out,{recursive:true})
const delay=n=>new Promise(r=>setTimeout(r,n))
const p=spawn(process.env.CHROME||'chromium',['--disable-webgl','--disable-background-networking','--no-first-run','--headless','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+work,'--window-size='+width+','+height,'about:blank'],{stdio:'ignore'})
let ws,id=0
try{
 let port
 for(let i=0;i<100&&!port;i++){try{port=(await readFile(join(work,'DevToolsActivePort'),'utf8')).split('\n')[0]}catch{await delay(100)}}
 const pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl)
 await new Promise((ok,no)=>{ws.onopen=ok;ws.onerror=no})
 const pending=new Map
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(!m.id)return;const [ok,no]=pending.get(m.id);pending.delete(m.id);m.error?no(Error(m.error.message)):ok(m.result)}
 const call=(method,params={})=>new Promise((ok,no)=>{const n=++id;pending.set(n,[ok,no]);ws.send(JSON.stringify({id:n,method,params}))})
 const evalJS=async expression=>{const m=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(m.exceptionDetails)throw Error(JSON.stringify(m.exceptionDetails));return m.result.value}
 const waitFor=async exp=>{for(let i=0;i<180;i++){if(await evalJS(exp))return;await delay(150)}throw Error('Timed out: '+exp)}
 await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
 for(const [key,url] of [['avenue','?view=kerb#gum'],['trinity','?view=riverside#trinity']]){
   await call('Page.navigate',{url:file+url})
   await waitFor("document.readyState==='complete' && document.getElementById('loading')?.hidden && !document.getElementById('sequence').hidden && location.href.endsWith("+JSON.stringify(url)+")")
   if(await evalJS("document.body.classList.contains('live')"))throw Error('expected fallback')
   for(const phase of ['day','night']){
     if(phase==='night')await evalJS("document.getElementById('time').click()")
     await evalJS("document.getElementById('still').decode().then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
     const evidence=await evalJS("({label:document.getElementById('time').textContent,shot:document.getElementById('shotTitle').textContent,url:location.search+location.hash,size:[innerWidth,innerHeight],image:[document.getElementById('still').naturalWidth,document.getElementById('still').naturalHeight]})")
     if((phase==='night')!==evidence.label.includes('Ночь')||evidence.size[0]!==width||evidence.size[1]!==height)throw Error(JSON.stringify(evidence))
     const b=await call('Page.captureScreenshot',{format:'webp',quality:78,fromSurface:true})
     await writeFile(join(out,key+'-'+phase+'.webp'),Buffer.from(b.data,'base64'))
     console.log(key,phase,JSON.stringify(evidence))
   }
 }
}finally{ws?.close();p.kill();if(p.exitCode===null&&!p.signalCode)await new Promise(r=>p.once('exit',r));await rm(work,{recursive:true,force:true,maxRetries:4})}
