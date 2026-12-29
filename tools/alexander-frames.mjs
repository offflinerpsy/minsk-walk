// One public, offline Three.js scene per phase. File naming/format follow tools/postcards.mjs.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const include = (process.env.FRAMES ?? '').split(',').filter(Boolean)
const dark = process.argv.includes('--night'),
  phase = dark ? 2 : 0,
  n = dark ? '-night' : '',
  tmp = mkdtempSync(join(tmpdir(), 'alexander-square-draw-'))
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';import{visitFor}from'./src/visitData.js';import{alexanderSquare as track}from'./src/trail.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true),p=points.find(a=>a.id==='alexander-square'),v=visitFor('alexander-square');
const vframes=v.views.map((s,i)=>({id:'visit-'+(i+1),pose:s.pose,opticalZoom:s.opticalZoom,air:false}));
const stops=track.stops.map(s=>({id:s.frame,pose:track.focus(s),air:false}));
const include=${JSON.stringify(include)};
for(const f of [...vframes,...stops].filter(p=>!include.length||include.includes(p.id))){await w.renderFrames([f],true,phase);await new Promise(ok=>setTimeout(ok,50))}
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'alexander-square'}],false,phase);
if(!include.length||include.includes("main"))await w.renderFrames([{...p,id:'alexander-square'}],true,phase);
console.log('ALEXANDER_COMPLETE');`,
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
  '--use-angle=' + (process.env.ALEXANDER_ANGLE || 'swiftshader'),
  '--enable-unsafe-swiftshader',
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
const timer = setTimeout(() => proc.kill(), Number(process.env.FRAME_TIMEOUT_MS) || 18 * 60 * 1000)
for await (const line of createInterface({ input: proc.stderr })) {
  const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (m) {
    let file
    if (m[1] === 'alexander-square') {
      file =
        (dark ? 'night/' : '') +
        (p++ === 0 ? 'views/' : 'street/') +
        'alexander-square.' +
        (dark ? 'webp' : 'jpg')
    } else if (m[1].startsWith('visit-')) file = 'visits/alexander-square-' + m[1].slice(6) + n + '.webp'
    else file = 'trail/' + m[1] + n + '.webp'
    const b = Buffer.from(m[2], 'base64')
    writeFileSync('public/' + file, b)
    count++
    console.log(file, b.length)
  } else if (line.includes('ALEXANDER_COMPLETE')) {
    done = true
    proc.kill()
    break
  } else if (line.includes('Shader Error') || line.includes('Uncaught')) { console.log(line.slice(0,350)); proc.kill(); break } else if (line.includes('CONSOLE')) console.log(line.slice(0,350))
}
clearTimeout(timer)
rmSync(tmp, { recursive: true, force: true, maxRetries: 3 })
if (!done || count !== (include.length ? include.length + Number(include.includes('main')) : 16)) throw Error('Incomplete actual render: ' + count)
