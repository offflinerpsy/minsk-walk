import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import visit from '../data/visit-independence.json' with { type: 'json' }
const work = mkdtempSync(join(tmpdir(), 'minsk-independence-')),
  files = []
const slug = visit.id
const v = visit.views.map((p,i)=>({id:slug+'-'+(i+1),pose:p.pose,air:false}))
for (const phase of [0,2]) {
  const suffix=phase?'-night.webp':'.webp'
  for(const p of v) files.push(['public/visits/'+p.id+suffix,p.id,'webp'])
  for(const prefix of ['views','street']) files.push(['public/'+(phase?'night/':'')+prefix+'/'+slug+(phase?'.webp':'.jpg'),slug,phase?'webp':'jpeg'])
  for(const name of ['independence','plaza-independence']) files.push(['public/trail/'+name+suffix,'route-'+name,'webp'])
  for(const id of ['government','domes']) files.push(['public/square/'+id+suffix,id,'webp'])
}
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {startWorld} from './src/world.js'
import {points} from './src/geo.js'
import {avenue,plaza} from './src/trail.js'
import {prospectShots} from './src/prospectShots.js'
import {poseAt} from './src/square.js'
const w=startWorld(document.createElement('canvas'),()=>{},null,true)
for(const phase of [0,2]){
  await w.renderFrames(${JSON.stringify(v)},false,phase)
  for(const street of [false,true]) await w.renderFrames([points.find(p=>p.id==='independence')],street,phase)
  for(const t of [avenue,plaza]) {
    const s=t.stops.find(s=>s.id==='independence')
    await w.renderFrames([{id:'route-'+t.frame(s).slice(6),pose:t.focus(s)}],false,phase)
  }
  for(const s of prospectShots.filter(s=>['government','domes'].includes(s.id))) {
    await w.renderFrames([{id:s.id,pose:poseAt(s,.5)}],false,phase)
  }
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
