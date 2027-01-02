import { portalLight } from './stationPortal13.js'
// One shared landmark pass. These surface codes are scoped to the station,
// south of the seeded old-town glass and below codes used on the avenue.
const ivory = 0xdddcd6,
  tile = 0xc0b9ac,
  mirror = 0x97a3ac,
  sky = 0xc3e0f0,
  white = 0xfff9df,
  amber = 0xffb844,
  green = 0x8acc7a,
  red = 0x90282d,
  blue = 0x122546,
  ink = 0x17212a,
  charcoal = 0x2b3037,
  putty = 0x87837e,
  granite = 0xaba198,
  ice = 0xa5c5ce,
  edge = 0x525f68
const finishes = new Map([
  [tile, 236],
  [mirror, 237],
  [sky, 238],
  [white, 239],
  [amber, 239],
  [green, 239],
  [ice, 240],
])
const sides = [-1, 1]
const halfPi = Math.PI / 2

// Project the roof grid on the granite and give stainless steel a grazing highlight.
export const stationHallLight = `
  ${portalLight}
  else if (metre.z>1700. && liteSeed>234.5 && liteSeed<240.5) {
    vec2 hall = mat2(-.954445,.298385,-.298385,-.954445)*(metre.xz-vec2(-403.,1808.));
    float late = min(1.,.6*phase);
    float lightWell = exp(-dot(hall*vec2(.04,.11),hall*vec2(.04,.11)));
    vec3 c = diffuseColor.rgb;
    vec3 hue = mix(vec3(.89,.96,1.),vec3(1.,.76,.51),late);
    vec3 lit = c*hue*(.27+.18*lightWell+.17*max(0.,n.y))*(1.-.38*late);
    if (liteSeed>235.5 && liteSeed<236.5) {
      vec2 cells = hall*1.18;
      vec2 d = abs(fract(cells)-.5);
      float mark = step(7.2,abs(hall.x))*step(abs(hall.x),10.1)*step(fract(cells.x),fract(cells.y));
      float joint = smoothstep(.483,.50,max(d.x,d.y));
      float seam = .98+.09*grain(floor(cells))-.13*joint-.36*mark;
      vec2 g = hall + vec2(1.5,-3.4);
      vec2 grid = vec2(g.x+.43*g.y,g.y-.25*g.x);
      vec2 rib = abs(fract(grid*.394)-.5);
      float patchLight = (1.-smoothstep(3.2,4.3,abs(grid.y)))*(1.-smoothstep(9.,12.,abs(grid.x)));
      float shade = smoothstep(.408,.494,max(rib.x,rib.y));
      shade = max(shade,.85*smoothstep(.41,.488,abs(fract((grid.x+grid.y)*.197)-.5)));
      lit += c*patchLight*(1.-late)*(.32+1.15*(1.-shade))+vec3(.091,.117,.14)*exp(-.12*abs(hall.y+3.));
      lit *= seam;
      diffuseColor.rgb *= seam;
    } else if (liteSeed>236.5 && liteSeed<237.5) {
      vec3 r = reflect(normalize(metre-cameraPosition),n);
      float stripe = sin(15.*r.x+6.*r.y+3.*r.z);
      float strip = smoothstep(.32,.93,stripe);
      float rim = pow(max(0.,1.-abs(dot(r, n))),3.);
      lit = hue*(.045+.32*strip+.47*rim+.25*max(0.,r.y))*(1.-.3*late);
    } else if (liteSeed>237.5 && liteSeed<238.5) {
      lit = mix(vec3(1.62,1.83,1.9),vec3(.037,.089,.172),late);
    } else if (liteSeed>238.5 && liteSeed<239.5) {
      lit = c*(1.15+.38*late);
    } else if (liteSeed>239.5) {
      lit += vec3(.11,.17,.22)*lightWell;
    }
    totalEmissiveRadiance = lit;
  }
`

function lantern(g, x, z, h) {
  const p = g.child(x, 0, z)
  p.cylinder(mirror, 0, h / 2, 0, 0.047, h, 0.033, 8)
  p.cylinder(edge, 0, 0.085, 0, 0.115, 0.17, 0.07, 8)
  for (const s of [-1, 0, 1]) {
    const y = h - (s ? 0.22 : 0)
    p.bar(mirror, 0, h - 0.53, s * 0.32, y + 0.13, 0, 0.038, 0.043)
    p.cylinder(mirror, s * 0.32, y + 0.14, 0, 0.085, 0.075, 0.06, 8)
    for (let j = 0; j < 4; j++) {
      const a = Math.PI * (j / 4 - 0.5),
        b = a + Math.PI / 4,
        r = 0.157
      p.cylinder(
        white,
        s * 0.32,
        y + (r * (Math.sin(a) + Math.sin(b))) / 2,
        0,
        Math.max(0.005, r * Math.cos(a)),
        r * (Math.sin(b) - Math.sin(a)),
        Math.max(0.005, r * Math.cos(b)),
        8,
      )
    }
  }
}
function greenery(g, x, z) {
  g.cylinder(putty, x, 0.26, z, 0.25, 0.52, 0.36, 8)
  g.cylinder(mirror, x, 0.49, z, 0.37, 0.085, 0.37, 8)
  for (let j = 0; j < 21; j++) {
    const a = j * 2.39996,
      len = 0.24 + 0.137 * (j % 3),
      h = 0.75 + 0.11 * (j % 5)
    const s = Math.sin(a),
      c = Math.cos(a)
    g.face(
      [0x315e3c, 0x57814a, 0x224835][j % 3],
      [x, 0.51, z],
      [x + len * c * 0.64 - s * 0.1, h, z + len * s * 0.64 + c * 0.1],
      [x + len * c, h + 0.11, z + len * s],
      [x + len * c * 0.64 + s * 0.1, h, z + len * s * 0.64 - c * 0.1],
    )
  }
}

function stairway(g) {
  // Two escalators between the flights to the elevated concourse.
  for (const s of sides) {
    const p = g.child(s * 0.88, 0, 0)
    for (let i = 0; i < 30; i++) {
      const h = (i + 1) * 0.166,
        z = 0.61 - i * 0.295
      for (const [x, w, color] of [
        [0, 1.61, charcoal],
        [s * 2.69, 3.46, granite],
      ]) {
        p.face(
          color,
          [x - w / 2, h, z],
          [x + w / 2, h, z],
          [x + w / 2, h, z - 0.296],
          [x - w / 2, h, z - 0.296],
        )
        p.front(i % 2 ? edge : putty, x, h - 0.084, z, w, 0.168)
        p.front(x ? ivory : ink, x, h - 0.014, z + 0.006, w, 0.021)
      }
    }
    for (const x of [s * 0.81, s * 0.96, s * 4.41]) {
      const q = g.child(s * 0.88 + x, 0, 0.6, halfPi)
      q.bar(mirror, 0, 0.03, 8.85, 5.01, 0, 0.15, 0.07)
      q.bar(edge, 0, 1.1, 8.85, 6.08, 0, 0.087, 0.08)
      q.bar(mirror, 0, 1.156, 8.85, 6.136, 0, 0.033, 0.076)
      for (let i = 0; i <= 8; i++) q.box(edge, 1.10625 * i, 0.571 + 0.6225 * i, 0, 0.042, 1.08, 0.046)
    }
  }
  const mid = g.child(0, 0, 0.6, halfPi)
  mid.bar(ink, 0, 0.58, 8.85, 5.56, 0, 1.02, 0.147)
  mid.bar(mirror, 0, 1.12, 8.85, 6.1, 0, 0.054, 0.148)
  g.box(granite, 0, 4.87, -9.88, 10.86, 0.22, 3.44)
  g.box(charcoal, 0, 2.37, -10, 10.65, 4.8, 3.44)
  for (const s of sides) {
    const p = g.child(s * 5.288, 0, 0.61, halfPi)
    p.face(putty, [0, 0, 0], [8.85, 0, 0], [8.85, 4.98, 0])
    g.cylinder(mirror, s * 5.7, 5.12, -7.93, 0.36, 10.24, 0.36, 16)
    g.cylinder(ink, s * 5.7, 0.18, -7.93, 0.4, 0.36, 0.4, 12)
  }
  g.front(ink, 0, 6.81, -11.31, 11.8, 3.68)
  for (let i = -3; i <= 3; i++) {
    g.front(edge, i * 1.52, 6.43, -11.265, 1.45, 2.88)
    g.front(blue, i * 1.52, 6.76, -11.23, 1.286, 1.92)
    g.front(amber, i * 1.52, 7.54, -11.2, 0.83, 0.045)
  }
}

function board(g, sign) {
  // Abstract luminous cells. No fake departure times or live traffic feed.
  g.box(mirror, 0, 5.04, 0.025, 13.62, 3.38, 0.125)
  g.front(ink, 0, 5.04, 0.096, 13.32, 3.1)
  for (const s of sides) {
    const p = g.child(s * 3.29, 0, 0.104)
    p.front(blue, 0, 6.29, 0.008, 6.49, 0.44)
    sign(p, s < 0 ? 'ПРИБЫТИЕ' : 'ОТПРАВЛЕНИЕ', 0, 6.29, 0.027, 0.19, amber)
    for (let i = 0; i < 9; i++) {
      if (i % 2 === 0) p.front(0x203438, 0, 5.9 - i * 0.261, 0.014, 6.47, 0.24)
      for (let j = 0; j < 4; j++) {
        const x = [-3.09, -2.01, 0.87, 2.21][j],
          length = [6, 10 + (i % 5), 7, 4][j]
        for (let k = 0; k < length; k++) {
          const h = 0.053 + 0.036 * ((k * 3 + i * 7 + j) % 3)
          p.front(i === 3 ? amber : green, x + 0.115 * k, 5.9 - i * 0.261, 0.022, 0.081, h)
        }
      }
    }
  }
  g.front(blue, 0, 3.135, 0.082, 13.05, 0.547)
  sign(g, 'К ПОЕЗДАМ', 0, 3.14, 0.1, 0.254, white)
}

function deck(g, w, lit) {
  g.box(mirror, 0, 0, -1.1, w, 0.69, 2.2)
  g.front(red, 0, 0.32, 0.01, w, 0.081)
  g.front(red, 0, -0.325, 0.01, w, 0.081)
  g.box(mirror, 0, 1.408, 0, w, 0.067, 0.067)
  for (let k = -w / 2; k < w / 2 + 0.01; k += 1.6) {
    g.cylinder(mirror, k, 0.885, 0, 0.025, 1.08, 0.025, 6)
    if (lit) g.cylinder(white, k, -0.362, -1.05, 0.114, 0.049, 0.114, 8)
  }
  for (let i = 0; i < 6; i++) greenery(g.child(0, 0.346, 0), ((i - 2.5) * w) / 6, -0.72)
}
function roof(g) {
  // Sloped opal roof lights and exposed triangular steel trusses.
  for (const s of sides) {
    g.face(sky, [-19, 16.79, 0], [19, 16.79, 0], [19, 13.18, s * 6.69], [-19, 13.18, s * 6.69])
    g.face(
      ivory,
      [-19, 13.18, s * 6.69],
      [19, 13.18, s * 6.69],
      [19, 13.18, s * 13],
      [-19, 13.18, s * 13],
    )
    for (let i = 0; i < 5; i++) g.box(ivory, 0, 16.73 - i * 0.9025, i * s * 1.6725, 38, 0.093, 0.088)
    for (let i = -6; i <= 6; i++) {
      const p = g.child(i * 3, 0, 0, halfPi)
      p.bar(ivory, 0, 16.66, s * 6.69, 13.05, 0, 0.156, 0.116)
      p.bar(ivory, 0, 14.75, s * 6.69, 13.05, 0, 0.155, 0.135)
      for (let j = 0; j < 4; j++) {
        const y = (k) => (k % 2 ? 16.66 - k * 0.9025 : 14.75 - k * 0.425)
        p.bar(ivory, s * j * 1.6725, y(j), s * (j + 1) * 1.6725, y(j + 1), 0, 0.114, 0.109)
      }
      p.box(ivory, s * 6.72, 11.2, 0, 0.153, 3.94, 0.151)
      p.bar(ivory, s * 6.72, 11.23, s * 4.5, 13.58, 0, 0.16, 0.12)
    }
    for (let j = 0; j < 7; j++) g.box(putty, 0, 13.13, s * (6.8 + j), 38, 0.025, 0.024)
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 7.5
    g.box(ivory, x, 14.71, 0, 7.53, 0.16, 0.16)
    g.bar(ivory, x - 3.75, 14.71, x, 16.65, 0, 0.148, 0.118)
    g.bar(ivory, x, 16.65, x + 3.75, 14.71, 0, 0.148, 0.118)
  }
}

export function stationHall(frame, sign) {
  // Lift the finished floor above the surrounding terrain and the exterior steps.
  const g = frame.child(0, 0.94, 0)
  g.face(tile, [-19, 0, 12.9], [19, 0, 12.9], [19, 0, -11.6], [-19, 0, -11.6])
  for (const s of sides) {
    const wall = g.child(s * 18.86, 0, 0.58, -s * halfPi)
    wall.front(ivory, 0, 8.5, 0, 24.56, 17)
    wall.front(ink, 0, 1.39, 0.044, 19, 2.77)
    for (let j = -7; j <= 7; j++) wall.front(edge, j * 1.22, 1.32, 0.06, 1.12, 2.64)
    wall.front(red, 0, 7.37, 0.02, 24.5, 0.167)
    board(wall.child(-s * 3.75, 0, 0.2), sign)
    const back = g.child(s * 11.6, 0, -11.47)
    back.front(ivory, 0, 7, 0, 15, 14)
    back.front(charcoal, 0, 1.78, 0.06, 11.1, 3.56)
    back.front(blue, 0, 3.07, 0.09, 9.94, 0.51)
    sign(back, 'К ПОЕЗДАМ', 0, 3.07, 0.13, 0.269, amber)
    back.front(red, 0, 3.64, 0.038, 14, 0.157)
    for (let k = -3; k <= 3; k++) {
      back.front(edge, k * 1.5, 1.39, 0.11, 1.41, 2.74)
      back.front(ink, k * 1.5, 1.59, 0.12, 1.31, 1.97)
    }
    back.front(blue, 0, 5.77, 0.01, 11.9, 3.37)
    for (let i = -5; i <= 5; i++) back.box(mirror, i * 1.13, 5.77, 0.089, 0.091, 3.39, 0.118)
    back.box(mirror, 0, 4.35, 0.96, 12.7, 0.68, 1.86)
    back.front(red, 0, 4.64, 1.91, 12.7, 0.081)
    for (let k = -2; k <= 2; k++) greenery(back.child(0, 4.695, 0), k * 2.5, 1.25)
    for (let i = 0; i < 4; i++) {
      const p = g.child(s * 9.52 + i * 1.2 - 1.8, 0, -4.53)
      p.box(red, 0, 0.47, 0, 1.13, 0.17, 0.61)
      p.box(red, 0, 0.76, -0.28, 1.13, 0.59, 0.119)
      p.box(mirror, 0, 0.26, 0, 0.142, 0.52, 0.39)
    }
    for (const k of [-1, 1]) {
      const x = s * 13.96
      g.cylinder(mirror, x, 4.46, k * 7.23, 0.326, 8.92, 0.326, 16)
      g.cylinder(charcoal, x, 0.18, k * 7.23, 0.361, 0.36, 0.361, 12)
      if (k === -1) lantern(g, s * 7.58, -2.16, 3.41)
      else greenery(g, x, 6.61)
    }
  }
  const doors = g.child(0, 0, 12.57, Math.PI)
  doors.front(ivory, 0, 7, 0, 38, 14)
  doors.front(ice, 0, 7.25, 0.09, 31, 11.42)
  for (let i = -10; i <= 10; i++) doors.box(mirror, i * 1.54, 7.25, 0.18, 0.085, 11.42, 0.095)
  for (let i = 0; i < 7; i++) doors.box(edge, 0, 1.75 + i * 1.79, 0.193, 31, 0.069, 0.096)
  doors.front(red, 0, 1.56, 0.27, 14.7, 3.1)
  for (let i = -4; i <= 4; i++) doors.front(ink, i * 1.56, 1.44, 0.3, 1.419, 2.79)
  g.front(ivory, 0, 11.82, -11.54, 38, 7.29)
  g.front(ink, 0, 6.69, -11.5, 12, 4.17)
  g.front(ice, 0, 11.42, -11.46, 32, 3.3)
  stairway(g)
  roof(g)
  const bridge = g.child(0, 8.5, -6.53)
  deck(bridge, 37.8, true)
  deck(g.child(0, 8.5, 7.36, Math.PI), 37.8, false)
  for (const s of sides) {
    deck(g.child(s * 16.82, 8.5, 0.412, -s * halfPi), 13.91, false)
    lantern(bridge.child(0, 0.35, 0), s * 6.11, -0.54, 2.46)
    lantern(g.child(0, 8.85, 0), s * 5.52, 7.94, 2.46)
    const p = bridge.child(s * 2.4, -0.96, 0.03)
    p.box(blue, 0, 0, 0, 4.53, 0.97, 0.17)
    p.box(edge, 0, 0.53, 0, 0.084, 0.24, 0.085)
    sign(p, s < 0 ? 'ПРИБЫТИЕ' : 'К ПОЕЗДАМ', 0, 0.137, 0.14, 0.215, amber)
    p.front(amber, 0, -0.162, 0.124, 2.99, 0.051)
  }
  const hall = frame.finish()
  hall.name = 'station-hall'
  for (const m of hall.children) m.userData.avenueFinish = finishes.get(m.material.color.getHex()) ?? 235
  return hall
}
