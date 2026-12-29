// Probe the unmodified and candidate scene in two fresh Chromium processes. The injection
// only lives in a temporary esbuild bundle; it does not change either source checkout.
// node tools/gorky-alleys-benchmark.mjs /path/to/main-or-this-checkout /tmp/result.json
import {build} from 'esbuild'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
const root=resolve(process.argv[2]),out=process.argv[3],tmp=mkdtempSync(join(tmpdir(),'mw72-bench-'))
const source=JSON.parse(readFileSync(new URL('../data/visit-gorky-alleys.json',import.meta.url)))
const cases=[4,6].map(id=>({id,pose:source.views[id-1].pose}))
const extra=`async perf(cases){
await Promise.all(skies.map(a=>a.image?.decode()||new Promise(r=>{const f=()=>a.image?a.image.decode().then(r):setTimeout(f,32);f()})));
light(0);flying=false; const gl=renderer.getContext(),result=[],ext=gl.getExtension('WEBGL_debug_renderer_info');renderer.info.autoReset=false;
for(const c of cases){present(c.pose,false);update(4000);gl.finish();const d=[];
for(let i=0;i<4;i++){renderer.info.reset();let t=performance.now();update(4050+i*40);gl.finish();d.push({ms:performance.now()-t,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles});}
result.push({view:c.id,samples:d,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures})}
return {width:canvas.width,height:canvas.height,dpr:devicePixelRatio,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,ua:navigator.userAgent,result}},\n      async renderFrames(list, street, phase) {`
const bundle=await build({stdin:{resolveDir:root,contents:`import{startWorld}from'./src/world.js';const w=startWorld(document.createElement('canvas'),()=>{},null,true);console.log('PERFRESULT '+JSON.stringify(await w.perf(${JSON.stringify(cases)})));`},plugins:[{name:'instrument-world-only',setup(b){b.onLoad({filter:/[/\\\\]world\.js$/},args=>{const s=readFileSync(args.path,'utf8').replace('offline ? 1280','offline ? 640').replace('offline ? 800','offline ? 400'),key='async renderFrames(list, street, phase) {';if(!s.includes(key))throw Error('unrecognised baseline');return{contents:s.replace(key,extra)}})}}],bundle:true,minify:true,format:'esm',write:false})
const assets=Object.fromEntries(['sky.jpg','evening.jpg'].map(k=>[k,'data:image/jpeg;base64,'+readFileSync(join(root,'public',k)).toString('base64')]))
writeFileSync(join(tmp,'probe.html'),'<meta charset="utf-8"><body><script>onerror=e=>console.error(e);onunhandledrejection=e=>console.error(e.reason)</script><script type="module">const ASSETS='+JSON.stringify(assets)+';'+bundle.outputFiles[0].text+'</script>')
const proc=spawn(process.env.CHROME||'chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu-watchdog','--disable-background-networking','--enable-logging=stderr','--user-data-dir='+join(tmp,'profile'),'file://'+join(tmp,'probe.html')])
let done=false;const timer=setTimeout(()=>proc.kill(),720000)
for await(const line of createInterface({input:proc.stderr})){const m=line.match(/PERFRESULT (\{.*\})", source:/);if(m){writeFileSync(out,JSON.stringify(JSON.parse(m[1]),null,2)+'\n');done=true;proc.kill();break}if(/CONSOLE|Uncaught|Shader Error/.test(line))console.log(line.slice(0,450))}
clearTimeout(timer);rmSync(tmp,{recursive:true,force:true,maxRetries:3});if(!done)throw Error('No verified measurement')
