// Local +Z faces the terminal. Detail reference: Kotjara kamenskaja,
// tower-clock.jpg (2007). Distances are an artistic fit to this facade.
const tau = 2 * Math.PI
const edge = 0x74512e, brass = 0xe6b85d, highlight = 0xffecac, shadow = 0x11191f
const hours = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

// Sweep the section of the moulding from the outside towards the centre.
// Each adjacent pair shares a rim, so the metal stays closed from below.
function profile(g, section, count) {
  const at = ([r, z], i) => [r * Math.cos(i * tau / count), r * Math.sin(i * tau / count), z]
  for (let k = 1; k < section.length; k++) {
    const a = section[k - 1], b = section[k]
    for (let i = 0; i < count; i++)
      g.face(b[2], at(a, i), at(a, i + 1), at(b, i + 1), at(b, i))
  }
}

function numerals(g) {
  hours.forEach((text, j) => {
    const a = j * tau / 12, c = Math.cos(a), s = Math.sin(a)
    const point = (x, y, z) => [x * c + y * s, y * c - x * s, z]
    // Raised strokes, dark flanks, narrow chamfers and a broad brass face.
    function stroke(x, u, w, offset = 0) {
      const strip = (d, z) => [point(x + d, 1.16, z + offset), point(u + d, 1.74, z + offset)]
      const rows = [strip(-w, .493), strip(-w, .551), strip(-w*.67, .569),
        strip(w*.67, .569), strip(w, .551), strip(w, .493)]
      for (let k = 0; k < 5; k++) {
        const [b, t] = rows[k], [p, q] = rows[k+1]
        g.face([edge, highlight, brass, 0xbd8644, edge][k], b, p, q, t)
      }
      for (let i = 0; i < 2; i++) {
        const cap = rows.map(row => row[i])
        g.face(i ? highlight : edge, ...(i ? cap.reverse() : cap))
      }
    }
    const widths = [...text].map(ch => ch === 'I' ? .149 : .32)
    let cursor = -widths.reduce((a,b) => a+b) / 2
    for (const [k, ch] of [...text].entries()) {
      const x = cursor + widths[k] / 2
      if (ch === 'I') stroke(x, x, .04)
      else {
        stroke(ch === 'X' ? x + .103 : x, x - .112, .04)
        stroke(ch === 'X' ? x - .103 : x, x + .112, .031, .006)
      }
      cursor += widths[k]
    }
  })
}

export function gateClock(g) {
  // The original picture shows a plain blue-grey field between two rings.
  g.disk(0x293944, 0, 0, .495, 1.905, 1.905, 48)
  profile(g, [[2.46,.49],[2.21,.494,0xbca887],[2.115,.565,0xffe5bc],
    [2.045,.565,edge],[2.003,.62,brass],[1.955,.625,highlight],
    [1.897,.585,brass],[1.897,.49,edge]], 48)
  profile(g, [[1.066,.494],[1.04,.548,edge],[.991,.56,highlight],[.968,.495,brass]], 36)
  numerals(g)
  // Standalone pose 10:10. Both hollow hands have counterweights behind the axle,
  // two separate tapered rails and a small cross brace close to the tip.
  for (const [name,turn,length,z,width] of [['hour',-11/72,1.22,.635,.096],['minute',1/6,1.69,.709,.071]]) {
    // The station builder supplies a pivot. Other callers still receive
    // exactly the same bars in their static, pre-rotated coordinates.
    // On the 2007 view the long hand points to IX. Its rear extends to ~38% of the tip distance.
    const tail = name === 'minute' ? .64 : .475
    const hand = g.clockHand?.(name,turn)
    const a = hand ? 0 : tau * turn, c = Math.cos(a), s = Math.sin(a)
    const pt = (x,y) => [x*c+y*s, y*c-x*s]
    const rail = (p,q,w) => {
      const target = hand ?? g
      target.bar(edge, ...p, ...q, z, w+.014, .052)
      target.bar(highlight, ...p, ...q, z+.029, w)
    }
    for (const side of [-1,1]) {
      const bend = pt(side*width, length*.72)
      rail(pt(side*.036, -tail), bend, .045)
      rail(bend, pt(0,length), .043)
    }
    rail(pt(-width,length*.72), pt(width,length*.72), .034)
    rail(pt(0,-tail), pt(0,.178-tail), .097)
  }
  profile(g, [[.135,.495],[.135,.747,shadow],[.112,.791,brass],[.062,.792,highlight]], 14)
  g.disk(edge,0,0,.792,.062,.062,14)
}
