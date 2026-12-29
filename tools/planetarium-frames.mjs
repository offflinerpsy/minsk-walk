// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import visitPlan from '../data/visit-minsk-planetarium.json' with { type: 'json' }
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const dark = process.argv.includes('--night'),
  dusk = process.argv.includes('--dusk'),
  phase = dark ? 2 : dusk ? 1 : 0,
  tmp = mkdtempSync(join(tmpdir(), 'minsk-planetarium-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{planetariumWalk as track}from'./src/trail.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='minsk-planetarium'),v=visitFor('minsk-planetarium');

const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));
const stops=track.stops.map(s=>({id:s.frame,pose:track.focus(s),air:false}));
const include=${JSON.stringify(include)};let passes=${JSON.stringify(process.argv.includes('--all')?[0,1,2]:[phase])};for(const phase of passes){console.log('PLANETARIUM_PHASE '+phase);
const desired=[...vframes,...(include.length?stops:[])].filter(p=>!include.length||include.includes(p.id));if(desired.length)await w.renderFrames(desired,true,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'minsk-planetarium'}],false,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'minsk-planetarium'}],true,phase);
console.log('PLANETARIUM_PHASE_DONE '+phase)}console.log('PLANETARIUM_COMPLETE');`,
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
let deferredNightFile = null
let p = 0,
  count = 0,
  done = false, current = phase
const passes=process.argv.includes('--all')?3:1
const timer = setTimeout(() => proc.kill(), Number(process.env.FRAME_TIMEOUT_MS) || 18 * 60 * 1000)
for await (const line of createInterface({ input: proc.stderr })) {
  const begin=line.match(/PLANETARIUM_PHASE ([012])/),end=line.match(/PLANETARIUM_PHASE_DONE ([012])/)
  if(begin){current=Number(begin[1]);p=0}
  const dark=current===2,dusk=current===1,n=dark?'-night':dusk?'-dusk':''
  if(end&&!include.length){
    const route=JSON.parse(readFileSync('data/planetarium-walk.json'));for(const stop of route.stops){
      const pose=[...route.path[stop.index],1.77,...stop.target],i=visitPlan.views.findIndex(v=>JSON.stringify(v.pose)===JSON.stringify(pose));if(i<0)throw Error('Stop lacks matching camera '+stop.frame)
      copyFileSync('public/visits/minsk-planetarium-'+(i+1)+n+'.webp','public/trail/'+stop.frame+n+'.webp');count++
    }
    if(end && deferredNightFile){copyFileSync(join(tmp,'last-night.webp'),'public/'+deferredNightFile);deferredNightFile=null}
  }
  const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    let file
    if (m[1] === 'minsk-planetarium') {
      file =
        (dark ? 'night/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'minsk-planetarium.' +
        (dark ? 'webp' : 'jpg')
    } else if (m[1].startsWith('visit-')) file = 'visits/minsk-planetarium-' + m[1].slice(6) + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    if(dusk && m[1]==='minsk-planetarium') file='dusk/'+file;
    mkdirSync(join('public/',file,'..'),{recursive:true});
    if(!include.length&&current===2&&m[1]==='visit-'+visitPlan.views.length){
      // Write the last comparison only when other night frames and the walk copies exist.
      deferredNightFile=file;writeFileSync(join(tmp,'last-night.webp'),b)
    }else writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
  } else if (line.includes('PLANETARIUM_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('Shader Error') || line.includes('Uncaught')) { console.log(line.slice(0,350)); proc.kill(); break } else if (line.includes('CONSOLE')) console.log(line.slice(0,350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (!done || count !== passes*(include.length ? include.length + Number(include.includes('main')) : visitPlan.views.length + 8)) throw Error('Incomplete actual render: ' + count)
