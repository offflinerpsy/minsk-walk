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
  ? monuments.flatMap(({ id, views, quiet }) =>
      views.map((s, i) => ({
        id: id + '-' + (i + 1),
        pose: s.pose,
        quiet: !!quiet,
        air: s.pose[2] > 5 && !s.interior,
      })),
    )
  : trail
    ? track.stops.map((s) => ({ id: track.frame(s).slice(6), pose: track.focus(s) }))
    : square
      ? shots.map((s) => ({ id: s.id, air: s.air, pose: poseAt(s, Number(process.env.AT ?? 0.5)) }))
      : null
// A single renderer for the eight visit cameras, routed stop and both main
// stop views, twice. renderFrames uses the same light and optics as the app.
const bridgePack = process.env.PACK === 'bridge'
const bridgeVisit = visits.find(v => v.id === 'bridge')
const bridgeStop = oldTown.stops.find(s => s.id === 'bridge')
const jobs = bridgePack ? [0,2].flatMap(phase => {
  const night = phase === 2, pick = night ? '-night.webp' : '.webp'
  const main = ['views', 'street'].map((dir,i) => ({phase,street:!!i,list:[{id:'bridge'}],files:[(night ? 'night/' : '')+dir+'/bridge.'+(night?'webp':'jpg')]}))
  return [...main, {phase,street:true,list:[{id:'bridge',pose:oldTown.focus(bridgeStop)}],files:[oldTown.frame(bridgeStop)+pick]},
    {phase,street:true,list:bridgeVisit.views.map((p,i)=>({id:'bridge-'+(i+1),pose:p.pose,quiet:true})),files:bridgeVisit.views.map((_,i)=>'visits/bridge-'+(i+1)+pick)}]
}) : []
if (bridgePack && process.argv[2]) {
  const wanted = new Set(process.argv.slice(2))
  for (const j of jobs) {
    const mask = j.list.map(p => wanted.has(p.id))
    j.list = j.list.filter((_,i)=>mask[i])
    j.files = j.files.filter((_,i)=>mask[i])
  }
}
const work = mkdtempSync(join(tmpdir(), 'minsk-frames-'))
const source = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {startWorld} from './src/world.js';
import {points} from './src/geo.js';
console.log('geometry');const scene=startWorld(document.createElement('canvas'),()=>{},null,true);
console.log('drawing');if(jobs.length){for(const job of jobs){await scene.renderFrames(job.list,job.street,job.phase)}}else await scene.renderFrames((${JSON.stringify(views)} || points).filter(p=>chosen.includes(p.id)),street,phase);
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
  ',jobs=' + JSON.stringify(jobs) + ',ASSETS=' +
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
const files = jobs.flatMap(job=>job.files)
const expected = bridgePack ? files.length : chosen.length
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
    bridgePack ? join('public',files[n]) : join(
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
  if (++n === expected) {
    proc.kill()
    break
  }
}
clearTimeout(timer)
rmSync(work, { recursive: true, force: true, maxRetries: 3 })
if (n !== expected) throw Error('Incomplete render')
