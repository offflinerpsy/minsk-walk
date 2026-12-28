// Reproduce R4 evidence in an isolated local WebGL2 scene. No game hooks or network.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { build } from 'esbuild'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const input = 'docs/evidence/manor-r3'
const output = resolve(process.env.FRAMES || 'dist/manor-r4')
const poses = JSON.parse(readFileSync(input + '/poses.json', 'utf8'))
assert.deepEqual(poses.map(p => p.id), ['door','left-window'])
const assets = Object.fromEntries(['sky.jpg','evening.jpg'].map(name =>
  [name, 'data:image/jpeg;base64,' + readFileSync('public/' + name).toString('base64')]))
const source = await build({ stdin: { resolveDir: process.cwd(), contents: `
  import {startWorld} from './src/world.js'
  import {surface} from './src/geo.js'
  import {Vector3} from 'three'
  window.captureManor = async ({assets, poses}) => {
    window.ASSETS = assets
    const canvas = document.createElement('canvas')
    let current
    const frames = []
    const world = startWorld(canvas, camera => {
      // Invoked after optics.draw(scene). Read the rendered camera, not the pose
      // generator. In offline playback there is no gait/bob. Capture THIS frame.
      const {x,y,z} = camera.getWorldPosition(new Vector3())
      const ground = surface(x,z)
      const direction = camera.getWorldDirection(new Vector3()).toArray()
      const [,,,tx,tz] = current.pose
      const aimedY = y + direction[1]*Math.hypot(tx-x,tz-z)/Math.hypot(direction[0],direction[2])
      frames.push({id:current.id, phase:current.phase, x, y, z, surface:ground,
        eyeAboveSurface:y-ground, direction, aimedY, width:canvas.width, height:canvas.height,
        image:canvas.toDataURL('image/webp', 0.75)})
    }, null, true)
    for (const phase of [0,2]) for (const p of poses) {
      current = {...p, phase}
      await world.renderFrames([p], true, phase)
    }
    return frames
  }
` }, bundle:true, write:false, format:'iife' })

const browser = await chromium.launch({executablePath:process.env.CHROME, headless:true,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}, deviceScaleFactor:1})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if(m.type()==='error') errors.push(m.text().slice(0,300)) })
  await page.addScriptTag({content:source.outputFiles[0].text})
  const frames = await page.evaluate(inputs => window.captureManor(inputs), {poses,assets})
  assert.deepEqual(errors, [])
  assert.equal(frames.length, 4)
  const receipts = [], files = new Map()
  const near = (a,b) => assert.ok(Math.abs(a-b)<1e-7, `expected ${b}; rendered ${a}`)
  for (const [i,{image,...r}] of frames.entries()) {
    const p = poses[i%2], [x,z,,tx,tz] = p.pose
    assert.equal(r.phase, i<2?0:2); assert.equal(r.id,p.id)
    near(r.x,x); near(r.z,z); near(r.y,9.328); near(r.eyeAboveSurface,1.77)
    near(r.aimedY,9.278)
    const len = Math.hypot(tx-x,-.05,tz-z)
    ;[tx-x,-.05,tz-z].forEach((v,j) => near(r.direction[j],v/len))
    assert.equal(r.width,1280); assert.equal(r.height,800)
    assert.ok(image.startsWith('data:image/webp;base64,'))
    const file = r.id + (r.phase===2?'-night':'') + '.webp'
    const data = Buffer.from(image.split(',')[1], 'base64')
    assert.equal(data.toString('ascii',8,12),'WEBP')
    const sha256 = createHash('sha256').update(data).digest('hex')
    receipts.push({...r,file,sha256}); files.set(file,data)
    console.log(file, 'post-draw Y=',r.y,'Y-surface=',r.eyeAboveSurface,'aim Y=',r.aimedY,sha256)
  }
  assert.equal(new Set(receipts.map(r=>r.sha256)).size,4)
  mkdirSync(output,{recursive:true})
  for (const [name,data] of files) writeFileSync(resolve(output,name),data)
  writeFileSync(resolve(output,'frames.json'), JSON.stringify({capture:'startWorld/offline/post-draw',browser:browser.version(),frames:receipts},null,2)+'\n')
} finally { await browser.close() }
