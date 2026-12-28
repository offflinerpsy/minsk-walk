// Capture the 8 street studies plus the ordinary map in a single local
// Chromium/SwiftShader session. Writes 20 static images, or two QA-only close-ups with --sill.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import visit from '../data/visit-music.json' with { type: 'json' }
const work = mkdtempSync(join(tmpdir(), 'minsk-music-')),
  files = []
// Optional QA-only near view: the original corner remains
// available in its street context at angle 1. This second camera stays on
// the same pavement and enlarges the jamb-to-paving joint without digital zoom.
const doors = process.argv.includes('--door-joints')
const near = process.argv.includes('--sill') || doors
// Outside-only secondary proof: look UP the lane from certified dry-land
// cameras. At #3 these reveal the descending treads hidden behind the rail
// in public angle 8; they are not alternate historical photographs.
const joints = [
  { id:'upper-approach',pose:[137.9627,242.0137,1.67,134.2257,242.5380,.97],minFov:65,quiet:true,air:false },
  { id:'lower-approach',pose:[153.6408,229.6451,1.67,149.3156,230.4018,1.0],minFov:65,quiet:true,air:false },
]
const v = doors ? joints : near ? [{id:'music-1-sill',pose:[58.9,267.97,1.65,61.49,266.13,0.65],minFov:62,quiet:true,air:false}] : visit.views.map((p, i) => ({ id: 'music-' + (i + 1), pose: p.pose, minFov: p.minFov || 0, quiet: true, air: false }))
for (const phase of [0, 2]) {
  for (const p of v) files.push([(doors ? 'docs/evidence/music44/r3/' : near ? 'docs/evidence/music44/' : 'public/visits/') + p.id + (phase ? '-night' : '') + '.webp', p.id, 'webp'])
  if (!near) for (const prefix of ['views', 'street'])
    files.push([
      'public/' + (phase ? 'night/' : '') + prefix + '/music.' + (phase ? 'webp' : 'jpg'),
      'music',
      phase ? 'webp' : 'jpeg',
    ])
}
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {startWorld} from './src/world.js'
import {points} from './src/geo.js'
const w=startWorld(document.createElement('canvas'),()=>{},null,true)
for(const phase of [0,2]){
  await w.renderFrames(${JSON.stringify(v)},false,phase)
  // renderFrames may be called more than once; restore ordinary street life.
  w.resetInspection()
  if(!${near})for(const street of [false,true])await w.renderFrames([points.find(p=>p.id==='music')],street,phase)
}`,
  },
  bundle: true,
  minify: true,
  format: 'esm',
  write: false,
})
const assets = Object.fromEntries(
  ['sky.jpg', 'evening.jpg'].map((x) => [
    x,
    'data:image/jpeg;base64,' + readFileSync('public/' + x).toString('base64'),
  ]),
)
writeFileSync(
  join(work, 'frames.html'),
  '<!doctype html><meta charset=utf-8><script>onunhandledrejection=e=>console.error("FAILED:",e.reason)</script><script type=module>const ASSETS=' +
    JSON.stringify(assets) +
    ';' +
    outputFiles[0].text +
    '</script>',
)
const p = spawn(process.env.CHROME || 'chromium', [
  '--headless',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-dev-shm-usage',
  '--disable-background-networking',
  '--no-first-run',
  '--user-data-dir=' + join(work, 'profile'),
  '--enable-logging=stderr',
  'file://' + join(work, 'frames.html'),
])
const timer = setTimeout(() => p.kill(), 900000)
let i = 0
try {
  for await (const line of createInterface({ input: p.stderr })) {
    const m = line.match(/FRAME ([\w-]+) data:image\/(jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
    if (!m) {
      if (line.includes('FAILED:') || line.includes('Uncaught') || line.includes('Shader Error'))
        throw Error(line.slice(0, 500))
      continue
    }
    const [file, id, mime] = files[i]
    if (id !== m[1] || mime !== m[2])
      throw Error('Unexpected frame: ' + m[1] + ' ' + m[2] + '; expected ' + file)
    const b = Buffer.from(m[3], 'base64')
    writeFileSync(file, b)
    console.log(file, b.length)
    i++
    if (i === files.length) break
  }
  if (i !== files.length) throw Error('Incomplete: ' + i + '/' + files.length)
} finally {
  clearTimeout(timer)
  p.kill()
  await new Promise((r) => (p.exitCode !== null ? r() : p.once('exit', r)))
  rmSync(work, { recursive: true, force: true, maxRetries: 4 })
}
