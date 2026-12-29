// Browser runs the same Three.js scene, shaders, skies and lighting as the product.
// Read PNG/WebP/JPEG bytes directly from the canvas, not placeholder art.
import { build } from 'esbuild'
import {
  readFileSync as read,
  writeFileSync as put,
  mkdtempSync,
  mkdirSync,
  existsSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createInterface } from 'node:readline'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { vianokTrack } from '../src/trail.js'
import { cameraViews, stillName, ringPose, ringLength } from '../src/additions/vianok-layout.js'
const work = mkdtempSync(join(tmpdir(), 'vianok-render-')),
  list = [],
  targets = new Map()
for (const on of [true, false])
  for (const phase of [0, 1, 2])
    for (const [i, [, pose]] of cameraViews.entries()) {
      const id = [on ? 'run' : 'still', phase, i].join('-')
      list.push({ id, phase, jets: on, pose, air: false })
      targets.set(id, 'public/' + stillName(i, phase, on))
    }
for (const phase of [0, 1, 2])
  for (const st of vianokTrack.stops) {
    const id = st.frame + ['', '-dusk', '-night'][phase]
    list.push({ id, phase, jets: true, pose: vianokTrack.focus(st), air: false })
    targets.set(id, 'public/trail/' + id + '.webp')
  }
for (const jets of [true, false]) {
  const id = 'low-' + (jets ? 'on' : 'off')
  list.push({ id, phase: 0, jets, tier: 2, pose: cameraViews[4][1], air: false })
  targets.set(id, 'docs/proof-77/' + id + '.webp')
}
// Repeat the old pose of view 5 with the new mesh, without moving the camera.
for(const [view,pose] of [[4,[640,24.5,1.65,635.2,36.2,1.62]],[5,[631.3,34.7,1.65,635.3,36.3,1.9]]]) for (const jets of [false,true]) {
  const id = 'matched-profile-'+view+'-' + (jets ? 'wet' : 'dry')
  list.push({id,phase:0,jets,pose,air:false})
  targets.set(id,'docs/proof-77/r3/'+id+'.webp')
}
// Ordered check points on the continuous eye-level ring; no jumps through the basin.
for(let i=0;i<13;i++){
  const id='walk-ring-'+String(i).padStart(2,'0')
  list.push({id,phase:0,jets:true,pose:ringPose(i*ringLength/12),air:false})
  targets.set(id,'docs/proof-77/r3/'+id+'.webp')
}
const early=['still-0-2','still-0-3','still-0-4','matched-profile-4-dry','matched-profile-5-dry','run-0-1','still-0-1','run-0-2','run-0-3','run-0-4']
const priority=f=>early.indexOf(f.id)<0?999:early.indexOf(f.id)
list.sort((a,b)=>priority(a)-priority(b))
const job = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import{startWorld}from'./src/world.js';import{points}from'./src/geo.js';
const w=startWorld(document.createElement('canvas'),()=>{},null,true);
const skip=new Set(globalThis.vianokVerifiedFrames);await w.renderFrames(${JSON.stringify(list)}.filter(f=>!skip.has(f.id)),true,0);
const p=points.find(p=>p.id==='vianok-fountain');for(const n of [0,1,2])for(const s of [true,false]){const id='main-'+n+'-'+(+s);if(!skip.has(id))await w.renderFrames([{...p,id,jets:true}],s,n)}
console.log('VIANOK_DONE');`,
  },
  bundle: true,
  write: false,
  minify: true,
  format: 'esm',
})
for (const n of [0, 1, 2])
  for (const street of [true, false])
    targets.set(
      'main-' + n + '-' + +street,
      'public/' +
        ['', 'dusk/', 'night/'][n] +
        (street ? 'street/' : 'views/') +
        'vianok-fountain.' +
        (n === 2 ? 'webp' : 'jpg'),
    )
const aa = Object.fromEntries(
  ['sky.jpg', 'evening.jpg'].map((f) => [
    f,
    'data:image/jpeg;base64,' + read('public/' + f).toString('base64'),
  ]),
)
const sha = (b) => createHash('sha256').update(b).digest('hex')
const engine = spawnSync(process.env.CHROME || 'chromium', ['--version'], {
  encoding: 'utf8',
}).stdout.trim()
const sceneSha = createHash('sha256')
  .update(job.outputFiles[0].contents)
  .update(JSON.stringify(aa))
  .update(engine)
  .digest('hex')
const manifestPath = 'docs/proof-77/capture-manifest.json'
let manifest = { engine, sceneSha256: sceneSha, frames: {} }
if (existsSync(manifestPath)) {
  let prior = JSON.parse(read(manifestPath))
  if (prior.sceneSha256 === sceneSha) manifest = prior
}
const kept = [...targets]
  .filter(([k, name]) => {
    let v = manifest.frames[k]
    return v && v.path === name && existsSync(name) && sha(read(name)) === v.sha256
  })
  .map(([k]) => k)
if (kept.length === targets.size) {
  console.log('All', kept.length, 'real renders verified for', sceneSha)
  rmSync(work, { recursive: true })
  process.exit(0)
}
console.log('Frozen renderer', sceneSha, engine, 'verified existing assets', kept.length)
put(
  join(work, 'render.html'),
  '<meta charset="utf-8"><body><script>onerror=e=>console.error(e);onunhandledrejection=e=>console.error(e.reason)</script><script type="module">const ASSETS=' +
    JSON.stringify(aa) +
    ';globalThis.vianokVerifiedFrames=' +
    JSON.stringify(kept) +
    ';' +
    job.outputFiles[0].text +
    '</script>',
)
const proc = spawn(process.env.CHROME || 'chromium', [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--enable-unsafe-swiftshader',
  '--enable-logging=stderr',
  '--headless',
  '--use-angle=swiftshader',
  '--disable-background-networking',
  '--no-first-run',
  '--user-data-dir=' + join(work, 'user'),
  'file://' + join(work, 'render.html'),
])
const timer = setTimeout(() => proc.kill(), 16 * 60 * 1000)
let n = kept.length
try {
  for await (const line of createInterface({ input: proc.stderr })) {
    const m = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:webp|jpeg);base64,([a-zA-Z0-9+/=]+)/)
    if (m) {
      const name = targets.get(m[1])
      if (!name) throw Error('Unknown frame ' + m[1])
      const b = Buffer.from(m[2], 'base64')
      if (b.length < 300) throw Error('Empty capture ' + name)
      mkdirSync(dirname(name), { recursive: true })
      put(name, b)
      manifest.frames[m[1]] = { path: name, bytes: b.length, sha256: sha(b) }
      put(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
      console.log(name, b.length)
      n++
      if (n === targets.size) break
    } else if (line.includes('Uncaught') || line.includes('Shader Error'))
      throw Error(line.slice(0, 550))
  }
  if (n !== targets.size) throw Error('Captured ' + n + ' of ' + targets.size)
} finally {
  clearTimeout(timer)
  proc.kill()
  setTimeout(() => rmSync(work, { recursive: true, force: true, maxRetries: 4 }), 600)
}
