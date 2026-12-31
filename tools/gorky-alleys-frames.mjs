// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import visitPlan from '../data/visit-gorky-alleys.json' with { type: 'json' }
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const dark = process.argv.includes('--night'),
  dusk = process.argv.includes('--dusk'),
  phase = dark ? 2 : dusk ? 1 : 0,
  phases = process.argv.includes('--all') ? [0,1,2] : [phase],
  tmp = mkdtempSync(join(tmpdir(), 'gorky-alleys-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='gorky-alleys'),v=visitFor('gorky-alleys');

const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));

const include=${JSON.stringify(include)};
for(const phase of ${JSON.stringify(phases)}){
  const stamp=f=>({...f,id:'p'+phase+'-'+f.id})
  for(const f of vframes.filter(p=>!include.length||include.includes(p.id))){await w.renderFrames([stamp(f)],true,phase);await new Promise(ok=>setTimeout(ok,50))}
  if(!include.length||include.includes('main')){
    await w.renderFrames([stamp({...p,id:'gorky-alleys'})],false,phase)
    await w.renderFrames([stamp({...p,id:'gorky-alleys'})],true,phase)
  }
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
const simple = [0,0,0]
let
  count = 0,
  done = false
const timer = setTimeout(() => proc.kill(), Number(process.env.FRAME_TIMEOUT_MS) || 18 * 60 * 1000)
for await (const line of createInterface({ input: proc.stderr })) {
  const m = line.match(/FRAME p([012])-([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    const eventPhase=Number(m[1]),id=m[2],n=['','-dusk','-night'][eventPhase]
    let file
    if (id === 'gorky-alleys') {
      file =
        (eventPhase===2 ? 'night/' : '') +
        (simple[eventPhase]++ === 0 ? 'views/' : 'street/') +
        'gorky-alleys.' +
        (eventPhase===2 ? 'webp' : 'jpg')
    } else if (id.startsWith('visit-')) file = 'visits/gorky-alleys-' + id.slice(6) + n + '.webp'
    else file = 'trail/' + id + n + '.webp'
    const b = Buffer.from(m[3], 'base64')
    if (eventPhase===1 && id==='gorky-alleys') { file='../docs/evidence/gorky-alleys/dusk/'+file.replaceAll('/','-'); mkdirSync('docs/evidence/gorky-alleys/dusk',{recursive:true}) }
    writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
  } else if (line.includes('GORKY_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('Shader Error') || line.includes('Uncaught')) { console.log(line.slice(0,350)); proc.kill(); break } else if (line.includes('CONSOLE')) console.log(line.slice(0,350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (!done || count !== phases.length * (include.length ? include.length + Number(include.includes('main')) : visitPlan.views.length + 2)) throw Error('Incomplete actual render: ' + count)
