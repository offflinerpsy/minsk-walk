// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
} from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
// A reviewer may reserve the renderer between batches; never interrupt a frame in progress.
const pauseFile = process.env.KUPALA_PAUSE_FILE
for (let waits = 0; pauseFile && existsSync(pauseFile); waits++) {
  if (waits === 0) console.log('QA: render handoff, waiting')
  if (waits >= 4800)
    throw Error('Local renderer handoff did not return within 20 min')
  await new Promise((ok) => setTimeout(ok, 250))
}
const dark = process.argv.includes('--night'),
  phase = dark ? 2 : 0,
  n = dark ? '-night' : '',
  tmp = mkdtempSync(join(tmpdir(), 'kupala-theatre-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{kupalaTrail as track}from'./src/trail.js';
console.log('RENDER_BOOT');const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='kupala-theatre'),v=visitFor('kupala-theatre');
const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,zoom:s.lens??1,frameTime:s.trafficMs??s.frameTime,air:false}));
const stops=track.stops.map(s=>({id:s.frame,pose:track.focus(s),air:false}));
const include=${JSON.stringify(include)};console.log('RENDER_SCENE_READY');
await w.renderFrames([...vframes,...stops].filter(p=>!include.length||include.includes(p.id)),true,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'kupala-theatre'}],false,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'kupala-theatre'}],true,phase);
console.log('KUPALA_COMPLETE');`,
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
const proc = spawn(process.env.CHROME || 'chromium', [
  '--headless',
  '--no-sandbox',
  ...(process.env.KUPALA_MESA === '1'
    ? [
        '--use-gl=angle',
        '--use-angle=gl-egl',
        '--disable-vulkan',
        '--ignore-gpu-blocklist',
      ]
    : ['--use-angle=swiftshader']),
  '--enable-unsafe-swiftshader',
  '--renderer-process-limit=2',
  '--disable-dev-shm-usage',
  '--disable-gpu-watchdog',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--disable-background-networking',
  '--no-first-run',
  '--user-data-dir=' + join(tmp, 'profile'),
  '--enable-logging=stderr',
  'file://' + join(tmp, 'draw.html'),
])
let p = 0,
  count = 0,
  done = false
const timer = setTimeout(
  () => proc.kill(),
  Number(process.env.FRAME_TIMEOUT_MS) || 18 * 60 * 1000,
)
for await (const line of createInterface({ input: proc.stderr })) {
  const m = line.match(
    /FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/,
  )
  if (m) {
    let file
    if (m[1] === 'kupala-theatre') {
      file =
        (dark ? 'night/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'kupala-theatre.' +
        (dark ? 'webp' : 'jpg')
    } else if (m[1].startsWith('visit-'))
      file = 'visits/kupala-theatre-' + m[1].slice(6) + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
  } else if (line.includes('KUPALA_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('RENDER_SCENE_READY'))
    console.log('RENDER_SCENE_READY')
  else if (line.includes('RENDER_BOOT')) console.log('RENDER_BOOT')
  else if (line.includes('CONSOLE') || line.includes('WebGL'))
    console.log(line.replace(/file:\/\/[^ ]+/g, 'local-render').slice(0, 350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (
  !done ||
  count !==
    (include.length ? include.length + Number(include.includes('main')) : 16)
)
  throw Error('Incomplete actual render: ' + count)
