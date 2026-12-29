// Run from repository root. Counts the actual browser source geometry without network access.
import * as T from 'three'
import { createHash } from 'node:crypto'
import { makeCircus } from '../src/additions/circus.js'
import { ground, surface } from '../src/geo.js'
import { center, porticoColumns } from '../src/circusGround.js'
const make = () => {
  const model = makeCircus(),
    fingerprint = createHash('sha256')
  model.position.y = ground(...center)
  model.updateMatrixWorld(true)
  let faces = 0,
    meshes = 0,
    invalid = 0,
    positionCount = 0
  model.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry,
      points = g.attributes.position,
      normal = g.attributes.normal
    const n = g.index?.count ?? points.count
    meshes++
    faces += n / 3
    positionCount += points.count
    for (const [k, v] of [
      ['world', Float64Array.from(o.matrixWorld.elements)],
      ['pos', points.array],
      ['normal', normal.array],
      ['index', g.index?.array ?? new Uint16Array()],
    ]) {
      fingerprint.update(k)
      fingerprint.update(Buffer.from(v.buffer, v.byteOffset, v.byteLength))
      for (const a of v) if (!Number.isFinite(a)) invalid++
    }
    fingerprint.update(o.material.color.getHexString())
  })
  const b = new T.Box3().setFromObject(model)
  return {
    meshes,
    triangles: faces,
    verticesBeforeBaking: positionCount,
    invalid,
    geometrySHA256: fingerprint.digest('hex'),
    boundsWorld: { min: b.min.toArray(), max: b.max.toArray() },
  }
}
const m = make(),
  repeat = make(),
  groundAtCentre = ground(...center)
if (m.geometrySHA256 !== repeat.geometrySHA256 || m.invalid > 0 || m.triangles > 75000)
  throw Error('geometry mismatch or too expensive')
console.log(
  JSON.stringify(
    {
      axis: 'Y up, x east, z south; world metres',
      total: m,
      repeatedBuildSameHash: true,
      groundAtCentre,
      topAboveGround: m.boundsWorld.max[1] - groundAtCentre,
      renderedHeightNotSurvey:
        'upper geometry fits within mapped crown envelope 25 m (source estimate); no implied field precision',
      columns: porticoColumns.map(([x, z], i) => ({
        OSM: 1147371544 + i,
        x,
        z,
        walkingSurface: surface(x, z),
      })),
    },
    null,
    2,
  ),
)
