/* Whole-city renderer benchmark; in-memory probe only, never in the published app. */
import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync as read,writeFileSync as write,mkdirSync,mkdtempSync,rmSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
const width=Number(process.argv[2]||390),height=width===390?844:875
const out=resolve(process.argv[3]||'docs/minsk-green-light/qa/after-'+width)
mkdirSync(out,{recursive:true})
const rounds=Number(process.env.ROUNDS||10)
const work=mkdtempSync(join(tmpdir(),'mw82-probe-'))
const poses=[
 {id:'avenue-kerb',p:[47.5,769,1.77,72,744,1.42],d:[52.5,765,1.77,80,738,1.98]},
 {id:'lenina-canopy',p:[170.7,749.2,1.77,133,725,3.5],d:[167.3,744.8,1.77,133,725,3.5]},
 {id:'trinity-alley',p:[-158,-126,1.77,-122,-162,3.6],d:[-156,-134,1.77,-128,-166,4]},
 {id:'island-reverse',p:[-125,-312,1.77,-71,-297,3],d:[-128.3,-314,1.77,-72,-294,4]}]
function exercise(){return (async()=>{
 const c=document.querySelector('canvas'),s=performance.now()
 const world=start(c,()=>{},()=>{},false),r=world.renderer,gl=r.getContext()
 const dbg=gl.getExtension('WEBGL_debug_renderer_info')
 while(!world.skies.every(t=>t.image)) await new Promise(r=>setTimeout(r,40))
 let frame=4000,phase=0
 r.info.autoReset=false
 const measure=(p,img)=>{
   world.present(p,false)
   r.info.reset()
   const st=performance.now()
   world.update(frame+=16.67)
   gl.finish()
   const ms=performance.now()-st
   if(gl.isContextLost())throw Error('context lost')
   if(img)console.log('PHOTO '+img+' '+c.toDataURL('image/webp',.78).split(',')[1])
   return {ms,calls:r.info.render.calls,tris:r.info.render.triangles,geoms:r.info.memory.geometries,tex:r.info.memory.textures,...(performance.memory?{jsHeapBytes:performance.memory.usedJSHeapSize}:{})}
 }
 const first=measure(poses[0].p),firstMs=performance.now()-s
 console.log('PROBEMETA '+JSON.stringify({width:innerWidth,height:innerHeight,DPR:devicePixelRatio,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),warmup:'lap 0; four segment traversals per measured loop',rounds,poses,first,firstMs}))
 const stats=(a)=>{const v=a.slice().sort((x,y)=>x-y);return {min:v[0],mean:a.reduce((s,x)=>s+x,0)/a.length,p95:v[Math.ceil(v.length*.95)-1],max:v.at(-1)}}
 const logs=[]
 for (let h=0;h<3;h++){
  world.light(h)
  for(const q of poses)measure(q.p,q.id+'-'+['day','dusk','night'][h])
 }
 world.light(1)
 // Each cycle samples four distinct walk segments both ways. Interpolate
 // start/mid/end; keep renderer quality and simulation-time increments equal.
 for(let i=0;i<=rounds;i++){
   let values=[]
   for(const q of poses)for(const k of [0,.5,1,.5,0])values.push(measure(q.p.map((x,n)=>x+k*(q.d[n]-x))))
   logs.push(Object.fromEntries(Object.keys(values[0]).map(k=>[k,stats(values.map(v=>v[k]))])))
   console.log('LAP '+i+' '+JSON.stringify(logs.at(-1)))
   await new Promise(r=>setTimeout(r,5))
 }
 console.log('PROBEDONE')
})()}
const entry=`import {startWorld as start} from './src/world.js';const poses=${JSON.stringify(poses)},rounds=${rounds};(${exercise})().catch(e=>console.log('FAILED '+e.stack));`
const js=(await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,format:'esm',write:false,minify:true,plugins:[{name:'qa-probe',setup(b){
 b.onLoad({filter:/[/\\]world\.js$/},arg=>{const s=read(arg.path,'utf8'),key='  renderer.setAnimationLoop(update)';if(!s.includes(key))throw Error('probe target changed');return {contents:s.replace(key,'  return {renderer, present, update, light, skies};\n'+key),loader:'js'}})
}}]})).outputFiles[0].text
let assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(k=>[k,'data:image/jpeg;base64,'+read('public/'+k).toString('base64')]))
write(join(work,'index.html'),'<meta charset=utf-8><style>*{margin:0}</style><canvas id="world"></canvas><script>window.ASSETS='+JSON.stringify(assets)+'</script><script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
const chrome=process.env.CHROME||'chromium',proc=spawn(chrome,['--headless','--no-sandbox','--disable-background-networking','--disable-dev-shm-usage','--no-first-run','--enable-precise-memory-info','--force-device-scale-factor=1','--window-size='+width+','+height,'--use-angle=swiftshader','--enable-unsafe-swiftshader','--user-data-dir='+join(work,'profile'),'--enable-logging=stderr',pathToFileURL(join(work,'index.html')).href],{stdio:['ignore','ignore','pipe']})
let err='',done=false,metadata=null;const laps=[]
const timer=setTimeout(()=>proc.kill(),1800000)
for await(const line of createInterface({input:proc.stderr})){
 const m=line.match(/"PHOTO ([\w-]+) ([\w+/=]+)"/)
 if(m){write(join(out,m[1]+'.webp'),Buffer.from(m[2],'base64'));continue}
 const meta=line.match(/PROBEMETA (\{.*?\})", source/); if(meta){metadata=JSON.parse(meta[1]);write(join(out,'meta.json'),JSON.stringify(metadata,null,2)+'\n');continue}
 const lap=line.match(/LAP (\d+) (\{.*?\})", source/); if(lap){laps[Number(lap[1])]=JSON.parse(lap[2]);console.log('LAP '+lap[1]+' '+lap[2]);write(join(out,'laps.json'),JSON.stringify(laps,null,2)+'\n');continue}
 if(line.includes('"PROBEDONE"')){if(!metadata||laps.length!==rounds+1){err='Missing metadata/lap: '+laps.length;proc.kill();break}
   write(join(out,'result.json'),JSON.stringify({...metadata,logs:laps},null,2)+'\n');done=true;proc.kill();break}
 if(/"FAILED |Uncaught|Shader Error/.test(line)){err=line.slice(-2000);proc.kill();break}
 err=line.slice(-1200)
}
clearTimeout(timer);rmSync(work,{recursive:true,force:true});if(!done)throw Error(err);console.log('Saved '+out)
