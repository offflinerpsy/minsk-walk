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
  } else if (id === 25387237) {
    // East elevation, aligned to the jog in the OSM outline of the building at
    // Svobody 10. Local X points north along the façade; +Z faces the square.
    // Two-storey street wall and recessed closed doors, not a walk-through.
    const cream = 0xf2ede0, ivory = 0xfffaed
    box(-7.8, 4.1, 0.27, 55.65, 10.5, 0.54, cream)
    box(-7, 9.05, 0.35, 55.45, 0.32, 0.78, ivory)
    box(-7, 9.35, 0.4, 55.6, 0.13, 0.86, 0x8f786e)
    box(-7, 4.48, 0.39, 55.3, 0.16, 0.74, ivory)
    for (let x = -32.7; x <= 19.5; x += 2.85) {
      if (Math.abs(x) < 6.2) continue
      window(x, 6.63, 1.01, 1.94, 0.57)
      window(x, 2.24, 1.16, 2.04, 0.57)
    }
    // Two-storey south return, viewed first when approaching from the Town Hall.
    // The end is a shallow parapeted corner pavilion, not another street dome.
    const mark = g.children.length
    box(0,4.05,0,16.7,10.45,0.36,cream)
    for (const x of [-6.55,-3.4,-0.24,2.94,6.10]) {
      window(x,6.56,1.18,2.02,0.17)
      window(x,2.17,1.21,2.10,0.17)
    }
    box(0,9.04,0.1,16.9,0.31,0.65,ivory)
    box(0,4.48,0.13,16.9,0.16,0.68,ivory)
    const side=new T.Group()
    for(const part of g.children.slice(mark)) side.add(part)
    side.position.set(-35.78,0,-8.32);side.rotation.y=-Math.PI/2;g.add(side)
    box(-33.0,10.32,-1.22,5.4,2.05,3.46,cream)
    box(-33.0,11.36,-1.22,5.6,0.2,3.65,0x796057)
    window(-33,10.23,0.78,1.28,0.56)
    round(-33,10.87,0.76,0.38,glass)
    box(-33,4.44,1.0,4.18,0.23,1.50,ivory)
    box(-33,5.36,1.69,4.19,0.15,0.22,ivory)
    for(let i=-6;i<=6;i++)box(-33+i*0.30,4.9,1.69,0.11,0.88,0.14,ivory)
    // Closed deep-set entrance visible through the free-standing front rank.
    box(0.38,4.0,1.54,10.9,10.48,0.31,cream)
    for(const x of [-2.62,0,2.62]) window(x,6.39,1.13,2.13,1.78)
    box(0, 2.12, 1.80, 3.55, 3.8, 0.22, wood)
    box(0, 2.12, 1.96, 2.93, 3.4, 0.11, 0x4e5860)
    for (const x of [-1.08, 0, 1.08]) box(x,2.12,2.06,0.13,3.42,0.1,0x766c60)
    box(0, 4.34, 2.25, 7.08, 0.29, 1.37, ivory)
    box(0, 5.38, 2.85, 7.16, 0.14, 0.25, ivory)
    for (let x=-3.38;x<=3.4;x+=0.32)
      add(new T.LatheGeometry([[0.12,0],[0.1,0.14],[0.14,0.24],[0.065,0.50],[0.10,0.78]].map(([r,h])=>new T.Vector2(r,h)),7),x,4.47,2.82,ivory)
    for (const x of [-4.87,-2.22,2.22,4.87]) {
      const shaft=add(new T.CylinderGeometry(0.35,0.46,7.35,20),x,4.26,4.38,ivory)
      shaft.name='gostiny-portico-column'
      box(x,0.47,4.38,1.1,0.38,1.1,cream)
      for (const [r,h,y] of [[0.55,0.22,0.7],[0.48,0.15,7.89],[0.57,0.17,8.08]])
        add(new T.CylinderGeometry(r,r,h,20),x,y,4.38,ivory)
      box(x,8.22,4.38,1.18,0.2,1.1,ivory)
    }
    box(0,8.61,2.73,11.36,0.63,4.23,ivory)
    box(0,8.99,2.73,11.72,0.16,4.46,cream)
    pediment(11.65,2.23,9.08,4.37,cream)
    // The lunette is a divided fanlight, not the town hall's large niche.
    const fan = new T.Shape()
    fan.moveTo(-1.18,0);fan.absarc(0,0,1.18,Math.PI,0,true);fan.lineTo(-1.18,0)
    add(new T.ShapeGeometry(fan),0,9.36,4.9,glass)
    box(0,9.9,4.92,0.075,1.08,0.05,ivory)
    for (const dir of [-1,1]) box(dir*0.43,9.81,4.92,0.06,1.14,0.05,ivory).rotation.z=-dir*Math.PI/4
    for(let i=0;i<3;i++)box(0,0.08+i*0.16,3.08-i*0.26,8.85,0.16,3.02-i*0.52,cream)
  } else if (id === 25387321) {
    let white = 0xe6e7de
    box(0, 5.7, 0, 55.5, 12.9, 0.45, white)
    for (let i = -10; i <= 10; i++) {
      let x = i * 2.55
      for (let y of [6, 10]) window(x, y, 1.21, 2.2, 0.29)
      // Dark reveal behind a projecting jamb, transom and sill: the display
      // window stays shut, but its two depth planes can be read on a grazing ray.
      box(x, 2, 0.29, 1.9, 3.44, 0.12, glass).name='gostiny-shop-pane'
      for(const side of [-1,1]) box(x+side*0.96,2,0.48,0.12,3.6,0.48,milk)
      box(x,0.34,0.49,2.06,0.14,0.54,milk)
      box(x,3.02,0.43,1.93,0.085,0.11,iron)
      box(x,1.94,0.41,0.067,3.28,0.075,iron)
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
      for(const side of [-1,1]) {
        box(x+side*2.24,y+0.88,1.08,0.09,0.09,1.48,iron)
        for(let z=0.50;z<1.77;z+=0.24) box(x+side*2.24,y+0.42,z,0.053,0.86,0.053,iron)
      }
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
