import assert from 'node:assert/strict'
import { Scene, Raycaster, Vector3 } from 'three'
import { ground, walkStep, city } from '../src/geo.js'
import { vianokTrack as trail } from '../src/trail.js'
import { installVianok } from '../src/additions/vianok-fountain.js'
import {
  cameraViews,
  ringPose,
  ringLength,
  center,
  radius,
  jetAngles,
  jet,
  figures,
  getWgs,
  parkJoin,
} from '../src/additions/vianok-layout.js'
const rnd = (n) => Math.round(n * 1e6) / 1e6
const details = {
  model: 'metres, +X east +Z south, +Y up',
  base: 'e9c43e75ee9b2eb7f4756a231c21072d0e93bb36',
  join: {
    id: 'kupala-park',
    xz: parkJoin,
    wgs84: getWgs(parkJoin),
    level: 'surface',
    approach: 'из парка по общей SW-дорожке; обратно в том же узле',
    mapRoadEnds: city.roads.filter((r) =>
      r[3].some((x, i) => i % 2 === 0 && x === parkJoin[0] && r[3][i + 1] === parkJoin[1]),
    ).length,
  },
  views: cameraViews.map(([title, p], i) => ({
    title,
    url: '?visit=vianok-fountain&angle=' + (i + 1) + '#vianok-fountain',
    cameraXZ: p.slice(0, 2),
    cameraWGS84: getWgs(p),
    cameraHeight: p[2],
    target: p.slice(3),
    targetWGS84: getWgs(p.slice(3)),
    bearing_deg: rnd(((Math.atan2(p[3] - p[0], p[1] - p[4]) * 180) / Math.PI + 360) % 360),
    floorY: rnd(ground(...p)),
    level: 'surface',
  })),
  trials: {},
}
let jump = 0,
  minGap = Infinity,
  hits = 0
for (const d of [1, -1]) {
  let prev = ringPose(d === 1 ? 0 : ringLength)
  for (let i = 0; i <= 2000; i++) {
    const m = ((d === 1 ? i : 2000 - i) / 2000) * ringLength,
      p = ringPose(m)
    const src = ground(...prev)
    const dst = walkStep(...prev.slice(0, 2), src, ...p.slice(0, 2))
    assert.notEqual(dst, null)
    jump = Math.max(jump, Math.abs(src - dst))
    minGap = Math.min(minGap, Math.hypot(p[0] - center[0], p[1] - center[1]) - radius)
    hits++
    prev = p
  }
}
let clearance = Infinity,
  intercept = 0
for (const [x, z] of figures)
  for (const a of jetAngles)
    for (let i = 0; i <= 100; i++) {
      const p = jet(a, i / 100)
      clearance = Math.min(clearance, Math.hypot(p[0] - x, p[2] - z))
    }
for (let i = 0; i < 720; i++) {
  const a = (i * Math.PI) / 360,
    at = (r) => [center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)]
  if (walkStep(...at(radius + 0.35), ground(...at(radius + 0.35)), ...at(radius + 0.13)) === null)
    intercept++
}
const f = installVianok(new Scene(), ground, [null, null])
const tri = f.group.children
  .filter((x) => x.isMesh)
  .reduce((a, o) => a + (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3, 0)
details.trials = {
  lapLength_m: rnd(trail.length),
  sampledSteps: hits,
  minWalkingClearance_m: rnd(minGap),
  maxFloorStep_m: rnd(jump),
  lipRays: 720,
  lipStopped: intercept,
  modeledPerimeterJets: jetAngles.length,
  closestJetToFigureCenterXZ_m: rnd(clearance),
  clearanceRadiusAssumption_m: 1.5,
  trianglesIncludingProjection: tri,
  meshBatches: f.group.children.length,
  neighbourBranchImported: false,
  modelDimensionsNotSurveyed: true,
}

f.group.updateWorldMatrix(true, true)
const stone = f.group.getObjectByName('coping'),
  parts = ['bronze-poses', 'patina-details', 'figure-supports'].map((n) =>
    f.group.getObjectByName(n),
  )
const topY = ground(...center) + 0.36,
  groundY = f.group.position.y,
  clearanceY = [],
  raised = [],
  ray = new Raycaster()
for (let i = 0; i < 720; i++) {
  const a = (i * Math.PI) / 360,
    x = center[0] + (radius - 0.22) * Math.cos(a),
    z = center[1] + (radius - 0.22) * Math.sin(a)
  ray.set(new Vector3(x, topY + 2, z), new Vector3(0, -1, 0))
  ray.far = 3
  const q = ray.intersectObject(stone)[0]
  assert.ok(q)
  clearanceY.push(q.point.y - topY)
  raised.push(ground(x, z) - (groundY - 0.29))
}
let probes = 0,
  collisions = 0
for (const a of jetAngles)
  for (let i = 0; i < 50; i++) {
    const get = (t) => {
        const [x, y, z] = jet(a, t)
        return new Vector3(center[0] + x, groundY + y, center[1] + z)
      },
      A = get(i / 50),
      B = get((i + 1) / 50),
      dir = B.clone().sub(A)
    ray.far = dir.length() + 0.001
    ray.set(A, dir.normalize())
    collisions += ray.intersectObjects(parts).length
    ray.set(B, dir.negate())
    collisions += ray.intersectObjects(parts).length
    probes += 2
  }
assert.equal(collisions, 0)
Object.assign(details.trials, {
  actualCopingDownRays: clearanceY.length,
  minimumLipHeightOverWater_m: rnd(Math.min(...clearanceY)),
  minimumSkirtBurial_m: rnd(Math.min(...raised)),
  actualBronzeAndStoneJetRaySegmentsBothDirections: probes,
  jetMeshIntersections: collisions,
})
console.log(JSON.stringify(details, null, 2))
