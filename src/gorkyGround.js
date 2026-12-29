import geometry from '../data/gorky-plan.json' with { type: 'json' }
export const gorky = geometry
export const gorkyReplacementIds = new Set(gorky.replace)
const [ox, oz] = gorky.origin
const [a, b] = gorky.axis
export const gateAt = (u, v) => [ox + a * u + b * v, oz + b * u - a * v]
export const gateLocal = (x, z) => [a * (x - ox) + b * (z - oz), b * (x - ox) - a * (z - oz)]
export const stair = { lower: -2.78, upper: -0.99, width: 19.8, count: 5, rise: 0.75 }
const radius = 0.15
const [A, B] = gorky.bridge.ends
export const parkBridgeLength = Math.hypot(B[0] - A[0], B[1] - A[1])
const dx = (B[0] - A[0]) / parkBridgeLength, dz = (B[1] - A[1]) / parkBridgeLength
export const parkBridgeAt = (s, t = 0) => [A[0] + s * dx - t * dz, A[1] + s * dz + t * dx]
export function bridgePosition(x, z) {
  const k = x - A[0], j = z - A[1]
  return [k * dx + j * dz, j * dx - k * dz]
}
export const bridgeDeckHalf = gorky.bridge.widthEstimate * 0.5
// Match the pre-existing #18 centreline altitude exactly at the common pose;
// gently level the bridge cross-section but don't impose an invented arch.
export const bridgeTop = (s, ground) => ground(...parkBridgeAt(s))
const mix = (a, b, t) => a + (b - a) * t
const clamp01 = (v) => Math.min(1, Math.max(0, v))
export function thresholdFloor(u, v, ground) {
  const base = ground(...gateAt(u, v))
  const width = stair.width / 2
  if (Math.abs(u) > width + 0.15 || v < stair.lower || v > 13) return base
  const lower = ground(...gateAt(u, stair.lower))
  const upper = lower + stair.rise
  if (v < stair.upper) {
    const i = Math.floor((v - stair.lower) / (stair.upper - stair.lower) * stair.count)
    return lower + Math.max(0, Math.min(stair.count, i + 1)) * stair.rise / stair.count
  }
  return mix(upper, base, clamp01((v - 4.7) / 8.3))
}
function segmentDistanceSquared(u, v, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az
  const t = clamp01(((u - ax) * dx + (v - az) * dz) / (dx * dx + dz * dz))
  return (u - ax - t * dx) ** 2 + (v - az - t * dz) ** 2
}
// 2025 photo shows side bays screened by iron. Leave only the actual
// central gap between the two middle columns, as seen from both sides.
export const fixedIronBays = [[[-10.52, .03],[-2.44, .03]],[[2.42, .03],[10.55,.03]]]
const fences = [...gorky.fences, ...fixedIronBays].flatMap((side) => side.slice(1).map((p, i) => [...side[i], ...p]))
export function parkGatesFloor(x, z, ground) {
  if (x > 880 && x < 922 && z > 275 && z < 306) {
    const [s, t] = bridgePosition(x, z)
    if (Math.abs(t) <= bridgeDeckHalf) {
      if (s >= 0 && s <= parkBridgeLength) return bridgeTop(s, ground)
      // The bridge meets the bank without a lip in the camera support. The
      // small approach interpolation is applied only beside its abutments.
      if (s > -0.6 && s < 0) return mix(ground(x, z), bridgeTop(0, ground), 1 + s / 0.6)
      if (s > parkBridgeLength && s < parkBridgeLength + 0.6)
        return mix(bridgeTop(parkBridgeLength, ground), ground(x, z), (s - parkBridgeLength) / 0.6)
    }
  }
  if (x < 1022 || x > 1076 || z < -1 || z > 56) return
  return thresholdFloor(...gateLocal(x, z), ground)
}
export function parkGatesFootbridge(x, z) {
  if (x < 887 || x > 915 || z < 281 || z > 301) return false
  const [s, t] = bridgePosition(x, z)
  return s >= -0.60 && s <= parkBridgeLength + 0.60 && Math.abs(t) < bridgeDeckHalf
}
export function gateBlocksDetail(x, z) {
  if (x > 880 && x < 921 && z > 275 && z < 306) {
    const [s, t] = bridgePosition(x, z)
    const d = bridgeDeckHalf - 0.08
    if (s >= -1e-6 && s <= parkBridgeLength + 1e-6 && Math.abs(Math.abs(t) - d) < radius + 0.12) return 'bridge-rail'
  }
  if (x < 1007 || x > 1084 || z < -17 || z > 63) return null
  const [u,v] = gateLocal(x, z)
  for (const p of gorky.pylons) {
    if (u >= p.u[0]-radius-.19 && u <= p.u[1]+radius+.19 && v >= p.v[0]-radius-.19 && v <= p.v[1]+radius+.19) return 'pylon:' + p.id
  }
  for (const c of gorky.columns) {
    const [i,j] = c.center
    const raised = gorky.columnBaseWidth / 2 + radius
    if (Math.abs(u-i) <= raised && Math.abs(v-j) <= raised) return 'column:' + c.id
  }
  for (const p of gorky.pavilions) {
    const [i,j] = p.center
    if ((u-i)**2 + (v-j)**2 < (1.15+radius)**2) return 'pavilion-core:' + p.id
    for (const c of p.columns) {
      const [a,b] = c.center
      if (Math.abs(u-a) <= .55 + radius && Math.abs(v-b) <= .55 + radius) return 'column:' + c.id
    }
  }
  for (const f of fences) {
    // Extra clearance covers the larger end post, not only the rail plumb line.
    if (segmentDistanceSquared(u,v,...f) <= (0.16+radius)**2) return 'fence'
  }
  return null
}
export const gorkyBlocked = (x,z) => gateBlocksDetail(x,z) !== null
