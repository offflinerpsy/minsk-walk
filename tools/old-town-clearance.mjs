// Build a temporary, local copy of the scene. Inspect the actual mesh triangles
// without running the simulation or fetching any assets from the network.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline'

function inspect(T, landscape, blocks, route) {
  const { path, marks, floorAt } = route
  const scene = new T.Scene()
  const layer = landscape(scene)
  blocks(scene, [null, null])
  const seen = new WeakSet()
  // Sample knees, torso and eyes every 20 cm or less. A 4 m spatial hash
  // allows each triangle to query only the nearby samples.
  const grid = new Map()
  const ext = new T.Box3()
  const cell = (n) => Math.floor(n / 4)
  const key = (a, b) => a * 2000 + b
  let sampleCount = 0
  for (let i = 1; i < path.length; i++) {
    if (route.disjoint && i % 2 === 0) continue
    const [x0, z0] = path[i - 1],
      [x1, z1] = path[i]
    const n = Math.ceil(5 * Math.hypot(x1 - x0, z1 - z0))
    for (let j = 0; j <= n; j++) {
      const x = x0 + ((x1 - x0) * j) / n,
        z = z0 + ((z1 - z0) * j) / n,
        y = floorAt(marks[i - 1] + ((marks[i] - marks[i - 1]) * j) / n, x, z)
      for (const h of [0.55, 1.12, 1.77]) {
        const p = new T.Vector3(x, y + h, z)
        const k = key(cell(x), cell(z))
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(p)
        ext.expandByPoint(p)
        sampleCount++
      }
    }
  }
  ext.expandByScalar(0.36)
  const tri = new T.Triangle(),
    box = new T.Box3(),
    M = new T.Matrix4(),
    closest = new T.Vector3()
  const areas = new Set()
  let minimum = 0.36,
    hit = null,
    faces = 0,
    instances = 0,
    near = 0,
    trees = 0
  function test(model, kind) {
    const geo = model.geometry
    const { position } = geo.attributes
    const index = geo.index
    if (!geo.boundingBox) geo.computeBoundingBox()
    const vertex = (pt, n) => pt.fromBufferAttribute(position, index ? index.getX(n) : n).applyMatrix4(M)
    for (let m = 0; m < (model.isInstancedMesh ? model.count : 1); m++) {
      if (model.isInstancedMesh) {
        model.getMatrixAt(m, M)
        M.premultiply(model.matrixWorld)
      } else M.copy(model.matrixWorld)
      box.copy(geo.boundingBox).applyMatrix4(M)
      if (!ext.intersectsBox(box)) continue
      instances++
      if (kind === 'trees') trees++
      for (let n = 0; n < (index ? index.count : position.count); n += 3) {
        vertex(tri.a, n)
        vertex(tri.b, n + 1)
        vertex(tri.c, n + 2)
        box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
        faces++
        if (!ext.intersectsBox(box)) continue
        box.expandByScalar(0.36)
        for (let a = cell(box.min.x); a <= cell(box.max.x); a++)
          for (let b = cell(box.min.z); b <= cell(box.max.z); b++) {
            const entries = grid.get(key(a, b))
            if (entries)
              for (const p of entries) {
                if (!box.containsPoint(p)) continue
                near++
                tri.closestPointToPoint(p, closest)
                const d = p.distanceTo(closest)
                if (d < 0.36) areas.add(kind + ' ' + Math.round(p.x) + ',' + Math.round(p.z))
                if (d < minimum) {
                  minimum = d
                  hit = { kind, position: p.toArray(), obstacle: closest.toArray() }
                }
              }
          }
      }
    }
  }
  function scan(kind) {
    scene.updateMatrixWorld(true)
    scene.traverse((model) => {
      if (!model.isMesh || model.isReflector || seen.has(model)) return
      seen.add(model)
      // Only the near tree trunks and branches have solid geometry.
      if (kind === 'trees' && (!model.castShadow || model.material.alphaTest)) return
      test(model, kind)
    })
  }
  scan('city')
  let last
  for (const [x, z] of path) {
    if (last && Math.hypot(x - last.x, z - last.z) < 45) continue
    last = { x, z }
    layer.tick(0, last, false, route.bridgeWalkDetail)
    scan('trees')
  }
  return { areas: [...areas].slice(0, 30), hit, instances, faces, trees, sampleCount, near }
}
const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from 'three'
import { landscape } from './src/landscape.js'
import { blocks } from './src/blocks.js'
import { tracks } from './src/trail.js'
import { streetShots } from './src/streetShots.js'
import { readPlan } from './src/routePlanner.js'
import { surface } from './src/geo.js'
const key=${JSON.stringify(process.env.TRAIL || 'old-town')}
const path=streetShots.flatMap(s=>[s.from,s.to])
const route=key==='street' ? {disjoint:true,path,marks:path.map(()=>0),floorAt:(_,x,z)=>surface(x,z)}:key.startsWith('plan-') ? readPlan(new URLSearchParams({walk:key})):tracks.find(t=>t.key===key)
const result = (${inspect.toString()})(T,landscape,blocks,route)
console.log('WALK_CHECK '+ JSON.stringify(result))
`,
  },
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
})
const work = mkdtempSync(join(tmpdir(), 'minsk-clearance-'))
const file = join(work, 'scene.html')
writeFileSync(
  file,
  '<!doctype html><meta charset=utf-8><body><script>' +
    result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') +
    '</script>',
)
const proc = spawn(process.env.CHROME || 'chromium', [
  '--headless',
  '--disable-dev-shm-usage',
  '--disable-background-networking',
  ...(process.env.GRAPH_ACCELERATED_CANVAS==='1'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]),
  '--no-first-run',
  '--user-data-dir=' + join(work, 'profile'),
  '--enable-logging=stderr',
  pathToFileURL(file).href,
])
const timeout = setTimeout(() => proc.kill(), 120000)
let report
try {
  for await (const line of createInterface({ input: proc.stderr })) {
    if (line.includes('Uncaught')) throw Error(line.slice(0, 400))
    const message = line.match(/"WALK_CHECK (.+?)", source:/)
    if (message) {
      report = JSON.parse(message[1])
      break
    }
  }
} finally {
  clearTimeout(timeout)
  if (proc.exitCode === null && !proc.signalCode) {
    proc.kill()
    await new Promise((r) => proc.on('exit', r))
  }
  rmSync(work, { recursive: true, force: true, maxRetries: 4 })
}
if (!report?.trees || !report.near) throw Error('Scene inspection did not complete')
console.log(report)
if (report.hit) throw Error('Walk comes within 36 cm of a static mesh')
