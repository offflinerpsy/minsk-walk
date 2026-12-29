// The accelerated 2D map can put one seed-756 grass specimen through the
// elevated walkway. Fingerprint the plant position/height, never its array
// index (Canvas rasterizers give different preceding candidates).
import { deckAt, ground, islandSpan, onSpan } from './geo.js'

export const bridgeWalkWay = 258255181
const anomaly = [-111.88287511467934, -309.5739919692278, 13.925299355760217]
export function bridgeDeckPlant(x, z, h) {
  if (Math.abs(x - anomaly[0]) > .0001 || Math.abs(z - anomaly[1]) > .0001 ||
      Math.abs(h - anomaly[2]) > .0001 || islandSpan[7] !== bridgeWalkWay) return false
  const t = onSpan(x,z)
  return t > 0 && t < 1 && deckAt(t) - ground(x,z) > 1
}
