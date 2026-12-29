// Refresh only the built-in bridge views whose line of sight includes the corrected deck.
import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
const html=mkdtempSync(join(tmpdir(),'r2-pcards-'))
try{
 const script=`import {startWorld} from './src/world.js';import {points} from './src/geo.js';import {oldTown} from './src/trail.js';
 const w=startWorld(document.createElement('canvas'),()=>{},null,true);
 for(const phase of [0,2]){
   for(const [kind,ids] of [['views',['bridge','island']],['street',['bridge']],['trail',['bridge']]]){
    const list=ids.map(id=>kind==='trail'?{id,pose:oldTown.focus(oldTown.stops.find(s=>s.id===id))}:points.find(p=>p.id===id))
    console.log('BATCH '+phase+' '+kind);await w.renderFrames(list,kind==='street',phase)
   }
 }
 console.log('FINISHED')`
 const js=(await build({stdin:{contents:script,resolveDir:process.cwd()},write:false,format:'esm',bundle:true,minify:true})).outputFiles[0].text
 const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(s=>[s,'data:image/jpeg;base64,'+read('public/'+s).toString('base64')]))
 write(join(html,'page.html'),'<script>window.ASSETS='+JSON.stringify(assets)+'</script><script type=module>'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
 const b=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+join(html,'profile'),'--enable-logging=stderr',pathToFileURL(join(html,'page.html')).href],{stdio:['ignore','ignore','pipe']})
 const timer=setTimeout(()=>b.kill(),420000);let phase,kind,n=0,done=false
 for await(const line of createInterface({input:b.stderr})){
  const cmd=line.match(/BATCH ([02]) (views|street|trail)/);if(cmd){phase=+cmd[1];kind=cmd[2];continue}
  const pic=line.match(/FRAME (bridge|island) data:image\/(jpeg|webp);base64,([A-Za-z0-9+/=]+)/)
  if(pic){let path=kind==='trail'?'public/trail/'+pic[1]+(phase?'-night':'')+'.webp':'public/'+(phase?'night/':'')+kind+'/'+pic[1]+(phase?'.webp':'.jpg');let buf=Buffer.from(pic[3],'base64');write(path,buf);console.log(path,buf.length);n++}
  if(line.includes('FINISHED')){done=true;break}if(/"Uncaught|Shader Error/.test(line)){console.error(line.slice(-800));break}
 }
 clearTimeout(timer);if(b.exitCode===null&&!b.signalCode){b.kill();await new Promise(r=>b.once('exit',r))}
 if(n!==8||!done)throw Error('Incomplete fallback refresh '+n+'/8')
}finally{rmSync(html,{recursive:true,force:true,maxRetries:4})}
