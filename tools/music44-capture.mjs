// Capture the 8 street studies plus the ordinary map in a single local
// Chromium/SwiftShader session. Writes only these 20 static images.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import visit from '../data/visit-music.json' with { type: 'json' }
const work = mkdtempSync(join(tmpdir(), 'minsk-music-')),
  files = []
const v = visit.views.map((p, i) => ({ id: 'music-' + (i + 1), pose: p.pose, quiet: true, air: false }))
for (const phase of [0, 2]) {
  for (const p of v) files.push(['public/visits/' + p.id + (phase ? '-night' : '') + '.webp', p.id, 'webp'])
  for (const prefix of ['views', 'street'])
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
  for(const street of [false,true])await w.renderFrames([points.find(p=>p.id==='music')],street,phase)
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
