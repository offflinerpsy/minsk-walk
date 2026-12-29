// Reproducible measurements of the generated 3D walk. They are not field survey measurements.
import * as T from 'three'
import { createHash } from 'node:crypto'
import {
  makeKupalaTheatre,
  kupalaTheatre,
} from '../src/additions/kupala-theatre.js'
import {
  kupalaOrigin,
  fromKupala,
  toKupala,
  kupalaSteps,
} from '../src/kupalaGround.js'
import { city, surface, walkStep, pass, ground, wet } from '../src/geo.js'
import { kupalaTrail as trail } from '../src/trail.js'
import { visitFor } from '../src/visitData.js'
const hash = (data) => createHash('sha256').update(data).digest('hex')
function scene() {
  const g = makeKupalaTheatre()
  g.position.y = ground(...kupalaOrigin)
  g.updateMatrixWorld(true)
  return g
}
const g = scene(),
  chunks = [],
  mats = []
let triangles = 0,
  meshes = 0
const bounds = new T.Box3().setFromObject(g)
g.traverse((n) => {
  if (!n.isMesh) return
  const z = n.geometry,
    raw = z.attributes.position.array
  if ([...raw, ...n.matrixWorld.elements].some((x) => !Number.isFinite(x)))
    throw Error(n.name)
  triangles += (z.index?.count ?? z.attributes.position.count) / 3
  meshes++
  chunks.push(
    Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength),
    Buffer.from(Float64Array.from(n.matrixWorld.elements).buffer),
  )
  mats.push(n.material.color.getHex())
})
const meshSHA256 = hash(
  Buffer.concat([...chunks, Buffer.from(JSON.stringify(mats))]),
)
const routes = []
for (const dir of [-1, 1])
  for (const offset of [-0.31, 0, 0.31]) {
    const path = dir < 0 ? [...trail.path].reverse() : trail.path,
      ret = {
        dir,
        offset,
        steps: 0,
        blocked: 0,
        underwater: 0,
        aboveLimit: 0,
        maxDelta: 0,
      }
    let oldFloor, xx, zz
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        u = b[0] - a[0],
        v = b[1] - a[1],
        l = Math.hypot(u, v),
        q = Math.ceil(l / 0.05)
      for (let j = 0; j <= q; j++) {
        const X = a[0] + (u * j) / q + (offset * v) / l,
          Z = a[1] + (v * j) / q - (offset * u) / l,
          floor = surface(X, Z)
        if (
          !pass(X, Z) ||
          (oldFloor != null && walkStep(xx, zz, oldFloor, X, Z) == null)
        )
          ret.blocked++
        if (oldFloor != null) {
          ret.maxDelta = Math.max(ret.maxDelta, Math.abs(floor - oldFloor))
          if (Math.abs(floor - oldFloor) > 0.33) ret.aboveLimit++
        }
        oldFloor = floor
        xx = X
        zz = Z
        if (wet(X, Z)) ret.underwater++
        ret.steps++
      }
    }
    routes.push(ret)
  }
const checked = []
g.traverse((n) => {
  if (n.name === 'tread-top') checked.push(n)
})
const supports = []
const ray = new T.Raycaster()
for (const [i, t] of kupalaSteps.entries()) {
  let collisions = 0,
    maxFloorError_m = 0,
    minJoint = 100,
    maxJoint = -100,
    total = 0
  for (let x = -t.width / 2 + 0.001; x < t.width / 2; x += 0.025) {
    for (let z = Math.max(t.from, 0.269) + 0.001; z < t.to; z += 0.035) {
      const [X, Z] = fromKupala(x, z),
        y = surface(X, Z)
      ray.set(new T.Vector3(X, y + 2, Z), new T.Vector3(0, -1, 0))
      const hit = ray.intersectObjects(checked, false)[0]
      total++
      if (!hit) {
        collisions++
        continue
      }
      maxFloorError_m = Math.max(maxFloorError_m, Math.abs(hit.point.y - y))
    }
    if (i === kupalaSteps.length - 1) {
      const [X, Z] = fromKupala(x, t.to + 0.0001),
        y = ground(X, Z),
        rise = ground(...kupalaOrigin) + t.rise - y
      minJoint = Math.min(minJoint, rise)
      maxJoint = Math.max(maxJoint, rise)
    }
  }
  supports.push({
    tread: i + 1,
    queries: total,
    noSupport: collisions,
    maxFloorError_m,
    minOuterRiser_m: minJoint > 99 ? null : minJoint,
    maxOuterRiser_m: maxJoint < -99 ? null : maxJoint,
  })
}
let doorwayAttempts = 0,
  insideWall = 0
const approaches = []
for (const side of [-1.16, -0.91, -0.65, -0.34, 0, 0.34, 0.65, 0.91, 1.16]) {
  let first = null
  for (let z = 3.3; z >= -0.82; z -= 0.022) {
    const [x, Z] = fromKupala(side * (0.44 + z * 0.21), z)
    const ok = pass(x, Z)
    doorwayAttempts++
    if (ok && z < 0) insideWall++
    if (!ok && first === null) first = z
  }
  approaches.push({ side, stopsOutsideDoor_m: first })
}
const displays = visitFor('kupala-theatre').views.map((v, i) => {
  const [x, z, eye, a, b, aim] = v.pose
  return {
    view: i + 1,
    eyeOffset_m: eye,
    eyeWorld_m: eye + surface(x, z),
    position: [x, z],
    lat: 53.907 - z / 111300,
    lon: 27.557 + x / 65700,
    target: [a, b, aim],
    bearing_deg: ((Math.atan2(a - x, z - b) * 180) / Math.PI + 360) % 360,
    clear: pass(x, z),
  }
})
const lineLevels = {
  'edge-wing-below-scalene': 14.88,
  'south-wing-cornice': 11.94,
  'scene-roof-apex-estimate': +(bounds.max.y-g.position.y).toFixed(3),
  'front-gable-apex-estimate': 15.19,
  'front-portal-recess': 0.398,
  'ground-floor-window-recess': 0.29,
}
console.log(
  JSON.stringify(
    {
      worldAxes: 'x east, y up, z south',
      meshes,
      triangles,
      meshSHA256,
      bounds: { min: bounds.min, max: bounds.max },
      matchedOnly: city.buildings
        .filter((v) => kupalaTheatre.skip.includes(v[0]))
        .map((v) => v[0]),
      separatelyRetainedBoxOffice: city.buildings.some(
        (v) => v[0] === 38613542,
      ),
      lengthOneWay_m: trail.length,
      lengthBothDirections_m: trail.length * 2,
      routes,
      supports,
      doorwayAttempts,
      insideWall,
      approaches,
      displays,
      lineLevels,
    },
    null,
    2,
  ),
)
