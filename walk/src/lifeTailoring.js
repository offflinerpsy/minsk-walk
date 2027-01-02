import {scarfTrim} from './outerwear21.js'
import * as T from 'three'

// Indexed elliptical rings. Shared vertices smooth cloth and skin but the
// end caps, seams, zips and facial details retain sharp edges.
export function tailored(make, segments = 12) {
  const positions = [], colors = [], indices = [], color = new T.Color()
  const vertex = (x, y, z, shade = 1) => {
    positions.push(x, y, z)
    colors.push(color.r * shade, color.g * shade, color.b * shade)
    return positions.length / 3 - 1
  }
  function face(c, a, b, d, e) {
    color.set(c)
    const i = vertex(...a)
    indices.push(i, vertex(...b), vertex(...d))
    if (e) indices.push(i, i + 2, vertex(...e))
  }
  function box(c, x, y, z, w, h, d) {
    const x0 = x - w / 2, x1 = x + w / 2
    const y0 = y - h / 2, y1 = y + h / 2
    const z0 = z - d / 2, z1 = z + d / 2
    for (const a of [x0,x1]) face(c,[a,y0,z0],[a,y1,z0],[a,y1,z1],[a,y0,z1])
    for (const b of [y0,y1]) face(c,[x0,b,z0],[x1,b,z0],[x1,b,z1],[x0,b,z1])
    for (const f of [z0,z1]) face(c,[x0,y0,f],[x1,y0,f],[x1,y1,f],[x0,y1,f])
  }
  // Profiles use [height, half-width, back, front, bevel (unused), lateral
  // offset, shading, fold amplitude]. Fabric creases stay in limb space.
  function loft(c, ...rows) {
    surface(segments, 1, c, rows)
  }
  loft.rounded = (power, c, ...rows) => surface(segments, power, c, rows)
  loft.detail = (c, ...rows) => surface(8, 1, c, rows)
  function surface(segments, power, c, rows) {
    const curved = x => Math.sign(x) * Math.abs(x) ** power
    color.set(c)
    function ring([y, w, b, f, , x = 0, light = 1, fold = 0]) {
      const start = positions.length / 3
      for (let i = 0; i < segments; i++) {
        const a = i * 2 * Math.PI / segments
        const wave = Math.sin(3*a + 22*y) + .5 * Math.sin(5*a - 15*y)
        const r = fold * wave
        vertex(x + (w + r) * curved(Math.sin(a)), y + r * .65,
          (b + f) / 2 + ((f - b) / 2 + r) * curved(Math.cos(a)), light * (1 + 24*r))
      }
      return start
    }
    let prev
    for (const row of rows) {
      const start = ring(row)
      if (prev !== undefined) for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments
        indices.push(prev+i,prev+j,start+i, start+i,prev+j,start+j)
      }
      prev = start
    }
    const bottom = ring(rows[0]), top = ring(rows.at(-1))
    for (let i = 1; i < segments - 1; i++)
      indices.push(bottom,bottom+i+1,bottom+i, top,top+i,top+i+1)
  }
  make(loft, face, box)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// One monochrome, mipmapped herringbone swatch shared by the wardrobe.
export function fabricMap() {
  const size = 128, data = new Uint8Array(size * size * 4)
  let seed = 183
  for (let y = 0; y < size; ++y) {
    for (let x = 0; x < size; ++x) {
      const i = 4 * (size * y + x)
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const weave = ((x + (x & 8 ? y : -y)) & 3) < 2 ? 10 : -10
      const dye = 201 + weave + (seed >>> 26) * .63 + 3 * Math.cos(y * Math.PI / 8)
      data[i] = data[i+1] = data[i+2] = dye
      data[i+3] = 255
    }
  }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return map
}

export function cloth(make, segments = 12) {
  const geometry = tailored(make, segments)
  const p = geometry.attributes.position, uv = []
  for (let i = 0; i < p.count; i++) {
    uv.push((p.getX(i) + .48 * p.getZ(i)) * 3.5, (p.getY(i) - .34 * p.getZ(i)) * 3.5)
  }
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv,2))
  return geometry
}

export function scarf(loft, face) {
  loft(0xddd2c9,[.421,.067,.101,.161,0,0,.71],[.455,.106,-.036,.17,0,0,.96,.003],
    [.502,.13,-.11,.167,0,0,.95,.004],[.55,.124,-.108,.136],[.59,.085,-.081,.095])
  loft(0xffffff,[.481,.122,-.102,.174,0,0,.66],[.503,.135,-.118,.177,0,0,.97,.002],
    [.525,.134,-.123,.159,0,0,.89,.004],[.543,.128,-.119,.152,0,0,.74,.003],
    [.553,.129,-.117,.15,0,0,.98,.003],[.579,.108,-.098,.121],[.586,.092,-.086,.105])
  // Keep the free end outside the jacket, including the lapels.
  const rows = [[.491,.021,.176],[.374,.038,.168],[.241,.029,.152],
    [.223,.03,.15],[.209,.029,.149],[.201,.028,.148],[.167,.024,.146]]
  for(let i=1;i<rows.length;i++) {
    const [y,x,z] = rows[i-1], [b,v,w] = rows[i]
    const color = i===3 || i===5 ? 0x915455 : 0xffffff
    face(color,[x,y,z],[x+.035,y,z-.002],[v+.035,b,w-.002],[v,b,w])
    face(color,[x+.035,y,z-.002],[x+.076,y+.009,z-.023],[v+.076,b+.009,w-.023],[v+.035,b,w-.002])
  }
  scarfTrim(face)
}

export function satchel(loft,face,box) {
  face(0x664530,[-.155,.506,.092],[-.13,.524,.107],[.027,.325,.151],[0,.308,.151])
  face(0x664530,[0,.308,.151],[.027,.325,.151],[.176,.144,.086],[.143,.131,.103])
  face(0x664530,[-.15,.525,.105],[-.123,.527,.093],[-.1,.547,-.093],[-.137,.528,-.086])
  face(0x664530,[-.137,.528,-.086],[-.1,.547,-.093],[.168,.112,-.101],[.147,.105,-.117])
  loft(0x955836,[-.063,.098,-.19,-.061,0,.132],[-.04,.134,-.202,-.04,0,.132],[.123,.124,-.207,-.039,0,.132],[.17,.098,-.181,-.052,0,.132])
  box(0xc49765,.134,.069,-.201,.029,.046,.011)
}
