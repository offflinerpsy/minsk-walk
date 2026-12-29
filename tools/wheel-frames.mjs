// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import visitPlan from '../data/visit-gorky-wheel.json' with { type: 'json' }
const batch=process.argv.includes('--all');
if(batch || process.argv.includes('--dusk'))for(const d of ['views','street'])mkdirSync('public/dusk/'+d,{recursive:true});
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const phases=batch?[0,1,2]:process.argv.includes('--day-night')?[0,2]:[process.argv.includes('--night')?2:process.argv.includes('--dusk')?1:0];
let phase=phases[0], dark=phase===2, dusk=phase===1,n=dark?'-night':dusk?'-dusk':'';
const axleProof=process.env.AXLE_EVIDENCE_DIR
if(include.some(k=>k.startsWith('plaque-'))&&!axleProof)throw Error('AXLE_EVIDENCE_DIR is required for the technical views')
if(axleProof)mkdirSync(axleProof,{recursive:true})
const tmp = mkdtempSync(join(tmpdir(), 'gorky-wheel-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{gorkyWheelWalk as track}from'./src/trail.js';import{plaqueAngles}from'./tools/wheel-plaque-views.mjs';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='gorky-wheel'),v=visitFor('gorky-wheel');

const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));
const stops=track.stops.map(s=>({id:s.frame,pose:track.focus(s),air:false}));
const include=${JSON.stringify(include)};
const frames=[...vframes,...(include.length?plaqueAngles:[]),...stops.filter(s=>!vframes.some(v=>String(v.pose)===String(s.pose)))].filter(p=>!include.length||include.includes(p.id));
for(const phase of ${JSON.stringify(phases)}) {
 console.log('WHEEL_PHASE_'+phase);
 if(frames.length)await w.renderFrames(frames,true,phase);
 if(!include.length||include.includes("main")){await w.renderFrames([{...p,id:'gorky-wheel'}],false,phase);await w.renderFrames([{...p,id:'gorky-wheel'}],true,phase);}
}
console.log('GORKY_COMPLETE');`,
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
  const stamp=line.match(/WHEEL_PHASE_([0-2])/);if(stamp){phase=Number(stamp[1]);dark=phase===2;dusk=phase===1;n=dark?'-night':dusk?'-dusk':'';p=0;console.log('phase',phase);continue}
  const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    let file
    if(m[1].startsWith('plaque-')){
      const dest=join(axleProof,m[1]+n+'.webp')
      const b=Buffer.from(m[2],'base64')
      writeFileSync(dest,b);console.log('technical',m[1]+n+'.webp',b.length)
      count++
      continue
    }
    if (m[1] === 'gorky-wheel') {
      file =
        (dark ? 'night/' : dusk ? 'dusk/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'gorky-wheel.' +
        (dark ? 'webp' : 'jpg')
    } else if (m[1].startsWith('visit-')) file = 'visits/gorky-wheel-' + m[1].slice(6) + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
    if(m[1].startsWith('visit-')){
      const view=visitPlan.views[Number(m[1].slice(6))-1];
      const {gorkyWheelWalk:track}=await import('../src/trail.js');
      for(const s of track.stops)if(String(track.focus(s))===String(view.pose)){
        const dst='public/trail/'+s.frame+n+'.webp';writeFileSync(dst,b);console.log('same pose+optics:',dst,b.length);if(!include.length)count++
      }
    }
  } else if (line.includes('GORKY_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('Shader Error') || line.includes('Uncaught')) { console.log(line.slice(0,350)); proc.kill(); break } else if (line.includes('CONSOLE')) console.log(line.slice(0,350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (!done || count !== phases.length * (include.length ? include.length + Number(include.includes('main')) : visitPlan.views.length + 7)) throw Error('Incomplete actual render: ' + count)
