// Isolate the tree layer. Architecture, shadows and post-processing are excluded.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const source = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import {groves} from './src/trees.js'
    import {drawMap} from './src/map.js'
    import {views} from './src/views.js'
    import * as T from 'three'
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(256,144,false)
    const scene=new T.Scene()
    const camera=new T.PerspectiveCamera(55,16/9,.18,1370)
    const {planted}=drawMap(true)
    const tick=groves(scene,planted)
    let calls=0,triangles=0,n=0
    for(const [x,z,h,u,v] of Object.values(views)){
      camera.position.set(x,h,z)
      camera.lookAt(u,3,v)
      tick(5,camera.position)
      renderer.render(scene,camera)
      calls+=renderer.info.render.calls
      triangles+=renderer.info.render.triangles
      n++
    }
    if(!n||!triangles||renderer.getContext().isContextLost())throw Error('No tree renders')
    console.log('Tree benchmark: '+planted.length+' trees, '+n+' views, '+(calls/n).toFixed(1)+' mean calls, '+Math.round(triangles/n)+' mean triangles')
    `,
  },
  bundle: true,
  format: 'esm',
  write: false,
  minify: true,
})
const work = mkdtempSync(join(tmpdir(), 'minsk-tree-'))
try {
  const file = join(work, 'bench.html')
  writeFileSync(
    file,
    '<!doctype html><script type=module>' +
      source.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  const chrome = spawn(
    process.env.CHROME || 'chromium',
    [
      '--headless',
      '--window-size=1280,800',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage',
      '--disable-background-networking',
      '--no-first-run',
      '--user-data-dir=' + join(work, 'profile'),
      '--enable-logging=stderr',
      pathToFileURL(file).href,
    ],
    { timeout: 120000 },
  )
  let log = ''
  chrome.stderr.setEncoding('utf8').on('data', (data) => {
    log += data
    if (/Tree benchmark: .*mean triangles|Uncaught|Shader Error/.test(log)) chrome.kill()
  })
  await once(chrome, 'close')
  const result = log.match(/Tree benchmark: .*mean triangles/)
  if (!result || /Shader Error/.test(log)) throw Error(log.slice(-1400) || 'Chromium returned no result')
  console.log(result[0])
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 })
}
