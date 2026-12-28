import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import visit from '../data/visit-zybitskaya.json' with { type: 'json' }
const work = mkdtempSync(join(tmpdir(), 'minsk-zybitskaya-')),
  files = []
// Separate inspection photos, not extra stops or changed navigation.
const doorAudit = process.argv.includes('--door-audit')
const doorFrame = (x,d) => {
  const L=Math.hypot(48.8,21.4)
  return [193.9+(48.8*x-21.4*d)/L,139.5+(21.4*x+48.8*d)/L]
}
const extras=[['door-near',2.6,3.7],['door-oblique',6.9,4.4]].map(([id,x,d])=>({
  id,pose:[...doorFrame(x,d),1.65,...doorFrame(2.6,-.29),1.1],quiet:true,air:false
}))
const v=doorAudit ? extras : visit.views.map((p,i)=>({id:'zybitskaya-'+(i+1),pose:p.pose,minFov:p.minFov || 0,quiet:true,air:false}))
for(const phase of [0,2]){
  if(doorAudit){for(const p of v)files.push(['docs/evidence/zybitskaya47/'+p.id+(phase?'-night':'')+'.webp',p.id,'webp']);continue}
  for(const p of v)files.push(['public/visits/'+p.id+(phase?'-night':'')+'.webp',p.id,'webp'])
  for(const prefix of ['views','street'])files.push(['public/'+(phase?'night/':'')+prefix+'/zybitskaya.'+(phase?'webp':'jpg'),'zybitskaya',phase?'webp':'jpeg'])
  files.push(['public/trail/zybitskaya'+(phase?'-night':'')+'.webp','old-town-zybitskaya','webp'])
}
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {startWorld} from './src/world.js'
import {points} from './src/geo.js'
import {oldTown} from './src/trail.js'
const w=startWorld(document.createElement('canvas'),()=>{},null,true)
for(const phase of [0,2]){
  await w.renderFrames(${JSON.stringify(v)},false,phase)
  if(${doorAudit}) continue
  // renderFrames may be called more than once; restore ordinary street life.
  w.resetInspection()
  for(const street of [false,true])await w.renderFrames([points.find(p=>p.id==='zybitskaya')],street,phase)
  const stop=oldTown.stops.find(s=>s.id==='zybitskaya')
  await w.renderFrames([{id:'old-town-zybitskaya',pose:oldTown.focus(stop)}],false,phase)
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
