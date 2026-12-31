// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import {fingerprint} from './kupala-input-fingerprint.mjs'
const sceneInputs=fingerprint()
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import visitPlan from '../data/visit-kupala-crossing.json' with { type: 'json' }
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const dark = process.argv.includes('--night'),
  dusk = process.argv.includes('--dusk'),
  phase = dark ? 2 : dusk ? 1 : 0,
  tmp = mkdtempSync(join(tmpdir(), 'kupala-crossing-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{crossingWalk as track}from'./src/trail.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='kupala-crossing'),v=visitFor('kupala-crossing');

const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));
const stops=track.stops.map(s=>({id:s.frame,pose:track.focus(s),air:false}));
const separate=stops.filter(stop=>!vframes.some(v=>JSON.stringify(v.pose)===JSON.stringify(stop.pose)));
const include=${JSON.stringify(include)};let passes=${JSON.stringify(process.argv.includes('--all')?[0,1,2]:[phase])};for(const phase of passes){console.log('KUPALA_PHASE '+phase);
const desired=[...vframes,...(include.length?stops:separate)].filter(p=>!include.length||include.includes(p.id));if(desired.length)await w.renderFrames(desired,true,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'kupala-crossing'}],false,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'kupala-crossing'}],true,phase);
if(!include.length&&phase===0){const sequence=[0,10,22,51,80,90,102,131].map(t=>({id:'cycle-'+t,pose:[617.6,288.4,1.77,638,301,1.45],sceneSeconds:t,air:false}));await w.renderFrames(sequence,true,phase)}
if(!include.length&&phase<=1){
 const start=v.views[1].pose;
 // Tangent to the sidewalk: eye and optical target move together by millimetres.
 const row=[0,0,.006,.012].map((d,i)=>({id:'grip-'+phase+'-'+i,pose:[start[0]+.741*d,start[1]-.671*d,1.77,start[3]+.741*d,start[4]-.671*d,start[5]],sceneSeconds:6,air:false}));
 await w.renderFrames(row,true,phase)
}
if(!include.length&&phase===2){
 const root=globalThis.__mwEvidenceScene.getObjectByName('kupala-crossing-75'),mask=(test,on)=>{root.traverse(m=>{if(m.isMesh&&test(m))m.visible=on})};
 const kinds={'walker': m=>{let o=m;while(o){if(o.name.startsWith('signal-walker'))return true;o=o.parent}return false},'kerb':m=>m.name.includes('kerb')||m.name==='joint','paint':m=>m.name==='crossing-dash'};
 for(const [i,pose,t] of [[0,v.views[1].pose,6],[1,v.views[2].pose,6],[2,[617.6,288.4,1.77,638,301,1.45],20]]){
   const draw=k=>w.renderFrames([{id:'noct-'+i+'-'+k,pose,sceneSeconds:t,air:false}],true,phase);
   await draw('scene');for(const [name,pick] of Object.entries(kinds)){mask(pick,false);await draw(name);mask(pick,true)}
 }
}
console.log('KUPALA_PHASE_DONE '+phase)}console.log('KUPALA_COMPLETE');`,
  },
  // Expose the actual scene to this offline-only measurement bundle, not the app.
  plugins:[{name:'measure-night-visibility',setup(b){b.onLoad({filter:/src\/world\.js$/},a=>({contents:readFileSync(a.path,'utf8').replace('  camera.rotation.order', '  globalThis.__mwEvidenceScene=scene;\n  camera.rotation.order'),loader:'js'}))}}],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
})
const assets = Object.fromEntries(
  ['sky.jpg', 'evening.jpg'].map((k) => [
    k,
    'data:image/jpeg;base64,' + readFileSync('public/' + k).toString('base64'),
  ]),
)
writeFileSync(
  join(tmp, 'draw.html'),
  '<meta charset="utf-8"><body><script>onerror=(e)=>console.error(e);onunhandledrejection=e=>console.error(e.reason)</script><script type="module">const ASSETS=' +
    JSON.stringify(assets) +
    ',phase=' +
    phase +
    ';' +
    out.outputFiles[0].text +
    '</script>',
)
if(process.env.MW75_COMPILE_ONLY==='1'){ console.log('Prepared actual isolated renderer',out.outputFiles[0].text.length,'bytes'); rmSync(tmp,{recursive:true,force:true}); process.exit(0) }
const mesa = process.env.RENDERER === 'mesa'
const gpu = mesa
  ? ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan']
  : ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
const env = {...process.env, ...(mesa ? {LIBGL_ALWAYS_SOFTWARE:'1',GALLIUM_DRIVER:'llvmpipe',EGL_PLATFORM:'surfaceless',LP_NUM_THREADS:'3'} : {})}
const proc = spawn(process.env.CHROME || 'chromium', [
  '--headless',
  '--no-sandbox',
  ...gpu,
  '--disable-dev-shm-usage',
  '--disable-gpu-watchdog',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--disable-background-networking',
  '--no-first-run',
  '--user-data-dir=' + join(tmp, 'profile'),
  '--enable-logging=stderr',
  'file://' + join(tmp, 'draw.html'),
], {env})
let deferredNightFile = null
let p = 0,
  count = 0,
  done = false, current = phase
const passes=process.argv.includes('--all')?3:1
const timer = setTimeout(() => proc.kill(), Number(process.env.FRAME_TIMEOUT_MS) || 18 * 60 * 1000)
for await (const line of createInterface({ input: proc.stderr })) {
  const begin=line.match(/KUPALA_PHASE ([012])/),end=line.match(/KUPALA_PHASE_DONE ([012])/)
  if(begin){current=Number(begin[1]);p=0}
  const dark=current===2,dusk=current===1,n=dark?'-night':dusk?'-dusk':''
  if(end&&!include.length){
    const route=JSON.parse(readFileSync('data/kupala-crossing-walk.json'));for(const stop of route.stops){
      const pose=[...route.path[stop.index],1.77,...stop.target],i=visitPlan.views.findIndex(v=>JSON.stringify(v.pose)===JSON.stringify(pose));if(i<0)continue; // Its actual route camera was rendered separately.
      copyFileSync('public/visits/kupala-crossing-'+(i+1)+n+'.webp','public/trail/'+stop.frame+n+'.webp');count++
    }
    if(end && deferredNightFile){copyFileSync(join(tmp,'last-night.webp'),'public/'+deferredNightFile);deferredNightFile=null}
  }
  const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    let file
    if(m[1].startsWith('grip-')){const dir='docs/evidence/kupala-crossing/surface';mkdirSync(dir,{recursive:true});writeFileSync(join(dir,m[1]+'.webp'),Buffer.from(m[2],'base64'));console.log('surface-control',m[1]);continue}
    if(m[1].startsWith('noct-')){const dir='docs/evidence/kupala-crossing/night';mkdirSync(dir,{recursive:true});writeFileSync(join(dir,m[1]+'.webp'),Buffer.from(m[2],'base64'));console.log('night repeat',m[1]);continue}
    if(m[1].startsWith('cycle-')){const dir='docs/evidence/kupala-crossing/cycles';mkdirSync(dir,{recursive:true});writeFileSync(join(dir,m[1]+'.webp'),Buffer.from(m[2],'base64'));console.log('measured cycle frame',m[1]);continue}
    if (m[1] === 'kupala-crossing') {
      file =
        (dark ? 'night/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'kupala-crossing.' +
        (dark ? 'webp' : 'jpg')
    } else if (m[1].startsWith('visit-')) file = 'visits/kupala-crossing-' + m[1].slice(6) + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    if(dusk && m[1]==='kupala-crossing') file='dusk/'+file;
    mkdirSync(join('public/',file,'..'),{recursive:true});
    if(!include.length&&current===2&&m[1]==='visit-'+visitPlan.views.length){
      // Write the last comparison only when other night frames and the walk copies exist.
      deferredNightFile=file;writeFileSync(join(tmp,'last-night.webp'),b)
    }else writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
  } else if (line.includes('KUPALA_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('Shader Error') || line.includes('Uncaught')) { console.log(line.slice(0,350)); proc.kill(); break } else if (line.includes('CONSOLE')) console.log(line.slice(0,350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (!done || count !== passes*(include.length ? include.length + Number(include.includes('main')) : visitPlan.views.length + 7)) throw Error('Incomplete actual render: ' + count)

if(!include.length && passes===3){
 if(sceneInputs.sha256!==fingerprint().sha256)throw Error('Scene or capture code changed during rendering: render again')
 writeFileSync('docs/evidence/kupala-crossing/render-inputs.json',JSON.stringify({sourceFiles:sceneInputs.count,sourceSha256:sceneInputs.sha256,sceneFrames:count,allPhases:true},null,2)+'\n')
}
