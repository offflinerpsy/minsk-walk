import { inRiver } from './geo.js'

// The north-bank walk passes under the Niamiha carriageway. In our single-level
// mesh, full-length sidewalk rails would cut across the lower promenade twice.
// Keep the water crossing guarded, plus a short land overlap. Leave the road,
// bridge axes used by collision checks and the south-bank rail ends untouched.
export function railAxis(path, wayId) {
  if ((wayId !== 28473435 && wayId !== 71195993) || path.length !== 4) return path
  const north = path[1] < path[3] ? 0 : 2
  const x = path[north],
    z = path[north + 1]
  const u = path[2 - north] - x,
    v = path[3 - north] - z
  const length = Math.hypot(u, v)
  for (let d = 0; d < length; d += 0.25) {
    if (!inRiver(x + (u * d) / length, z + (v * d) / length)) continue
    const t = Math.max(0, d - 1.5) / length
    const trimmed = [...path]
    trimmed[north] = x + t * u
    trimmed[north + 1] = z + t * v
    return trimmed
  }
  return path
}
