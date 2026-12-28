// OSM footprints 25327560 and 346312699, with estimated vertical proportions.
import * as T from 'three'
import { glyph } from './station.js'
import { reliefDepth } from './victoryRelief.js'
import { ground } from './geo.js'
const grey = 0xb5aea5,
  granite = 0x948c85,
  dark = 0x343235,
  bronze = 0x534433,
  gold = 0xcba15b
const unit = new T.BoxGeometry(),
  palette = new Map()
function add(g, c, x, y, z, geometry = unit) {
  if (!palette.has(c)) palette.set(c, new T.MeshLambertMaterial({ color: c }))
  const m = new T.Mesh(geometry, palette.get(c))
  m.position.set(x, y, z)
  g.add(m)
  return m
}
function box(g, c, x, y, z, w, h, d) {
  const m = add(g, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function group(x, z, yaw) {
  const g = new T.Group()
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  return g
}
function palace() {
  const g = group(226.35, 409.6, 0.655)
  const glass = 0x34424a,
    slate = 0x696461
  box(g, granite, 0, -0.55, 0, 112, 6.85, 139)
  box(g, glass, 0, 14, 0, 88, 23, 119)
  box(g, grey, 0, 26.2, 0, 112.4, 3.5, 140)
  box(g, slate, 0, 28, 0, 110, 1, 138)
  box(g, granite, 0, 29, 0, 82, 4.5, 103)
  box(g, slate, 0, 31.34, 0, 81, 0.4, 102)
  for (const side of [-1, 1]) {
    const f = group(0, 0, side < 0 ? Math.PI : 0)
    g.add(f)
    for (let k = 0; k < 10; k++)
      box(f, k % 2 ? grey : 0xaca499, 0, 2.77 - 0.118 * k, 70.2 + 0.48 * k, 91 + 0.5 * k, 0.17, 0.54)
    for (let i = -26; i <= 26; i++) box(f, slate, i * 1.63, 14, 59.58, 0.085, 22, 0.14)
    for (let y = 3; y <= 24; y += 2) box(f, 0x706960, 0, y, 59.62, 88, 0.085, 0.16)
    for (let i = -10; i <= 10; i++) {
      const x = i * 2.01
      box(f, 0x262e38, x, 4.6, 60, 1.94, 3.45, 0.3)
      box(f, granite, x, 4.6, 60.22, 0.08, 3.46, 0.16)
      box(f, 0xa48b6f, x, 4.26, 60.32, 1.45, 0.09, 0.09)
    }
    for (let i = -6; i <= 6; i++) {
      const x = i * 8.63,
        z = Math.abs(i) === 3 ? 61.9 : 66.74
      box(f, i % 2 ? grey : 0xbfb6aa, x, 13.64, z, 2.3, 22.1, 5.8)
      box(f, granite, x, 3.47, z, 2.42, 1.28, 6)
      box(f, 0xc2b8a9, x, 24.14, z, 2.56, 1.3, 6.1)
      for (let k = 0; k < 12; k++) box(f, granite, x, 5 + k * 1.6, z + 2.94, 2.28, 0.04, 0.025)
    }
    for (const d of [-1, 1]) {
      box(f, granite, d * 45.2, 13.5, 49, 15, 22.7, 22)
      box(f, 0xb4aca0, d * 53.9, 13.5, 39, 4.3, 22.7, 8)
    }
    for (let i = -7; i <= 7; i++) {
      box(f, grey, 53.6, 13.58, i * 8.7, 4.8, 22.6, 2.28)
      box(f, 0xc2b8a9, 53.6, 24.14, i * 8.7, 4.9, 1.42, 2.54)
    }
    for (let i = -35; i <= 35; i++) box(f, slate, 44.1, 13.5, i * 1.66, 0.18, 22.3, 0.09)
    for (let k = 0; k < 3; k++)
      box(f, k === 1 ? granite : grey, 0, 24.63 + k * 1.61, 69.99, 112.4, 0.15, 0.22)
    for (let i = -15; i <= 15; i++) box(f, granite, i * 3.6, 26.2, 70, 0.046, 3.5, 0.12)
    box(f, slate, 0, 24.2, 69.3, 112.2, 0.4, 1.43)
    box(f, grey, 0, 27.92, 69.72, 113, 0.32, 1.6)
  }
  return g
}
// Letters follow the two curved facades. The red strokes also glow at dusk.
function inscription(g, text, x, z, yaw, top, width) {
  const base = group(x, z, yaw)
  base.position.y = top
  const root = new T.Group()
  root.rotation.y = -g.rotation.y
  root.position
    .copy(g.position)
    .multiplyScalar(-1)
    .applyAxisAngle(new T.Vector3(0, 1, 0), -g.rotation.y)
  g.add(root)
  root.add(base)
  const step = width / (text.length - 1)
  for (let i = 0; i < text.length; i++) {
    const offset = (i - (text.length - 1) * 0.5) * step
    const frame = group(offset, offset ** 2 / 109, -offset / 54.5)
    base.add(frame)
    box(frame, granite, 0, 0.38, 0, step + 0.17, 1.1, 1.02)
    box(frame, 0xf0dfbf, 0, 1, 0, step + 0.17, 0.15, 1.22)
    if (text[i] === ' ') continue
    box(frame, dark, 0, 1.49, -0.13, 0.065, 1.3, 0.075)
    for (const [a, b, c, d] of glyph[text[i]]) {
      const dx = (c - a) * 0.37,
        dy = (b - d) * 0.42
      const m = box(
        frame,
        0xbb2630,
        (+a + +c - 4) * 0.185,
        2.81 + (6 - b - d) * 0.21,
        0.11,
        Math.hypot(dx, dy) + 0.12,
        0.36,
        0.28,
      )
      m.rotation.z = Math.atan2(dy, dx)
    }
  }
}
// The visible face carries three distinct cues: crest, relief, and a small
// bronze sword with laurel on the sloping apron. These are new symbols made
// from simple facets, not a tracing, scan or photographic texture.
function victoryFoot(g) {
  const depth = 2.7, rise = 1.3, front = 5.97, bottom = 1.38
  const apron = add(g, 0x765e53, 0, bottom + rise / 2, 0,
    new T.CylinderGeometry((front-depth)*Math.SQRT2,front*Math.SQRT2,rise,4,1,false,Math.PI/4))
  apron.name='victory-inclined-foot'
  const tablet = new T.Group()
  tablet.name='victory-sword-and-laurel'
  tablet.rotation.x=-Math.atan2(depth,rise)
  tablet.position.set(0,bottom+rise*.57+.045,front-depth*.57+.035)
  g.add(tablet)
  function figure(parent,name,points,color,z) {
    const sh=new T.Shape()
    points.forEach(([x,y],i)=>sh[i?'lineTo':'moveTo'](x,y))
    sh.closePath()
    const mesh=add(parent,color,0,0,z,new T.ExtrudeGeometry(sh,{depth:.045,bevelEnabled:false}))
    mesh.name=name
    return mesh
  }
  const aged=0x745a38, highlight=0xb29161
  figure(tablet,'victory-sword',[[-2.24,.13],[-1.77,-.03],[1.01,-.10],[1.04,-.30],[1.17,-.30],[1.19,-.055],[1.72,-.065],[1.83,-.13],[1.94,-.04],[1.92,.08],[1.77,.13],[1.19,.08],[1.16,.3],[1.02,.3],[1.01,.105],[-1.75,.15]],aged,0)
  figure(tablet,'victory-sword-ridge',[[-2.02,.11],[.96,.075],[.96,.015],[-1.65,.045]],highlight,.053)
  const stem=[[-1.20,-.33],[-.79,-.07],[-.09,.20],[.57,.26],[1.03,.34],[.58,.19],[-.08,.13],[-.76,-.13]]
  figure(tablet,'victory-branch',stem,highlight,.11)
  for(let i=0;i<6;i++){
    const x=-.95+i*.31, y=-.20+.44*Math.sin((i+1)*.24)
    for(const d of [-1,1]){
      const leaf=figure(tablet,'victory-laurel-leaf',[[0,0],[.04,.12*d],[.22,.22*d],[.29,.21*d],[.18,.065*d]],i%2?aged:highlight,.15)
      leaf.position.x=x+(d<0?.11:0);leaf.position.y=y
    }
  }
  // The high emblem belongs to the shaft; leave a stone band between it
  // and the cast. Only its recessed silhouette and raised boss are indicated.
  const crest=new T.Group();crest.name='victory-front-crest'
  crest.position.set(0,9.14,2.47);g.add(crest)
  const shield=[[-1.04,1.34],[-.45,1.24],[0,1.4],[.45,1.24],[1.04,1.34],[1.00,-.4],[.79,-.92],[.4,-1.17],[0,-1.34],[-.4,-1.17],[-.79,-.92],[-1.0,-.4]]
  figure(crest,'victory-crest-outline',shield,0x574b3e,0)
  const inner=figure(crest,'victory-crest-face',shield,0x877760,.057);inner.scale.set(.89,.88,1)
  const medallion=add(crest,0x64553e,0,.04,.13,new T.CircleGeometry(.49,12));medallion.name='victory-crest-centre'
  // Low separate wreaths flank the steps. A schematic symmetrical placement,
  // not a survey of all four centres. Keep the central line to the panel clear.
  for(const x of [-1,1])for(const z of [-1,1]){
    const w=group(x*5.98,z*5.98,Math.atan2(x,z));w.name='victory-perimeter-wreath'
    w.position.y=1.10;g.add(w)
    box(w,0x504749,0,-.21,.14,2.48,.46,2.1)
    const bow=add(w,aged,0,.20,.02,new T.TorusGeometry(.72,.13,6,26))
    bow.rotation.x=-1.15;bow.scale.x=1.23
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      const leaf=add(w,i%2?0x736043:aged,.88*Math.cos(a),.21+.29*Math.sin(a),.02-.66*Math.sin(a),new T.SphereGeometry(1,6,4))
      leaf.scale.set(.23,.09,.14);leaf.rotation.y=a
    }
  }
}
function victory() {
  const g = group(1188.35, -186.25, -0.871)
  // Root elevation is applied by blocks(), lettering is independently level.
  const y = ground(1188.35, -186.25)
  inscription(g, 'ПОДВИГ НАРОДА', 1188, -257.4, 0, ground(1187.15, -279.15) + 18 - y, 41)
  inscription(g, 'БЕССМЕРТЕН', 1256.6, -187.6, -Math.PI / 2, ground(1272.5, -185.1) + 18 - y, 45)
  for (const x of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const z = 24 + i * 2.45
      const plinth = group(x * 9.4, z, 0)
      const cx = 1188.35 + x * 9.4 * Math.cos(0.871) - z * Math.sin(0.871)
      const cz = -186.25 + x * 9.4 * Math.sin(0.871) + z * Math.cos(0.871)
      plinth.position.y = ground(cx, cz) - y
      g.add(plinth)
      box(plinth, 0x453d3a, 0, 0.31, 0, 1.16, 0.94, 2.31)
      box(plinth, 0x72605a, 0, 0.815, 0, 1.31, 0.12, 2.31)
      box(plinth, gold, -x * 0.59, 0.55, 0, 0.05, 0.09, 1.28)
    }
  for (let i = 0; i < 7; i++)
    box(
      g,
      i % 2 ? 0x625c5b : 0x484442,
      0,
      -0.35 + i * 0.285,
      0,
      18 - i * 1.16,
      i === 0 ? 1.18 : 0.36,
      18 - i * 1.16,
    )
  victoryFoot(g)
  box(g, granite, 0, 4.48, 0, 6.02, 4.8, 6.02)
  box(g, bronze, 0, 6.87, 0, 6.2, 0.28, 6.2)
  box(g, grey, 0, 7.27, 0, 5.64, 0.61, 5.64)
  // Four tapering granite planes, a shallow point and four relief panels.
  const shaft = new T.CylinderGeometry(1.72, 3.52, 27.8, 4, 1, false, Math.PI / 4)
  add(g, 0xaaa49e, 0, 21.36, 0, shaft)
  add(g, grey, 0, 35.56, 0, new T.CylinderGeometry(0.12, 1.75, 2.6, 4, 1, false, Math.PI / 4))
  for (let j = 0; j < 4; j++) {
    const f = group(0, 0, (j * Math.PI) / 2)
    g.add(f)
    box(f, bronze, 0, 4.45, 3.06, 5.1, 3.58, 0.22)
    box(f, 0x42382f, 0, 4.45, 3.19, 4.82, 3.28, 0.1)
    // Raised bronze above stepped dark stone. An abstract cast surface rather
    // than a copy of an artist's figures or an invented face/inscription.
    const field = new T.PlaneGeometry(4.75, 3.17, 114, 76)
    const pts = field.attributes.position, colors = []
    const patina=new T.Color(0x4c4439), polish=new T.Color(0xcdb48a), tint=new T.Color()
    for (let k=0;k<pts.count;k++) {
      const x=pts.getX(k), y=pts.getY(k), depth=reliefDepth(j,x,y)
      pts.setZ(k,depth)
      // High surfaces catch more light, recesses retain a dark patina; no
      // glow or added night spotlight. Keep enough tonal separation on mobile.
      const polishAmount=Math.min(.95,depth*2.55)
      tint.copy(patina).lerp(polish,polishAmount)
      colors.push(tint.r,tint.g,tint.b)
    }
    field.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    field.computeVertexNormals()
    const cast = new T.Mesh(field, new T.MeshLambertMaterial({vertexColors:true}))
    cast.name='victory-cast-'+j
    cast.userData.castPatina=true
    cast.position.set(0,4.45,3.25)
    f.add(cast)
    box(f,0x5e5044,0,2.68,3.20,5.25,.16,.28)
    box(f,0x7a6c5e,0,6.25,3.20,5.26,.14,.30)
    for (const side of [-1, 1]) box(f, 0x736b60, side * 2.67, 4.43, 3.095, 0.19, 3.9, 0.29)
    for (let i = 1; i < 19; i++)
      box(f, granite, 0, 7.52 + 1.39 * i, 2.493 - 0.0636 * i, 4.96 - 0.127 * i, 0.028, 0.025)
    function star(radius, color, z) {
      const s = new T.Shape()
      for (let i = 0; i < 10; i++) {
        const t = (i * Math.PI) / 5,
          r = i % 2 === 0 ? radius : radius * 0.48
        s[i ? 'lineTo' : 'moveTo'](Math.sin(t) * r, Math.cos(t) * r)
      }
      s.closePath()
      add(f, color, 0, 35.83, z, new T.ExtrudeGeometry(s, { depth: 0.095, bevelEnabled: false }))
    }
    star(2.41, gold, 1.18)
    star(2.17, 0xa3322d, 1.28)
    for (const [r, z, c] of [
      [1.06, 1.42, gold],
      [0.87, 1.52, 0x6390a3],
      [0.54, 1.57, gold],
    ])
      add(f, c, 0, 35.83, z, new T.CircleGeometry(r, 24))
  }
  // Recess in a polished red stone surround appears square, not a raised bowl.
  box(g,0x543a35,0,.20,10.9,3.30,.24,3.30)
  box(g,0x272528,0,.33,10.9,2.65,.025,2.65)
  for (const sign of [-1,1]) {
    box(g,0x89695f,sign*1.49,.35,10.9,.33,.12,3.30)
    box(g,0x866258,0,.35,10.9+sign*1.49,2.68,.12,.33)
  }
  for (let k = 0; k < 6; k++)
    add(
      g,
      k % 2 ? 0xed781f : 0xf6b940,
      Math.sin(k) * 0.29,
      0.7,
      10.9 + 0.27 * Math.cos(k),
      new T.ConeGeometry(0.24, 0.9 + 0.23 * Math.cos(k), 6),
    ).rotation.z = 0.38 * Math.sin(k)
  return g
}
export const squares = [
  { id: 'october', skip: [25327560], make: palace, view: [266, 575, 52, 248, 442, 13, 306, 512, 14] },
  {
    id: 'victory',
    skip: [346312699],
    make: victory,
    view: [1085, -145, 50, 1188, -186, 14, 1140, -145, 16],
  },
]
