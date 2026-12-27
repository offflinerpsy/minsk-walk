// Render the same Three.js views to static JPEGs for devices without WebGL2.
// $CHROME must point to a headless Chromium with SwiftShader available.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { shots as stationShots, poseAt } from '../src/square.js'
import { prospectShots } from '../src/prospectShots.js'
import { streetShots } from '../src/streetShots.js'
import { visits } from '../src/visitData.js'
const shots =
  {
    street: streetShots,
    avenue: prospectShots,
    all: [...stationShots, ...prospectShots, ...streetShots],
  }[process.env.SQUARE] ?? stationShots
import { tracks, oldTown } from '../src/trail.js'
const track = tracks.find((t) => t.key === process.env.TRAIL) ?? oldTown
const trail = !!process.env.TRAIL
const square = !!process.env.SQUARE
const visit = process.env.VISIT
const monuments = visits.filter((v) => visit === 'all' || v.id === visit)
if (visit && !monuments.length) throw Error('Unknown visit')
const views = visit
  ? monuments.flatMap(({ id, views }) =>
      views.map((s, i) => ({
        id: id + '-' + (i + 1),
        pose: s.pose,
        lens: s.lens,
        documentary: s.documentary,
        air: s.pose[2] > 5 && !s.interior,
      })).filter(s => !s.documentary),
    )
  : trail
    ? track.stops.map((s) => ({ id: track.frame(s).slice(6), pose: track.focus(s) }))
    : square
      ? shots.map((s) => ({ id: s.id, air: s.air, pose: poseAt(s, Number(process.env.AT ?? 0.5)) }))
      : null
// Optional close-up from the existing angle-3 street position. No extra public
// navigation option: this plate is for inspecting the roof/shaft contact.
if (visit === 'trinity' && process.env.EVIDENCE === 'chimney') {
  views.push({id:'trinity-chimney-seat',pose:[-130.05,-115.36,1.65,-118.27,-97.43,10.8],lens:3.5})
}
// Low inspection camera, aimed at the foot of the lower stair (not a visitor stop).
if (visit === 'trinity' && process.env.EVIDENCE === 'stairs') {
  views.push({id:'trinity-stair-seat',pose:[-1.1444,-195.8407,.58,2.886,-196.9117,.25],lens:1.6})
}
const work = mkdtempSync(join(tmpdir(), 'minsk-frames-'))
const source = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {startWorld} from './src/world.js';
import {points} from './src/geo.js';
console.log('geometry');const scene=startWorld(document.createElement('canvas'),()=>{},null,true);
console.log('drawing');await scene.renderFrames((${JSON.stringify(views)} || points).filter(p=>chosen.includes(p.id)),street,phase);
`,
  },
  bundle: true,
  format: 'esm',
  write: false,
  minify: true,
})
const assets = {}
for (let f of ['sky.jpg', 'evening.jpg'])
  assets[f] = 'data:image/jpeg;base64,' + readFileSync('public/' + f).toString('base64')
const ids = (views || JSON.parse(readFileSync('data/places.json'))).map((p) => p.id)
const chosen = process.argv.length > 2 ? process.argv.slice(2) : ids,
  street = !!process.env.STREET,
  phase = Number(process.env.PHASE || 0)
const out =
  process.env.FRAMES ||
  (visit
    ? 'public/visits'
    : trail
      ? 'public/trail'
      : square
        ? 'public/square'
        : 'public/' + (phase === 2 ? 'night/' : '') + (street ? 'street' : 'views'))
mkdirSync(out, { recursive: true })
let page =
  '<!doctype html><meta charset=utf-8><body><script>onerror=function(e){console.error(e)};onunhandledrejection=function(e){console.error(e.reason)};console.log("loading")</script><script type="module">const chosen=' +
  JSON.stringify(chosen) +
  ',street=' +
  street +
  ',phase=' +
  phase +
  ',ASSETS=' +
  JSON.stringify(assets) +
  ';' +
  source.outputFiles[0].text +
  '</script></body>'
writeFileSync(join(work, 'frames.html'), page)
const proc = spawn(process.env.CHROME || 'chromium', [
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
const timer = setTimeout(() => proc.kill(), 900000)
const { createInterface } = await import('node:readline')
let n = 0
for await (const line of createInterface({ input: proc.stderr })) {
  let result = line.match(/FRAME ([a-z0-9-]+) data:image\/(?:jpeg|webp);base64,([a-zA-Z0-9+/=]+)/)
  if (!result) {
    if (line.includes('Uncaught ') || line.includes('THREE.WebGLProgram: Shader Error')) {
      console.error(line.slice(0, 450))
      proc.kill()
      break
    }
    console.log(line.slice(0, 450))
    continue
  }
  const b = Buffer.from(result[2], 'base64')
  writeFileSync(
    join(
      out,
      result[1] +
        (square || trail || visit
          ? phase === 2
            ? '-night.webp'
            : '.webp'
          : phase === 2
            ? '.webp'
            : '.jpg'),
    ),
    b,
  )
  console.log(result[1], b.length)
  if (++n === chosen.length) {
    proc.kill()
    break
  }
}
clearTimeout(timer)
rmSync(work, { recursive: true, force: true, maxRetries: 3 })
if (n !== chosen.length) throw Error('Incomplete render')
