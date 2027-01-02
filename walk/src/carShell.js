// Tinted skin and recessed wheel liners. The two wheel openings are cut into each quarter panel. All
// coordinates are in metres in the same local frame as the rotating wheels.
export const carShell = (estate = false) => (loft, face, box) => {
  const white = 0xffffff, shade = 0xf6f6f6, sill = 0xbcbcbc
  const rear = estate ? -1.98 : -1.75, roofBack = estate ? -1.74 : -1.12
  const h = estate ? 1.5 : 1.39
  loft(white,
    [h - .012, .691, roofBack - .022, .512, .048],
    [h + .029, .673, roofBack + .003, .482, .066],
    [h + .059, .618, roofBack + .062, .434, .094],
    [h + .078, .488, roofBack + .217, .291, .115],
  )

  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    const strip = (a, b, colors) => {
      for (let i = 1; i < a.length; i++)
        face(colors[i - 1], a[i - 1], a[i], b[i], b[i - 1])
    }
    // Three straight runs between the curved wings. The lower edge rolls
    // inwards under the rocker. Keep the outer skin just inside the door cuts.
    const panel = z => [p(.832, .19, z), p(.908, .33, z), p(.869, .79, z)]
    const radius = .42
    const axles = [-1.4, 1.39]
    const rearCorner = estate ? -1.98 : -1.94
    let last = rearCorner
    for (const z of axles) {
      strip(panel(last), panel(z - radius), [sill, white])
      last = z + radius
      // The back of the well sits 47 mm inside the tyre's inner sidewall.
      // Tuck the corners behind the return to seal the opening at oblique views.
      const inset = .665, liner = 0x252525
      const back = (dy, dz) => p(inset, .33 + dy, z + dz)
      face(liner, back(-.14, -.38), back(.20, -.38), back(.20, .38), back(-.14, .38))
      face(liner, back(.20, -.38), back(.38, -.20), back(.38, .20), back(.20, .38))
      // Project the root of the raised lip onto the plane of the adjacent
      // quarter panel so the flat-shaded triangles share a continuous normal.
      const arch = (angle, drop = 0) => {
        const point = (x, r) => p(x, .33 + Math.cos(angle) * r - drop, z + Math.sin(angle) * r)
        const wing = point(.908 - (.908 - .869) * radius * Math.cos(angle) / (.79 - .33) - drop * .076 / .14, radius)
        return [point(inset, .38), point(.938 - drop * .36, .38), wing, p(.869, .79, wing[2])]
      }
      const half = Math.PI / 2
      let prev = arch(-half)
      strip(arch(-half, .14).slice(0, 3), prev, [liner, shade])
      for (let i = 1; i <= 10; i++) {
        const next = arch(-half + i * Math.PI / 10)
        strip(prev, next, [liner, white, shade])
        prev = next
      }
      strip(prev.slice(0, 3), arch(half, .14), [liner, shade])
    }
    strip(panel(last), panel(1.94), [sill, white])
    const flank = z => [p(.869, .79, z), p(.877, .818, z), p(.85, .9, z)]
    strip(flank(rearCorner), flank(1.94), [shade, white])

    for (const d of [-1, 1]) {
      const front = d > 0, end = front ? 2.175 : 2.17
      const base = front ? 1.2 : rear, top = front ? .49 : roofBack
      const deck = front ? 2.01 : 2.046
      const at = (x, y, length) => p(x, y, d * length)
      // Roll the bumper corners back from the lamp plane to the wings.
      const corner = [
        at(.81, .19, 2.037), at(.876, .33, 2.098), at(.851, .79, 2.078),
        at(.851, .818, 2.077), at(.79, .9, 1.99),
      ]
      const nose = [
        at(.701, .19, 2.084), at(.752, .33, end), at(.732, .79, end-.016),
        at(.728, .818, end - .043), at(.693, .9, deck),
      ]
      const turn = front ? 1.94 : rearCorner
      const side = [...panel(turn).slice(0, 2), ...flank(turn)]
      const tones = [sill, shade, 0xe0e0e0, white]
      strip(side, corner, tones)
      strip(corner, nose, tones)
      if (s > 0) strip(nose, nose.map(([x, y, z]) => [-x, y, z]), tones)
      // Tapered bonnet pressings fade out at both ends. Leave the passenger
      // compartment open so the interior remains visible through the windows.
      const length = deck - Math.abs(base)
      const section = (t, lift) => {
        const z = Math.abs(base) + length * t
        return [
          at(0, .9 + lift * .64, z), at(.49 - .118 * t, .9 + lift, z),
          at(.553 - .1 * t, .9 + lift * .35, z), at(.693, .9, z),
        ]
      }
      // Concentrate sections on the leading edge rather than folding
      // the entire hood about a single transverse crease.
      const bands = front ? [[0,0],[.41,.046],[.78,.029],[1,0]] : [[0,0],[1,0]]
      for(let i=1;i<bands.length;i++)
        strip(section(...bands[i-1]),section(...bands[i]),[white,shade,white])
      const inner = p(.693, .9, base)
      face(white, inner, nose[4], corner[4], side[4])
      if (turn !== base) face(white, inner, side[4], p(.85, .9, base))

      // Wrap the A and rear pillars around the screen instead of laying
      // flat white stripes across the side glass.
      const pillar = (x, y, z, width) => [
        p(x + .008, y, z - d * width), p(x + .012, y, z - d * .019),
        p(x - .02, y, z + d * .014), p(x - .066, y, z + d * .014),
      ]
      strip(pillar(.85, .895, base, front ? .089 : estate ? .155 : .269),
        pillar(.67, h + .01, top, front ? .081 : .144), [white, white, shade])
    }

    // The pedestal flares down into the door skin. Its open ends are
    // buried in the shoulder and the mirror housing respectively.
    const root = [[.792,.892,1.003],[.849,.892,1.003],[.849,.892,.886],[.792,.892,.886]]
    const tip = [[.926,.991,.944],[.961,.991,.944],[.961,.991,.909],[.926,.991,.909]]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      face(0x505050,p(...root[i]),p(...root[j]),p(...tip[j]),p(...tip[i]))
    }
    const rim = [[.894,.969],[1.048,.957],[1.082,.979],[1.073,1.036],
      [1.03,1.059],[.927,1.051],[.891,1.026]]
    const lip = rim.map(([x,y]) => p(x,y,.86-(x-.9)*.13))
    const cap = rim.map(([x,y]) => p(.984+(x-.984)*.77,1.01+(y-1.01)*.82,.967-(x-.92)*.12))
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length
      face(i<2?0x646464:white,lip[i],lip[j],cap[j],cap[i])
      face(white,cap[i],cap[j],p(.981,1.018,1.004))
      if(i>0&&j)face(0x464646,lip[0],lip[j],lip[i])
    }
  }
}
