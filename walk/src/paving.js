import * as T from 'three'
import { carTrim, shape } from './lifeModels.js'
import { city, ground, rand } from './geo.js'

// Metres along Babrujskaja and towards the Gates. Same axes for the surface,
// kerbs, wheel tracks and lights so they stay registered as the map recentres.
const angle = Math.atan2(0.32, 0.947),
  C = Math.cos(angle),
  S = Math.sin(angle)
const world = (u, v) => [-393 + C * u + S * v, 1766 + S * u - C * v]
function local(x, z) {
  return [C * (x + 393) + S * (z - 1766), S * (x + 393) - C * (z - 1766)]
}

// Derivatives keep mortar joints from crawling when viewed edge-on. Fade
// into the shared terrain before the edge of the square or a distant view.
export const pavingShader = `
  vec2 start = vec2(m.x + 393., -m.y - 1766.);
  vec2 sq = mat2(${C},${S},${S},-${C}) * start;
  vec2 footprint = max(fwidth(sq), vec2(.001));
  float square = 1.-smoothstep(72.,96.,max(abs(sq.x),abs(sq.y-29.)));
  if(square>0. && !roadPaint && col.r>.32 && col.r>col.b*1.14){
    vec2 tile=sq/vec2(.64,.44);
    vec2 edge=abs(fract(tile+.5)-.5)*vec2(.64,.44);
    vec2 seam=1.-smoothstep(vec2(.002),.008+footprint*.62,edge);
    seam*=min(vec2(1.),.017/footprint);
    vec2 joint=abs(fract(tile/10.+.5)-.5)*vec2(6.4,4.4);
    vec2 band=1.-smoothstep(vec2(.135),.16+footprint*.4,joint);
    band*=min(vec2(1.),.24/footprint);
    float inlay=max(band.x,band.y)*(1.-.72*smoothstep(18.,38.,sq.y));
    float slab=(grain(floor(tile))-.5)*(1.-smoothstep(.09,.55,max(footprint.x,footprint.y)));
    vec3 stone=mix(vec3(.74,.79,.85),vec3(1.06,1.12,1.18),inlay);
    stone*=1.+.25*slab+.20*wear+.13*speck+.18*grit*nearFactor-.56*max(seam.x,seam.y);
    vec2 lip=(1.-smoothstep(vec2(.003),vec2(.018)+footprint,edge))*min(vec2(1.),.019/footprint);
    float face=dot(sign(.5-fract(tile))*lip,vec2(.24,-.19));
    stone*=mwSlab(pXZ)*max(.24,1.+.38*flakes+face);
    slope*=.61;
    diffuseColor.rgb*=mix(vec3(1.),stone,square*(1.-smoothstep(90.,180.,dist)));
  }else `

// Project the two existing three-lane carriageways. No barrier is drawn
// where the extract lacks either half, or the road branches at the ends.
function sections() {
  const cuts = new Map()
  for (const [kind, width, , path, name, lanes] of city.roads) {
    if (kind !== 4 || name !== 'Бобруйская улица' || lanes !== 3) continue
    let [a, b] = local(path[0], path[1])
    for (let i = 2; i < path.length; i += 2) {
      const [u, v] = local(path[i], path[i + 1])
      for (let t = Math.max(-96, Math.ceil(Math.min(a, u))); t <= 96 && t < Math.max(a, u); t++) {
        const y = b + ((v - b) * (t - a)) / (u - a)
        if (y < 18 || y > 34) continue
        if (!cuts.has(t)) cuts.set(t, [])
        cuts.get(t).push([y, width])
      }
      a = u
      b = v
    }
  }
  const result = []
  for (let i = -96; i <= 96; i++) {
    const pair = cuts.get(i)
    if (pair?.length !== 2) continue
    const [[a, w], [b, h]] = pair.sort((a, b) => a[0] - b[0])
    if (b - a < 9.2 || b - a > 11.5) continue
    result.push({ i, a, b, left: a - w / 2, right: b + h / 2, center: (a + b) / 2 })
  }
  return result
}
const road = sections()

// Short bay at the east wing, as seen in the 2026 gallery photo. Slot
// dimensions and occupancy are illustrative. Keep the central view open.
const parking = [
  0xdcdedc, 0xa2b1bf, 0, 0x848386, 0xf2efee, 0xa79590, 0, 0xcdd9dd, 0x979896, 0, 0xf2edeb, 0x808c98,
]
const slot = (i) => 17.2 + 2.8 * i

// Draw only when the existing local patch changes. No extra samplers.
export function shadeStreet(c, x, z, r) {
  if (Math.abs(x + 384) > r + 109 || Math.abs(z - 1740) > r + 49) return
  c.save()
  c.lineCap = 'butt'
  function stripe(key, offset, w, color) {
    c.strokeStyle = color
    c.lineWidth = w
    c.beginPath()
    let last
    for (const p of road) {
      const [a, b] = world(p.i, p[key] + offset)
      if (p.i === last + 1) c.lineTo(a, b)
      else c.moveTo(a, b)
      last = p.i
    }
    c.stroke()
  }
  for (const [key, dir, lane] of [
    ['left', 1, 'a'],
    ['right', -1, 'b'],
  ]) {
    for (let n = -1; n <= 1; n++)
      for (const d of [-0.81, 0.81]) {
        stripe(lane, 3.5 * n + d, 0.61, '#25272b13')
        stripe(lane, 3.5 * n + d, 0.32, '#25272b1c')
      }
    stripe(key, 0.18 * dir, 0.48, '#211d1b62')
    stripe(key, -0.61 * dir, 0.39, '#d9bc78')
    stripe(key, -0.61 * dir, 0.06, '#a48a5b')
  }
  stripe('center', 0, 0.38, '#241f1962')
  c.translate(-393, 1766)
  c.rotate(angle)
  c.fillStyle = '#787776'
  c.fillRect(slot(0), -52, slot(parking.length) - slot(0), 6.1)
  for (let i = 0; i <= parking.length; i++) {
    c.fillStyle = '#d0ccbe'
    c.fillRect(slot(i), -51.6, 0.108, 5.5)
    if (parking[i]) {
      c.fillStyle = '#312f2ebb'
      c.fillRect(slot(i) + 0.39, -51.22, 2.05, 4.57)
    }
  }
  c.restore()
}

export function installSquare(scene, globes, light) {
  const boxes = [],
    posts = [],
    skip = new Set(),
    r = rand(832)
  const object = new T.Object3D()
  function box(x, y, z, w, h, d, yaw, color) {
    object.position.set(x, y, z)
    object.rotation.set(0, yaw, 0)
    object.scale.set(w, h, d)
    object.updateMatrix()
    boxes.push([object.matrix.clone(), color])
  }
  const up = new T.Vector3(0, 1, 0)
  function tube(a, b, radius, color) {
    const delta = b.clone().sub(a)
    object.position.lerpVectors(a, b, 0.5)
    object.scale.set(radius, delta.length(), radius)
    object.quaternion.setFromUnitVectors(up, delta.normalize())
    object.updateMatrix()
    posts.push([object.matrix.clone(), color])
  }
  const granite = ['#a59e94', '#bab4a9', '#b2ada6', '#b9b7ad', '#9b9890']
  for (let i = 0; i < road.length; i++) {
    const p = road[i],
      q = road[i + 1]
    const [x, z] = world(p.i, p.center)
    if (p.i % 2 === 0) {
      const y = ground(x, z)
      box(x, y + 0.384, z, 0.061, 0.88, 0.075, -angle, '#595e5f')
      box(x, y + 0.105, z, 0.115, 0.21, 0.136, -angle, '#414747')
      box(x, y + 0.627, z, 0.068, 0.15, 0.081, -angle, p.i % 4 === 0 ? '#bb4435' : '#dbd9cb')
      box(x, y + 0.834, z, 0.084, 0.04, 0.084, -angle, '#d9dcd8')
    }
    if (!q || q.i !== p.i + 1) continue
    for (const key of ['left', 'right', 'center']) {
      const edge = key === 'left' ? -0.1 : key === 'right' ? 0.1 : 0
      const [a, b] = world(p.i + 0.5, (p[key] + q[key]) * 0.5 + edge)
      const yaw = Math.atan(q[key] - p[key]) - angle
      const y = ground(a, b)
      if (key === 'center') {
        for (const h of [0.28, 0.79]) box(a, y + h, b, 1.009, 0.044, 0.05, yaw, '#909598')
      } else {
        box(a, y + 0.03, b, 0.99, 0.207, 0.21, yaw, granite[Math.floor(r() * granite.length)])
      }
    }
  }
  // Twin outreach arms facing the road. Reuse the existing emissive batch
  // and the original lamp nodes, including night pools and bloom.
  for (const node of city.lamps) {
    const [x, z] = node,
      [u, v] = local(x, z)
    if (Math.abs(u) > 115 || !((v > 9 && v < 13) || (v > 38 && v < 42))) continue
    skip.add(node)
    const side = v > 26 ? -1 : 1,
      y = ground(x, z)
    const at = (a, h, b) => new T.Vector3(x + C * a + S * b * side, y + h, z + S * a - C * b * side)
    tube(at(0, -0.18, 0), at(0, 1, 0), 0.184, '#4b5253')
    tube(at(0, 0.8, 0), at(0, 8.86, 0), 0.107, '#858a8a')
    for (const height of [1, 8.12, 8.54])
      tube(at(0, height, 0), at(0, height + 0.14, 0), 0.14, '#474d51')
    for (const sign of [-1, 1]) {
      const a = at(0.42 * sign, 9.35, 0.63),
        b = at(1.16 * sign, 9.89, 1.96),
        tip = at(1.53 * sign, 9.89, 2.56)
      tube(at(0, 8.52, 0), a, 0.057, '#636a6d')
      tube(a, b, 0.049, '#636a6d')
      tube(b, tip, 0.046, '#636a6d')
      const yaw = -angle + Math.atan2(side, 0.6 * sign)
      box(tip.x, tip.y, tip.z, 0.92, 0.126, 0.345, yaw, '#4c5556')
      light(tip.x, tip.y - 0.071, tip.z, 0.417, 0.089, 0.159, yaw, '#fff4de')
      globes.push(tip.x, tip.y - 0.09, tip.z)
    }
  }
  const parked = []
  for (const [i, color] of parking.entries()) {
    if (!color) continue
    const [x, z] = world(slot(i + 0.5), 48.95)
    object.position.set(x, ground(x, z) - 0.018, z)
    object.rotation.set(0, -angle + (i % 3 === 0 ? Math.PI : 0) + 0.09 * (r() - 0.5), 0)
    object.scale.set(0.96, 0.96 + r() * 0.16, 0.93 + r() * 0.08)
    object.updateMatrix()
    parked.push([object.matrix.clone(), color])
  }
  const mat = new T.MeshLambertMaterial()
  function batch(geo, entries, name, material = mat) {
    const mesh = new T.InstancedMesh(geo, material, entries.length)
    for (const [i, [m, c]] of entries.entries()) {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new T.Color(c))
    }
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  batch(new T.BoxGeometry(), boxes, 'Babrujskaja kerbs and railings')
  batch(new T.CylinderGeometry(0.84, 1, 1, 7), posts, 'Babrujskaja lights')
  const cars = shape((loft, face, box) => {
    loft(
      0xffffff,
      [0.19, 0.82, -2.1, 2.08, 0.15],
      [0.42, 0.91, -2.18, 2.18, 0.13],
      [0.9, 0.85, -2.04, 2.02, 0.16],
    )
    loft(0xffffff, [1.38, 0.69, -1.15, 0.5, 0.047], [1.46, 0.64, -1.1, 0.46, 0.073])
    carTrim(loft, face, box)
  })
  batch(
    cars,
    parked,
    'Station parking',
    new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0x616877,
      shininess: 52,
    }),
  )
  return skip
}
