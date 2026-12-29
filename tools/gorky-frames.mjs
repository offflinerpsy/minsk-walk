// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import visitPlan from '../data/visit-gorky-park-gates.json' with { type: 'json' }
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const dark = process.argv.includes('--night'),
  phase = dark ? 2 : 0,
  n = dark ? '-night' : '',
  tmp = mkdtempSync(join(tmpdir(), 'gorky-park-gates-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{gorkyParkWalk as track}from'./src/trail.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='gorky-park-gates'),v=visitFor('gorky-park-gates');
import sequence from './data/gorky-r2-sequence.json' with {type:'json'};
const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));
const stops=track.stops.map(s=>({id:s.frame,pose:track.focus(s),air:false}));
const include=${JSON.stringify(include)};
for(const f of [...vframes,...stops,...(include.length?sequence.map(a=>({...a,air:false})):[])].filter(p=>!include.length||include.includes(p.id))){await w.renderFrames([f],true,phase);await new Promise(ok=>setTimeout(ok,50))}
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'gorky-park-gates'}],false,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'gorky-park-gates'}],true,phase);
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
  const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    let file
    if (m[1] === 'gorky-park-gates') {
      file =
        (dark ? 'night/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'gorky-park-gates.' +
        (dark ? 'webp' : 'jpg')
    } else if (m[1].startsWith('visit-')) file = 'visits/gorky-park-gates-' + m[1].slice(6) + n + '.webp'
    else if (m[1].startsWith('sequence-')) file = '../docs/evidence/gorky-park-gates/sequence/' + m[1] + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    if (m[1].startsWith('sequence-')) mkdirSync('docs/evidence/gorky-park-gates/sequence', {recursive:true})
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
if (!done || count !== (include.length ? include.length + Number(include.includes('main')) : visitPlan.views.length + 8)) throw Error('Incomplete actual render: ' + count)
