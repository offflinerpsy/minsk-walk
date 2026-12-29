// OSM-derived pool extents and pedestrian ring in data/city.json (metres, +Z south).
export const center = [639.9, 39.85],
  radius = 9.06,
  rim = 0.29
export const parkJoin = [629.6, 52.3]
export const shorePath = [640.1, 54.6]
export const heights = { base: -0.29, coping: 0.56, water: 0.36 }
export const getWgs = ([x, z]) => [53.907 - z / 111300, 27.557 + x / 65700]
export const atBasin = (x, z) =>
  Math.abs(x - center[0]) < radius + 0.26 &&
  Math.hypot(x - center[0], z - center[1]) < radius + 0.26
// Local axes: u along the two kneeling figures; v points outward on their side of the bowl.
export const bronze = (u, v) => [-4.65 + 0.62 * u - 0.785 * v, -3.65 - 0.785 * u - 0.62 * v]
// Both geotagged references invert the old left/right arrangement. Retain
// the cluster footprint; distinguish the longer, low lean from the high pose.
export const sculptureCentres={raised:1.18,lower:-1.18}
export const figures=[sculptureCentres.raised,sculptureCentres.lower].map(u=>bronze(u,0))
const swept=[...figures,...[.52,.87,1.24,1.61,2.04,2.42].map(b=>bronze(sculptureCentres.lower-.47,-b))]

export const nearFigures = (x, z, gap = 1.43) =>
  swept.some(([a, b],i) => Math.hypot(x - a, z - b) < (i<2?gap:gap*.69))
export const jet = (angle, t, delta = 0) => {
  const r = 8.52 - 5.36 * t,
    a = angle + delta * t
  return [r * Math.cos(a), 0.39 + 4 * 3.06 * t * (1 - t), r * Math.sin(a)]
}
// Video establishes perimeter arcs and a central plume, not a nozzle inventory.
// Preserve clearance from the abstract sculpture on the group side of the ring.
export const jetAngles = Array.from({ length: 72 }, (_, i) => (i * Math.PI) / 36).filter((a) =>
  Array.from({ length: 65 }, (_, i) => jet(a, i / 64)).every(
    ([x, y, z]) => !nearFigures(x, z, 1.55),
  ),
)
export const cameraViews = [
  ['Ось от памятника', [637.3, 73.3, 1.65, 639.9, 39.85, 1.31]],
  ['На кромке', [630.7, 48.9, 1.07, 638.1, 38.45, 0.67]],
  ['Слева от фигур', [624.7, 32.1, 1.65, 635.2, 36.2, 1.62]],
  ['С другой стороны', [645.2, 29.25, 1.65, 635.56, 36.58, 1.54]],
  ['Над венком', [630.4, 34.3, 1.65, 635.28, 36.42, 1.57]],
  ['К проспекту', [643.8, 25.5, 1.65, 633.4, 66, 1.43]],
  ['Возврат на аллею', [629.6, 52.3, 1.65, 612, 70, 1.55]],
]
export function stillName(i, phase, on = true) {
  return (
    'visits/vianok-fountain-' +
    (i + 1) +
    (!on ? '-still' : '') +
    ['', '-dusk', '-night'][phase] +
    '.webp'
  )
}
// Trace the captured footpath, not the bowl polygon. First and last are the
// actual shared node for the park visit. Both walking directions use one line.
export const loop = [
  [629.6, 52.3],
  [626.7, 49.8],
  [624.5, 46.7],
  [623.2, 43.2],
  [622.8, 39.4],
  [623.3, 35.7],
  [624.7, 32.1],
  [626.7, 29.4],
  [629.3, 27.1],
  [632.3, 25.5],
  [636.1, 24.5],
  [640, 24.5],
  [643.8, 25.5],
  [647.2, 27.4],
  [650, 30.2],
  [652, 33.5],
  [653, 37.3],
  [653.1, 41.2],
  [652.2, 44.9],
  [650.3, 48.6],
  [647.4, 51.5],
  [643.9, 53.6],
  [640.1, 54.6],
  [636.5, 54.7],
  [632.9, 53.9],
  [629.6, 52.3],
]
const lens = loop.slice(1).map(([x, z], i) => Math.hypot(x - loop[i][0], z - loop[i][1]))
export const ringLength = lens.reduce((a, b) => a + b)
export function ringPose(m) {
  m = Math.max(0, Math.min(m, ringLength))
  let i = 0
  while (i < lens.length - 1 && m > lens[i]) m -= lens[i++]
  const t = Math.min(1, m / lens[i]),
    [x, z] = loop[i]
  return [x + (loop[i + 1][0] - x) * t, z + (loop[i + 1][1] - z) * t, 1.65, 636.7, 37.2, 1.45]
}
