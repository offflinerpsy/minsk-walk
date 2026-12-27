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
    import {roadHeight} from './src/curbs.js'
    import {shadowInterval} from './src/lighting.js'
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
    // Compare packed depth maps under a stationary camera as the wind changes.
    const grove=new T.Scene(),x=-67,z=414,y=roadHeight(x,z)
    const gust=groves(grove,[[x,z,10]])
    camera.position.set(x,y+1.77,z+11)
    camera.lookAt(x,y+4,z)
    const light=new T.DirectionalLight()
    light.position.set(x-10,y+13,z+8)
    light.target.position.set(x,y+5,z)
    light.castShadow=true
    Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:1,far:40})
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.mapSize.setScalar(256)
    grove.add(light,light.target)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.autoUpdate=false
    let time=-Infinity
    function depth(ms){
      gust(ms*.001,camera.position)
      if(ms-time>=shadowInterval(0,false,0,false)){
        renderer.shadowMap.needsUpdate=true
        time=ms
      }
      renderer.render(grove,camera)
      const raw=new Uint8Array(256*256*4)
      renderer.readRenderTargetPixels(light.shadow.map,0,0,256,256,raw)
      return raw
    }
    const first=depth(0),early=depth(80),later=depth(1700)
    let changed=0
    for(let i=0;i<first.length;i+=4){
      if(first[i]!==early[i])throw Error('Early shadow refresh')
      if(first[i]!==later[i])changed++
    }
    if(changed<40)throw Error('Stale tree shadow')
    console.log('Shadow: '+changed+' changed depth pixels at rest')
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
  console.log(log.match(/Shadow: [0-9]+ changed depth pixels at rest/)[0])
  console.log(result[0])
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 3 })
}
