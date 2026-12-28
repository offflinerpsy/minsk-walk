import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { createInterface } from 'node:readline'
import visit from '../data/visit-post-office.json' with { type: 'json' }
const work = mkdtempSync(join(tmpdir(), 'minsk-post-office-')),
  files = []
const v=visit.views.map((p,i)=>({id:'post-office-'+(i+1),pose:p.pose,minFov:p.minFov || 0,horizontalFov:p.horizontalFov || 0,quiet:true,air:false}))
const frontOnly = process.env.POST_CAPTURE === 'front'
const roof = {id:'post-office-roof-detail',pose:[-417.98407, 1212.42452, 26.3, -400.11287, 1215.24101, 23.02],air:true,quiet:true}
for(const phase of [0,2]){
  for(const p of (frontOnly?v.slice(0,1):v))files.push(['public/visits/'+p.id+(phase?'-night':'')+'.webp',p.id,'webp'])
  if(frontOnly)continue
  files.push(['docs/evidence/post-office52/roof-sign'+(phase?'-night':'-day')+'.webp',roof.id,'webp'])
  for(const prefix of ['views','street'])files.push(['public/'+(phase?'night/':'')+prefix+'/post-office.'+(phase?'webp':'jpg'),'post-office',phase?'webp':'jpeg'])
  files.push(['public/trail/post-office'+(phase?'-night':'')+'.webp','avenue-post-office','webp'])
}
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {startWorld} from './src/world.js'
import {points} from './src/geo.js'
import {tracks} from './src/trail.js'
const avenue=tracks.find(t=>t.key==='avenue')
const w=startWorld(document.createElement('canvas'),()=>{},null,true)
for(const phase of [0,2]){
  await w.renderFrames(${JSON.stringify(frontOnly?v.slice(0,1):[...v,roof])},false,phase)
  if(${frontOnly})continue
  // renderFrames may be called more than once; restore ordinary street life.
  w.resetInspection()
  for(const street of [false,true])await w.renderFrames([points.find(p=>p.id==='post-office')],street,phase)
  const stop=avenue.stops.find(s=>s.id==='post-office')
  await w.renderFrames([{id:'avenue-post-office',pose:avenue.focus(stop)}],false,phase)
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
  '--headless','--no-sandbox',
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
    const dest=process.env.CAPTURE_DIR ? join(process.env.CAPTURE_DIR,file) : file
    mkdirSync(dirname(dest),{recursive:true})
    writeFileSync(dest, b)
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
