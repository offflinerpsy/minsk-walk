import { ShapeUtils, Vector2 } from 'three'
import { ground } from './geo.js'

// Same placement for the baked cathedral and for the contact / visibility checks.
export const spiritPlacement = ['spirit', 21.37, 32.77, -52.27, 220.69, -1.87368]
export const spiritAnnexID = 1019411792

// The imported "building=yes" has no measured elevation. In Ludvig14 001_3644
// it reads as a low white projection below the window sills, not a second house.
// Keep the mapped footprint (also used by collision). Height and vents are estimates.
export function spiritAnnex(b, shell) {
  const ring = b[1][0]
  const top = ground(spiritPlacement[3], spiritPlacement[4]) + 3.03
  const loop = []
  for (let i = 0; i < ring.length - 2; i += 2) {
    const [x, z, X, Z] = ring.slice(i, i + 4)
    loop.push(new Vector2(x, z))
    const floor = Math.min(ground(x, z), ground(X, Z)) - 0.35
    shell.quad([x, floor, z], [x, top, z], [X, top, Z], [X, floor, Z], 0xf3f2ef)
    // Long outward wall, identified by its positive-Z outward normal in map coordinates.
    const len = Math.hypot(X - x, Z - z)
    if (-(X - x) / len > 0.85 && len > 4) {
      const at = (t, y) => [x + (X - x) * t + (Z - z) / len * 0.015, y,
        z + (Z - z) * t - (X - x) / len * 0.015]
      for (const t of [0.26, 0.42, 0.58]) {
        const bottom = Math.max(ground(x + (X - x) * t, z + (Z - z) * t) + 0.3, top - 1.65)
        shell.quad(at(t, bottom), at(t, top - 0.45), at(t + 0.06, top - 0.45), at(t + 0.06, bottom), 0x545454)
      }
    }
  }
  for (const [a, b, c] of ShapeUtils.triangulateShape(loop, [])) {
    const v = i => [loop[i].x, top, loop[i].y]
    shell.face(v(c), v(b), v(a), null, 0xc6c4bf, -1, 0, 0, 0, 1, 1, 1)
  }
}
