// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import visitPlan from '../data/visit-kupala-park.json' with { type: 'json' }
const batch=process.argv.includes('--all'), clip=process.argv.includes('--walk-clip');
const clipCount=32,clipFps=12,clipStart=272.10;
const clipTmp=process.env.KUPALA_CLIP_FRAMES
if(clip && (!batch || !clipTmp))throw Error('Require --all and KUPALA_CLIP_FRAMES for the same scene')
if(clip)mkdirSync(clipTmp,{recursive:true})
if(batch || process.argv.includes('--dusk'))for(const d of ['views','street'])mkdirSync('public/dusk/'+d,{recursive:true});
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const phases=batch?[0,1,2]:[process.argv.includes('--night')?2:process.argv.includes('--dusk')?1:0];
let phase=phases[0], dark=phase===2, dusk=phase===1,n=dark?'-night':dusk?'-dusk':'';
const tmp = mkdtempSync(join(tmpdir(), 'kupala-park-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points,surface}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{tracks}from'./src/trail.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='kupala-park'),v=visitFor('kupala-park');

const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));

const include=${JSON.stringify(include)};
const frames=[...vframes,].filter(p=>!include.length||include.includes(p.id));
for(const phase of ${JSON.stringify(phases)}) {
 console.log('PARK_PHASE_'+phase);
 if(frames.length)await w.renderFrames(frames,true,phase);
 if(!include.length||include.includes("main")){await w.renderFrames([{...p,id:'kupala-park'}],false,phase);await w.renderFrames([{...p,id:'kupala-park'}],true,phase);}
}
if (${JSON.stringify(clip)}) {
 console.log('PARK_PHASE_0');
 const track=tracks.find(t=>t.key==='kupala-park'), out=[];
 let look=null;
 // Real camera positions on the mapped trail, only pitch is downward by 12
 // degrees to show joints and the change from paving to lawn. No DOM labels.
 for(let i=0;i<${clipCount};i++){
  const d=${clipStart}+i*1.5/${clipFps};
  look=track.trailView(d,1,look,1/${clipFps},null);
  const {x,z,heading,floor}=look,h=1.77,a=x-5*Math.sin(heading),b=z-5*Math.cos(heading);
  out.push({id:'walkclip-'+('000'+i).slice(-3),air:false,pose:[x,z,h,a,b,floor+h-5*Math.tan(Math.PI/15)-surface(a,b)]});
 }
 console.log('PARK_CLIP_POSES '+btoa(JSON.stringify(out.map((p,i)=>({id:p.id,metres:${clipStart}+i*1.5/${clipFps},pose:p.pose})))));
 await w.renderFrames(out,true,0);
}
console.log('PARK_COMPLETE');`,
  },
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
const mesa = process.env.RENDERER === 'mesa'
const gpu = mesa
  ? ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-vulkan']
  : ['--use-angle=swiftshader','--enable-unsafe-swiftshader']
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
let p = 0,
  count = 0,
  done = false
const timer = setTimeout(() => proc.kill(), Number(process.env.FRAME_TIMEOUT_MS) || 18 * 60 * 1000)
for await (const line of createInterface({ input: proc.stderr })) {
  const stamp=line.match(/PARK_PHASE_([0-2])/);if(stamp){phase=Number(stamp[1]);dark=phase===2;dusk=phase===1;n=dark?'-night':dusk?'-dusk':'';p=0;console.log('phase',phase);continue}
  const clipPoses=clip && line.match(/PARK_CLIP_POSES ([a-zA-Z0-9+/=]+)/)
  if (clipPoses) { writeFileSync(join(clipTmp,'poses.json'),Buffer.from(clipPoses[1],'base64'));continue }
  const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    let file
    if (m[1] === 'kupala-park') {
      file =
        (dark ? 'night/' : dusk ? 'dusk/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'kupala-park.' +
        (dark ? 'webp' : 'jpg')
    } else if(clip && m[1].startsWith('walkclip-')){
      writeFileSync(join(clipTmp,m[1]+'.webp'),Buffer.from(m[2],'base64'))
      count++;continue
    } else if (m[1].startsWith('visit-')) file = 'visits/kupala-park-' + m[1].slice(6) + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
  } else if (line.includes('PARK_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('Shader Error') || line.includes('Uncaught')) { console.log(line.slice(0,350)); proc.kill(); break } else if (line.includes('CONSOLE')) console.log(line.slice(0,350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (!done || count !== phases.length * (include.length ? include.length + Number(include.includes('main')) : visitPlan.views.length + 2) + (clip?clipCount:0)) throw Error('Incomplete actual render: ' + count)
