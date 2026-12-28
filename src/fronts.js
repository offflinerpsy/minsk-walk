// Additional façade studies, referenced to the images in PHOTO-CREDITS.md.
import * as T from 'three'
export function front(id) {
  const g = new T.Group(),
    mats = new Map(),
    cube = new T.BoxGeometry()
  function add(geo, x, y, z, c) {
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
    const mesh = new T.Mesh(geo, mats.get(c))
    mesh.position.set(x, y, z)
    g.add(mesh)
    return mesh
  }
  function box(x, y, z, w, h, d, c) {
    let o = add(cube, x, y, z, c)
    o.scale.set(w, h, d)
    return o
  }
  const milk = 0xfffae9,
    iron = 0x383a3b,
    glass = 0x334855,
    wood = 0x603627,
    roof = 0x574740
  function window(x, y, w, h, z = 0.22) {
    box(x, y, z, w + 0.28, h + 0.32, 0.23, milk)
    box(x, y, z + 0.13, w, h, 0.06, glass)
    box(x, y, z + 0.17, 0.075, h, 0.04, milk)
    box(x, y + h * 0.15, z + 0.17, w, 0.07, 0.04, milk)
    box(x, y - h / 2 - 0.13, z + 0.02, w + 0.45, 0.13, 0.5, milk)
  }
  function round(x, y, z, r, c) {
    add(new T.CylinderGeometry(r, r, 0.12, 24), x, y, z, c).rotation.x = Math.PI / 2
  }
  function pillar(x, h, z, r = 0.25) {
    add(new T.CylinderGeometry(r * 0.9, r, h, 12), x, h / 2, z, milk)
    for (let y of [0.28, h - 0.22]) box(x, y, z, r * 3, 0.45, r * 3, milk)
  }
  function pediment(w, h, y, z, c) {
    let shape = new T.Shape()
    shape.moveTo(-w / 2, 0)
    shape.lineTo(w / 2, 0)
    shape.lineTo(0, h)
    shape.closePath()
    add(new T.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: false }), 0, y, z, c)
    for (let d of [-1, 1])
      box((d * w) / 4, y + h / 2, z + 0.31, Math.hypot(w / 2, h) + 0.4, 0.17, 0.87, roof).rotation.z =
        -d * Math.atan2(h, w / 2)
    box(0, y, z + 0.2, w + 0.4, 0.22, 1, milk)
  }
  if (id === 25327537) {
    box(0, 5.15, 0, 22.7, 11.8, 0.62, 0xeee2bf)
    pediment(23, 5.5, 11, -0.3, 0xf4eacb)
    for (let d of [-1, 1]) {
      window(9 * d, 8, 1.35, 2.55, 0.36)
      round(9 * d, 9.25, 0.48, 0.68, glass)
      window(9 * d, 4.1, 1.1, 1.4, 0.36)
    }
    box(0, 6.8, 0.62, 11.7, 15.6, 1.1, 0xf8efdd)
    box(0, 17, 1, 7.7, 6.8, 0.86, 0xf8efdd)
    round(0, 20, 1.24, 2.2, milk)
    round(0, 20, 1.28, 1.75, 0xe7dac2)
    for (let d of [-1, 1]) {
      round(d * 4.4, 15.6, 0.9, 1.42, milk)
      for (let j of [3, 5.45]) {
        box(d * j, 7.5, 1.15, 0.69, 15, 0.84, milk)
        box(d * j, 14, 1.24, 1.1, 0.65, 0.97, milk)
      }
      box(d * 3.35, 17.3, 1.39, 0.52, 5.45, 0.55, milk)
      box(d * 4.2, 10.1, 1.2, 0.6, 2.9, 0.13, 0x99896d)
    }
    for (let y of [13.2, 13.6, 14.5, 15]) box(0, y, 1, 12, 0.26, 1.55, milk)
    window(0, 9, 2, 4.4, 1.26)
    round(0, 11.1, 1.4, 1, glass)
    window(0, 17.55, 0.99, 1.4, 1.45)
    round(0, 18.24, 1.62, 0.5, glass)
    box(0, 2, 1.27, 2.3, 4, 0.4, wood)
    round(0, 4, 1.47, 1.15, wood)
    for (let d of [-2.1, 2.1]) pillar(d, 5.8, 1.86)
    box(0, 6.1, 1.85, 5.6, 0.6, 1.56, milk)
    box(0, 6.5, 1.85, 5.8, 0.22, 1.67, roof)
    box(0, 22.4, 1, 0.12, 2, 0.12, iron)
    box(0, 22.8, 1, 1, 0.1, 0.12, iron)
  } else if (id === 25387321) {
    let white = 0xe6e7de
    box(0, 5.7, 0, 55.5, 12.9, 0.45, white)
    for (let i = -10; i <= 10; i++) {
      let x = i * 2.55
      for (let y of [6, 10]) window(x, y, 1.21, 2.2, 0.29)
      box(x, 2, 0.3, 1.9, 3.5, 0.19, glass)
      box(x + 1.17, 6, 0.35, 0.25, 12, 0.48, milk)
    }
    box(0, 12, 0.39, 55.6, 0.65, 0.93, milk)
    box(0, 3.89, 0.47, 55.6, 0.27, 0.94, milk)
    for (let d of [-1, 1]) {
      let x = d * 25.8
      // Svobody 4, Ludvig14 (2018): projecting end bays with square eaves,
      // round sheet-metal caps and small finials. The caps are not church spires.
      box(x, 6.52, 0.07, 3.55, 13.9, 1.14, white)
      box(x, 12.99, -0.19, 4.12, 0.24, 3.87, milk)
      box(x, 13.27, -0.2, 4.35, 0.12, 4.1, roof)
      for (const y of [2, 6, 10]) window(x, y, 1.27, 2.23, 0.68)
      const cap = add(new T.LatheGeometry([
        [1.72,0], [1.76,0.25], [1.73,0.78], [1.59,1.36],
        [1.32,1.86], [0.87,2.22], [0.32,2.43], [0.16,2.5],
      ].map(([r,h]) => new T.Vector2(r,h)), 24), x, 13.33, -0.22, iron)
      cap.name = 'gostiny-end-dome'
      add(new T.CylinderGeometry(0.05, 0.23, 0.66, 8), x, 16.09, -0.22, iron)
      box(x, 17.08, -0.22, 0.055, 1.75, 0.055, iron)
    }
    box(0, 12.73, 0.48, 12.1, 2.87, 0.6, white)
    // The middle rises in a shallow curved outline with three rounded lights;
    // not the triangular pediment of the neighbouring town hall.
    const attic = new T.Shape()
    attic.moveTo(-6.08, 0)
    attic.bezierCurveTo(-6.0, 0.67, -3.1, 1.72, -1.05, 2.55)
    attic.quadraticCurveTo(0, 2.88, 1.05, 2.55)
    attic.bezierCurveTo(3.1, 1.72, 6.0, 0.67, 6.08, 0)
    attic.closePath()
    add(new T.ExtrudeGeometry(attic,{depth:0.56,bevelEnabled:false}),0,14.02,0.22,white)
    for (const x of [-1.41, 0, 1.41]) {
      const high = x === 0 ? 0.3 : 0
      window(x, 13.29 + high, 0.75, 1.22, 0.81)
      round(x, 13.9 + high, 0.99, 0.39, glass)
    }
    for (let [x, y] of [
      [-15, 8],
      [15, 8],
      [0, 4],
    ]) {
      box(x, y, 1, 4.6, 0.18, 1.7, iron)
      box(x, y + 0.88, 1.78, 4.6, 0.09, 0.12, iron)
      for (let j = -2.25; j <= 2.25; j += 0.24) box(x + j, y + 0.41, 1.78, 0.047, 0.9, 0.05, iron)
    }
    box(0, 3.47, 1.36, 10.3, 0.2, 2.65, 0x337677).rotation.x = 0.19
  } else if (id === 25327517) {
    box(0, 2.39, 0, 31, 5.9, 0.5, 0xccd1ad)
    for (let i = -5; i <= 5; i++) if (i) window(i * 2.78, 2.65, 1.3, 2.45, 0.33)
    box(0, 2, 0.39, 1.8, 4, 0.29, wood)
    box(0, 5.3, 0.25, 31, 0.3, 1, milk)
    for (let x of [-6.9, -4.15, -1.4, 1.4, 4.15, 6.9]) pillar(x, 5.3, 1.3)
    box(0, 5.28, 1, 14.9, 0.46, 2.4, milk)
    pediment(15, 3.8, 5.59, 1.24, milk)
    round(0, 5.95, 1.76, 1.66, glass)
    box(0, 4.99, 1.88, 4, 1.8, 0.1, milk)
    for (let i = -1; i <= 1; i++) box(i * 0.65, 6.56, 1.86, 0.1, 1.45, 0.12, milk)
  } else {
    box(0, 5.2, 0, 17.48, 12, 0.44, 0xdbcac2)
    pediment(13.6, 2.7, 11.2, -0.1, milk)
    for (let i = -2; i <= 2; i++) {
      let x = i * 3.24
      for (let y of [1.76, 5.58, 9.43]) window(x, y, 1.42, 2.1)
    }
    for (let y of [3.47, 7, 11]) box(0, y, 0.26, 17.66, 0.22, 0.65, milk)
    box(0, 2, 0.5, 2, 4, 0.32, wood)
    round(0, 6.5, 0.48, 1.19, milk)
    round(0, 6.5, 0.57, 0.9, glass)
    for (let i of [-1.65, 1.65]) pillar(i, 6.8, 0.65, 0.22)
    for (let i of [-1, 1]) {
      box(i, 3.85, 1.25, 0.82, 0.08, 0.1, iron)
      box(i * 1.4, 4.1, 1.25, 0.39, 0.6, 0.39, 0xffefbf)
      box(i * 1.4, 4.47, 1.25, 0.5, 0.15, 0.5, iron)
    }
  }
  return g
}
