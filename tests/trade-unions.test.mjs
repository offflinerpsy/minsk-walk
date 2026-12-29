import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector2, Vector3, Raycaster, PerspectiveCamera } from 'three'
import { existsSync,readFileSync,rmSync } from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {support,porticoCell} from '../src/additions/trade-unions-walk.js'
import { createHash } from 'node:crypto'
import {
  at,
  origin,
  yaw,
  dimensions as d,
  way,
  createTradeUnions,
  triangleCount,
  columnCenters,
  tradeUnionsSpots,
} from '../src/additions/trade-unions.js'
import { city, pass, inside, ground } from '../src/geo.js'
import parts from '../models/trade-unions.json' with { type: 'json' }
import visit from '../data/trade-unions-visit.json' with { type: 'json' }
const near = createTradeUnions(),
  far = createTradeUnions({ detail: 'far' })
const local = (g) => {
  g.position.set(0, 0, 0)
  g.rotation.y = 0
  g.updateMatrixWorld(true)
  return g
}
local(near)
local(far)
const objects = (g, n) => {
  let a = []
  g.traverse((m) => {
    if (m.name === n) a.push(m)
  })
  return a
}
test('Trade-unions geometry uses the square edge of OSM 25327558 and metric +Y-up coordinates', () => {
  const p = city.buildings.find((b) => b[0] === way)
  assert.equal(p[6], 'праспект Незалежнасці 25')
  assert.deepEqual(p[1][0].slice(0, 2), [373.9, 416])
  assert.ok(Math.hypot(...at(-d.width / 2, 0).map((x, i) => x - [373.9, 416][i])) < 1e-8)
  const box = new Box3().setFromObject(near, true)
  assert.ok(box.max.y > 24 && box.max.y < 25)
  assert.ok(d.depth > 83 && d.depth < 84)
  assert.equal(box.min.y, -2.25)
  assert.equal(objects(near, 'side pediment').length, 6)
})
test('Ten detached shafts, attached wall pilasters and three independent arched central transoms', () => {
  for (const g of [near, far]) {
    const cs = objects(g, 'colonnade / column')
    assert.deepEqual(
      cs.map((c) => c.position.x),
      columnCenters,
    )
    assert.equal(cs.length, 10)
    assert.ok(cs.every((c) => c.position.z === d.columnZ && c.position.y === d.floor))
    const aps = objects(g, 'door and round-headed transom')
    assert.equal(aps.length, 3)
    assert.equal(objects(g, 'attached pilaster').length, 10)
    for (const a of aps) {
      assert.equal(a.position.z, d.arcadeZ)
      assert.equal(
        a.getObjectByName('archive').position.y,
        a.getObjectByName('lunette glazing').position.y,
      )
    }
    assert.ok(d.columnZ - d.arcadeZ > 6 && d.columnZ - d.arcadeZ < 7)
  }
  assert.equal(objects(near, 'acanthus').length, 240)
  assert.equal(objects(near, 'corner volute').length, 40)
})
test('The rear arches are visible along actual rays through all nine outer-column gaps', () => {
  for (let i = 0; i < 9; i++) {
    const x = (columnCenters[i] + columnCenters[i + 1]) / 2
    for (const y of [2.8, 4.0, 5.6, 6.2]) {
      const ray = new Raycaster(new Vector3(x, y, 7), new Vector3(0, 0, -1))
      const hit = ray.intersectObject(near)[0]
      assert.ok(hit, JSON.stringify({ x, y }))
      assert.ok(
        hit.point.z < d.columnZ - 5 && hit.point.z > d.arcadeZ - 1,
        JSON.stringify({ x, y, z: hit.point.z, name: hit.object.name }),
      )
    }
  }
})
test('Watertight winding survives mm conversion for all six pinned Sculta parts', () => {
  for (const [name, { verts, index }] of Object.entries(parts)) {
    const edges = new Set()
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3).map((v) => new Vector3().fromArray(verts, v * 3))
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 0, name)
      for (let j = 0; j < 3; j++) {
        const s = [index[i + j], index[i + ((j + 1) % 3)]].join('/')
        assert.ok(!edges.has(s), name)
        edges.add(s)
      }
    }
    for (const s of edges) assert.ok(edges.has(s.split('/').reverse().join('/')), name)
  }
})
test('Near and far LOD share scale and extents; full GLBs have a stable identity', () => {
  assert.equal(triangleCount(near), 49226)
  assert.equal(triangleCount(far), 10116)
  assert.ok(triangleCount(far) < 0.21 * triangleCount(near))
  assert.equal(d.farDistance, 150)
  assert.deepEqual(new Box3().setFromObject(near, true), new Box3().setFromObject(far, true))
  for (const [n, sha] of [
    ['near', 'd72eacc5d27985bd55f28deedb0aa0b207e9cef374649273766ad9999b76af8e'],
    ['far', 'b1cdee2f92b38678dd33305cdfa94ccfb4840e1a3ce1e423dc4ecad82e39681f'],
  ]) {
    const b = readFileSync(new URL('../models/trade-unions-' + n + '.glb', import.meta.url))
    assert.equal(b.subarray(0, 4).toString(), 'glTF')
    assert.equal(createHash('sha256').update(b).digest('hex'), sha)
  }
})
const st = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
const crossing = (a, b, c, d) => st(a, b, c) * st(a, b, d) < 0 && st(c, d, a) * st(c, d, b) < 0
const segDist = (p, a, b) => {
  let x = b[0] - a[0],
    y = b[1] - a[1],
    u = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)))
  return Math.hypot(p[0] - a[0] - u * x, p[1] - a[1] - u * y)
}
test('Conservative oriented envelope including steps, pediment and eaves is disjoint from all other OSM buildings', (t) => {
  const b = new Box3().setFromObject(near, true),
    h = [
      [b.min.x, b.min.z],
      [b.max.x, b.min.z],
      [b.max.x, b.max.z],
      [b.min.x, b.max.z],
    ].map(([x, z]) => at(x, z))
  let nearest = Infinity,
    nearestId = null,
    n = 0
  for (const [id, pol] of city.buildings) {
    if (id === way) continue
    n++
    const ring = pol[0],
      p = []
    for (let i = 0; i < ring.length - 2; i += 2) p.push([ring[i], ring[i + 1]])
    if (h.some((q) => inside(...q, ring)) || p.some((q) => inside(...q, h.flat())))
      assert.fail('containment ' + id)
    for (let j = 0; j < p.length; j++)
      for (let i = 0; i < 4; i++) {
        const a = h[i],
          b = h[(i + 1) % 4],
          c = p[j],
          d = p[(j + 1) % p.length]
        assert.ok(!crossing(a, b, c, d), 'overlapping footprint ' + id)
        const g = Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b))
        if (g < nearest) {
          nearest = g
          nearestId = id
        }
      }
  }
  assert.ok(nearest > 0.1)
  t.diagnostic(
    n + ' footprints; closest conservative gap ' + nearest.toFixed(3) + ' m to ' + nearestId,
  )
})
test('Eight eye-level exterior cameras, external field photos and in-frustum pointers on both device ratios', () => {
  assert.equal(visit.views.length, 8)
  for (const [i, v] of visit.views.entries()) {
    const [x, z, y, X, Z, H] = v.pose
    assert.equal(y, 1.77)
    assert.ok(pass(x, z) || porticoCell(x,z)==='walk', 'inaccessible ' + i)
    assert.match(v.fieldSource, /^https:\/\/commons.wikimedia.org\/wiki\/File:/)
    assert.ok(visit.photos.some(q=>q.photo===v.match))
    assert.ok(v.fieldOriginal.startsWith('https://upload.wikimedia.org/'))
    if(i){assert.ok(v.offlineNote);const jpg=readFileSync(new URL('../public/'+(v.compareCrop||v.match),import.meta.url));assert.equal(jpg.readUInt16BE(0),0xffd8)}
    for (const size of [
      [390, 844],
      [1350, 875],
    ]) {
      const aspect = size[0] / size[1],
        fov = Math.min(97, Math.max(55, (2 * Math.atan(0.735 / aspect) * 180) / Math.PI)),
        c = new PerspectiveCamera(fov, aspect, 0.18, 1370)
      c.position.set(x, support(x,z,ground) + y, z)
      c.lookAt(X, support(X,Z,ground) + H, Z)
      c.updateMatrixWorld(true)
      for (const s of tradeUnionsSpots[i + 1]) {
        const [sx, sz, sy] = s.at,
          p = new Vector3(sx, support(sx,sz,ground) + sy, sz).project(c)
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1, JSON.stringify({ i, p }))
        assert.ok(s.to >= 1 && s.to <= 8)
      }
    }
  }
})

test('Unique comparison cards, explicit original-file targets and the small-gable oculi',()=>{
  assert.equal(new Set(visit.views.map(v=>v.compareCrop||v.match)).size,8)
  assert.ok(new Set(visit.views.map(v=>v.fieldOriginal)).size>=6)
  assert.equal(objects(near,'side oculus glazing').length,3)
  assert.equal(objects(far,'side oculus ring').length,3)
})

test('Actual integrated walkStep follows real visible tread tops and never enters column bases or the rear wall',async(t)=>{
  const root=fileURLToPath(new URL('../',import.meta.url)), isSample=existsSync(root+'data/visit-trade-unions.json')
  const location=isSample?root:execFileSync(process.execPath,['tools/trade-unions-preview.mjs'],{cwd:root,encoding:'utf8'}).trim()+'/'
  if(!isSample)t.after(()=>rmSync(location,{recursive:true,force:true}))
  const {walkStep,surface,pass}=await import(pathToFileURL(location+'src/geo.js'))
  const solids=[];near.traverse(o=>{if(o.name.startsWith('continuous step ')||o.name==='portico floor')solids.push(o)})
  const ray=new Raycaster(), down=new Vector3(0,-1,0), datum=ground(...origin)
  const counters={routes:0,accepted:0,blocked:0,stone:0,maxUnderfoot_m:0,maxAboveSupport_m:0,minEyeClearance_m:Infinity}
  const trail=(path,closed=false)=>{
    let [a,b]=path[0],[x,z]=at(a,b),y=surface(x,z);assert.ok(pass(x,z),'bad start '+[a,b])
    counters.routes++
    for(const [A,B] of path.slice(1)){
      const n=Math.ceil(Math.hypot(A-a,B-b)/.05)
      for(let j=1;j<=n;j++){
        const u=a+(A-a)*j/n,v=b+(B-b)*j/n,[X,Z]=at(u,v),next=walkStep(x,z,y,X,Z)
        if(next===null){counters.blocked++;assert.ok(closed,'blocked on free route '+JSON.stringify({a,b,A,B,u,v}));return false}
        ray.set(new Vector3(u,6,v),down);const hit=ray.intersectObjects(solids,false)[0]
        const upper=Math.max(ground(X,Z),hit?datum+hit.point.y:-Infinity)
        counters.accepted++;if(hit)counters.stone++
        counters.maxUnderfoot_m=Math.max(counters.maxUnderfoot_m,upper-next)
        counters.maxAboveSupport_m=Math.max(counters.maxAboveSupport_m,next-upper)
        counters.minEyeClearance_m=Math.min(counters.minEyeClearance_m,next+1.77-upper)
        assert.ok(Math.abs(next-upper)<.00001,JSON.stringify({u,v,next,upper}))
        assert.ok(!['column','wall'].includes(porticoCell(X,Z)),'through stone '+[u,v])
        ;[x,z,y]=[X,Z,next]
      }
      a=A;b=B
    }
    assert.ok(!closed,'path should have a barrier');return true
  }
  for(const u of [-19,-16,-10,-4,0,4,10,16,19])trail([[u,10],[u,-8.4]],true)
  for(const [a,b] of [[-23,0],[23,0],[-20,2.6],[21,-2.6]])trail([[a,12],[b,-8.4]],true)
  for(const c of columnCenters)trail([[0,10],[0,1.0],[c,1.0],[c,-2.5]],true)
  trail([[0,10],[0,-4.45],[13,-4.45],[13,1.0],[16,1],[16,4.1],[24,4.1],[26,-25]])
  trail([[26,-25],[24,4.1],[16,4.1],[16,1],[13,1],[13,-4.45],[0,-4.45],[0,10]])
  trail([[-25,-25],[-25,8],[25,8],[25,-25]]);trail([[25,-25],[25,8],[-25,8],[-25,-25]])
  trail([[-24,6],[24,6]]);trail([[24,6],[-24,6]])
  assert.ok(counters.stone>1000);assert.ok(counters.minEyeClearance_m>1.76999)
  t.diagnostic(JSON.stringify(counters))
})

test('A real six-metre lateral move changes alignment of a front column and rear doorway',t=>{
  const col=columnCenters[5], v=3
  const bear=(x0,x,z)=>Math.atan2(x-x0,v-z)*180/Math.PI
  const samples=[-2,1,4].map(x=>{
    const front=bear(x,col,d.columnZ),rear=bear(x,0,d.arcadeZ)
    assert.equal(porticoCell(...at(x,v)),'walk')
    return {localEye:[x,v],frontDeg:front,rearDeg:rear,relativeDeg:front-rear}
  })
  assert.ok(samples[0].relativeDeg>25&&samples[2].relativeDeg<0)
  t.diagnostic('Parallax from shared floor: '+JSON.stringify(samples))
})
