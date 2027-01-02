import * as T from 'three'
import { passages, surface } from './geo.js'
import { halfWidth as h } from './underpasses.js'

const height = 3.12
const wall = 0,
  paving = 1,
  ceiling = 2,
  stone = 3,
  metal = 4,
  lamp = 5

// Local coordinates keep joints, reflected highlights and the light pools
// locked to the geometry. No shadow maps or new dynamic lights underground.
function finish(c, night, spacing) {
  const material = new T.MeshBasicMaterial()
  material.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.uniforms.hall = { value: new T.Vector4(c.down, c.length - c.up, spacing, c.down ? 1 : 0) }
    s.uniforms.farExit = { value: c.up ? 1 : 0 }
    const vars = 'varying vec3 localPos,face; varying float kind;\n'
    s.vertexShader =
      vars +
      'attribute float finishType;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    localPos=(instanceMatrix*vec4(position,1.)).xyz;
    face=normal;
    kind=finishType;
    `,
      )
    s.fragmentShader =
      vars +
      `
      uniform float night,farExit;
      uniform vec4 hall;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float grout(vec2 p,vec2 tile,float width){
        vec2 footprint=max(fwidth(p),vec2(.0001));
        vec2 edge=abs(fract(p/tile+.5)-.5)*tile;
        vec2 line=(1.-smoothstep(vec2(.001),width+.6*footprint,edge))*min(vec2(1.),width/footprint);
        return max(line.x,line.y);
      }
    ` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 p=localPos;
      float r=abs(p.z);
      vec2 uv=abs(face.y)>.5?p.xz:abs(face.x)>.5?p.zy:p.xy;
      float noise=hash(floor(uv*90.))-.5;
      float blend=1.-smoothstep(.008,.045,max(fwidth(uv.x),fwidth(uv.y)));
      float lit=pow(.5-.5*cos((p.x-hall.x)*6.28318/hall.z),2.);
      float along=max((hall.x-p.x)*hall.w,(p.x-hall.y)*farExit);
      float sky=smoothstep(-1.,3.5,along);
      float dl=sky*(1.-night);
      vec3 wash=mix(vec3(.55,.52,.48)+lit*vec3(.58,.56,.5),vec3(.20,.25,.37),sky);
      wash+=dl*vec3(.86,.8,.71);
      float side=1.-smoothstep(1.7,2.18,r);
      if(kind<.5){
        vec2 slab=vec2(1.07,.54);
        float pat=hash(floor(uv/slab));
        wash*=1.-.42*grout(uv,slab,.008)+.15*(pat-.5);
        wash*=.75+.25*smoothstep(.08,1.7,p.y);
        if(p.y<.54 || (p.y>2.57&&p.y<2.71)) wash*=vec3(.35,.255,.25);
        wash+=vec3(.16,.15,.13)*lit*(1.-sky)*smoothstep(.65,2.8,p.y);
      }else if(kind<1.5){
        float joint=grout(uv,vec2(.68,.72),.009);
        wash*=.57+.43*side;
        wash*=1.-.4*joint+.21*(hash(floor(uv/vec2(.68,.72)))-.5);
        if(r>1.44 && r<1.62)wash*=.35;
        wash+=vec3(.37,.32,.22)*exp(-r*r*2.)*(.25+lit*.75)*(1.-joint);
      }else if(kind<2.5){
        wash*=.67-.23*grout(uv,vec2(2.5,.2),.01);
        wash+=vec3(.68,.64,.54)*lit*exp(-r*r*2.);
      }else if(kind<3.5){
        wash*=face.y>.5?1.:.58;
        float stairPool=abs(fract((along-1.5)/3.6+.5)-.5)*3.6;
        wash+=vec3(.46,.34,.21)*night*sky*exp(-stairPool*stairPool*1.5);
        wash*=1.-.37*grout(uv,vec2(1.2,.65),.006);
      }else if(kind<4.5){
        wash*=face.y>.5?1.5:face.y<-.5?.32:.65;
      }else wash=vec3(1.6);
      diffuseColor.rgb*=wash*(1.+.33*noise*blend);
    `,
      )
  }
  return material
}

function buildCorridor(c, night, labels) {
  const { length, down, up, stairs, xy, floor } = c
  const from = down,
    to = length - up,
    span = to - from
  const lights = Math.max(1, Math.round(span / 3.75)),
    spacing = span / lights
  const blocks = []
  function box(d, y, r, l, b, w, color, type = metal, slope = 0) {
    const m = new T.Matrix4().set(l, 0, 0, d, slope, b, 0, y, 0, 0, w, r, 0, 0, 0, 1)
    blocks.push([m, color, type])
  }
  // The perpendicular GUM halls share two intersections. Offset the
  // overlapping finishes by a few millimetres to avoid depth fighting.
  const bias = c.name === 'avenue' ? 0.006 : 0
  box((from + to) / 2, -0.104 + bias, 0, span + 0.016, 0.208, 2 * h, 0xaba19a, paving)
  box((from + to) / 2, height + 0.12 - bias, 0, span + 0.016, 0.24, 2 * h, 0xd2cdc2, ceiling)
  for (let i = 0; i < lights; i++) {
    const d = from + (i + 0.5) * spacing
    if (c.name === 'avenue' && c.gaps.some(([p]) => Math.abs(p - d) < h + 1)) continue
    box(d, height - 0.065, 0, 2.04, 0.145, 0.43, 0x4c5153)
    box(d, height - 0.149, 0, 1.91, 0.038, 0.325, 0xfff2d3, lamp)
  }
  for (const side of [-1, 1]) {
    function segment(a, b) {
      if (b - a < 0.001) return
      const d = (a + b) / 2
      box(d, height / 2, side * (h + 0.11), b - a + 0.012, height + 0.1, 0.22, 0xd1c1ab, wall)
      box(d, 0.096, side * (h - 0.025), b - a, 0.212, 0.067, 0x484645)
      box(d, 2.63, side * (h - 0.02), b - a, 0.078, 0.05, 0xb4956e)
      box(d, height - 0.08, side * (h - 0.053), b - a, 0.17, 0.125, 0x49433d)
    }
    let a = from
    for (const [mid, s] of c.gaps)
      if (side === s) {
        segment(a, mid - h)
        a = mid + h
      }
    segment(a, to)
  }
  for (const cap of c.caps)
    box(cap < 0 ? -0.11 : length + 0.11, height / 2, 0, 0.22, height + 0.1, h * 2 + 0.4, 0xd1c1ab, wall)
  function wayfinding(at, sign, row, width = 2) {
    box(at, height - 0.4, 0, 0.11, 0.45, width, 0x373f45)
    for (const side of [-1, 1]) box(at, height - 0.09, side * width * 0.36, 0.038, 0.2, 0.038, 0x55545a)
    labels.push([c, at - sign * 0.06, height - 0.4, 0, sign, width - 0.06, 0.39, row])
  }
  for (const s of stairs) {
    const { count, run, edge, sign, rise, depth, split } = s
    const d = (t) => edge + sign * t
    // Centre each riser on the smooth walking profile. Half treads
    // meet the pavement and the hall floor flush at either end.
    for (let i = 0; i <= count; i++) {
      const t = i === 0 ? 0 : depth(i) - s.tread / 2,
        end = i === count ? run : depth(i + 1) - s.tread / 2,
        y = rise * (1 - i / count)
      box(d((t + end) / 2), y - 0.15, 0, end - t + 0.001, 0.3, h * 2 + 0.02, 0xa39a92, stone)
      if (i === count) break
      const warn = i === 0 || i === count - 1 || i === split
      box(d(end - 0.029), y + 0.002, 0, 0.048, 0.012, 2 * h - 0.08, warn ? 0xe4be6b : 0x696966)
    }
    const lip = surface(...xy(d(run))) - floor + 0.81
    box(d(run + 0.148), (height + lip) / 2, 0, 0.315, lip - height, h * 2 + 0.62, 0x89746a, stone)
    box(d(run + 0.148), lip + 0.043, 0, 0.4, 0.09, h * 2 + 0.76, 0xb3a99d, stone)
    box(d(run - 0.02), height + 0.13, 0, 0.06, 0.25, h * 2, 0x564f49)
    box(d(run - 0.05), height + 0.11, 0, 0.025, 0.095, h * 2 - 0.2, 0xffe7bc, lamp)
    for (const side of [-1, 1]) {
      const top = rise + 0.81
      const wallHeight = Math.max(top, lip) + 0.35
      box(
        d(run / 2),
        (top + lip - wallHeight) / 2,
        side * (h + 0.155),
        run,
        wallHeight,
        0.33,
        0x82746e,
        stone,
        sign * (lip - top),
      )
      box(
        d(run / 2),
        (top + lip) / 2 + 0.043,
        side * (h + 0.155),
        run,
        0.092,
        0.385,
        0xb4ada2,
        stone,
        sign * (lip - top),
      )
      const cuts = [0, depth(split), depth(split + 1) - s.tread, run]
      for (let i = 0; i < 3; i++) {
        const a = cuts[i],
          b = cuts[i + 1]
        if (b - a < 0.01) continue
        const ya = s.height(a) - floor,
          yb = s.height(b) - floor
        if (s.ramp && side === sign) {
          for (const rail of [1.1, 1.66]) {
            box(
              d((a + b) / 2),
              (ya + yb) / 2 + rise / (2 * count) + 0.012,
              side * rail,
              b - a,
              0.035,
              0.215,
              0x949692,
              metal,
              sign * (yb - ya),
            )
            for (const rim of [-0.1, 0.1])
              box(
                d((a + b) / 2),
                (ya + yb) / 2 + rise / (2 * count) + 0.038,
                side * (rail + rim),
                b - a,
                0.064,
                0.026,
                0xc9c8c0,
                metal,
                sign * (yb - ya),
              )
          }
        }
        for (const [lift, radius, color] of [
          [0.91, 0.063, 0xe0ddd4],
          [0.858, 0.039, 0x615c56],
        ]) {
          box(
            d((a + b) / 2),
            (ya + yb) / 2 + lift,
            side * (h - 0.142),
            b - a + 0.02,
            radius,
            radius,
            color,
            metal,
            sign * (yb - ya),
          )
        }
      }
      for (let t = 1.5; t < run; t += 3.6) {
        const y = s.height(t) - floor + 0.55
        box(d(t), y, side * (h - 0.019), 0.38, 0.14, 0.045, 0x47464b)
        box(d(t), y, side * (h - 0.044), 0.32, 0.077, 0.009, 0xffe3ae, lamp)
      }
      for (let t = 0.28; t < run; t += 1.64)
        box(d(t), s.height(t) - floor + 0.845, side * (h - 0.067), 0.056, 0.064, 0.17, 0x706c65)
    }
    const near = c.xy(d(0.48), sign * (h + 0.15))
    const y = surface(...near) - floor
    box(d(0.48), y + 1.66, sign * (h + 0.15), 0.083, 1.72, 0.083, 0x928d86)
    box(d(0.48), y + 2.48, sign * (h + 0.15), 0.055, 0.73, 0.73, 0xbcbcba)
    labels.push([c, d(0.437), y + 2.48, sign * (h + 0.15), sign, 0.7, 0.7, 0])
    wayfinding(d(run + 0.85), -sign, s.way === 53039877 ? 6 : 1)
  }
  if (c.name === 'square') wayfinding(c.gaps[0][0] + h + 0.95, -1, 5, 2.45)
  if (c.name === 'north') labels.push([c, length + 2 * h - 0.015, 1.74, 0, 1, 2.94, 0.58, 4])
  if (c.name === 'link') {
    labels.push([c, 0.015, 1.74, 0, -1, 2.94, 0.58, 2])
    labels.push([c, length + h * 2 - 0.01, 1.74, 0, 1, 2.94, 0.58, 3])
  }
  const geometry = new T.BoxGeometry()
  geometry.setAttribute(
    'finishType',
    new T.InstancedBufferAttribute(
      Float32Array.from(blocks, (b) => b[2]),
      1,
    ),
  )
  const mesh = new T.InstancedMesh(geometry, finish(c, night, spacing), blocks.length)
  const [x, z] = xy(0)
  mesh.position.set(x, floor, z)
  mesh.rotation.y = -Math.atan2(c.dz, c.dx)
  blocks.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  mesh.name = 'underpass-' + c.name
  return mesh
}

// One atlas and a single draw for all signs. These are wayfinding aids
// for the walk, not copies of official signs or instructions for travel.
function signs(labels) {
  const atlas = document.createElement('canvas')
  atlas.width = 768
  atlas.height = 1344
  const g = atlas.getContext('2d')
  g.fillStyle = '#1655a3'
  g.fillRect(0, 0, 192, 192)
  g.fillStyle = 'white'
  g.beginPath()
  g.moveTo(96, 14)
  g.lineTo(14, 168)
  g.lineTo(178, 168)
  g.fill()
  g.fillStyle = '#111820'
  for (let i = 0; i < 5; i++) g.fillRect(55 + i * 17, 117 + i * 9, 18, 43 - i * 9)
  g.lineWidth = 8
  g.strokeStyle = g.fillStyle
  g.beginPath()
  g.arc(106, 70, 9, 0, Math.PI * 2)
  g.fill()
  for (const chain of [
    [
      [108, 89],
      [92, 83],
      [78, 94],
    ],
    [
      [101, 85],
      [93, 111],
      [115, 119],
      [115, 138],
    ],
    [
      [94, 108],
      [81, 124],
    ],
    [
      [107, 88],
      [120, 108],
    ],
  ]) {
    g.beginPath()
    for (const p of chain) g.lineTo(...p)
    g.stroke()
  }
  const words = [
    '↑   ВЫХАД',
    '←  пл. Незалежнасці',
    '←  Галоўпаштамт',
    'Галоўпаштамт  →',
    'пл. Незалежнасці  →',
    '↑  ГУМ',
  ]
  g.fillStyle = '#123346'
  g.fillRect(0, 192, 768, 1152)
  g.fillStyle = '#fffbe3'
  g.font = 'bold 63px sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  words.forEach((line, i) => g.fillText(line, 384, 288 + 192 * i, 708))
  const xyz = [],
    uv = [],
    indices = []
  for (const [c, d, y, r, sign, w, b, row] of labels) {
    const i = xyz.length / 3
    for (const [a, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const [x, z] = c.xy(d, r + sign * (a - 0.5) * w)
      xyz.push(x, c.floor + y + (0.5 - j) * b, z)
      uv.push(
        (3 + (row ? 762 : 186) * a) / 768,
        1 - (192 * row + (row ? 20 + 152 * j : 3 + 186 * j)) / atlas.height,
      )
    }
    indices.push(i, i + 2, i + 1, i, i + 3, i + 2)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  const map = new T.CanvasTexture(atlas)
  map.colorSpace = T.SRGBColorSpace
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map }))
}

export function installUnderpasses(scene, night) {
  const labels = []
  for (const c of passages) scene.add(buildCorridor(c, night, labels))
  scene.add(signs(labels))
}
