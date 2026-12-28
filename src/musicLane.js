// Three address-specific street elevations. Axes: local +x points right when
// facing the facade, +z points into the street. Use the survey edges, not a
// hand-shifted tile. The OSM walls/roof behind the study remain in place.
import * as T from 'three'
import { ground } from './geo.js'
import { roadHeight } from './curbs.js'
const cube = new T.BoxGeometry(),
  circle = new T.CylinderGeometry(1, 1, 1, 24)
const chalk = 0xf2eadc,
  cream = 0xe2d7c8,
  iron = 0x383637,
  glass = 0x38474e,
  oak = 0x553d33
const ids = new Set([25327528, 25327509, 25327511])
export function musicLaneElevation(id, x, z, X, Z, base) {
  if (!ids.has(id)) return null
  const matches = (a, b, c, d) => x === a && z === b && X === c && Z === d
  const part =
    id === 25327511
      ? matches(174.1, 200.5, 163, 214)
        ? 'portal'
        : matches(157.1, 186.6, 174.1, 200.5)
          ? 'side'
          : null
      : id === 25327509
        ? matches(153.8, 225.4, 132.7, 243.1)
          ? 'ochre'
          : matches(132.7, 243.1, 123.8, 232.5)
            ? 'gable'
            : null
        : matches(60.5, 265.2, 62, 249.9)
          ? 'west'
          : matches(62.8, 266.5, 60.5, 265.2)
            ? 'corner'
            : matches(108.2, 255.9, 62.8, 266.5)
              ? 'row'
              : null
  if (!part) return null
  const g = new T.Group(),
    mat = new Map(),
    W = Math.hypot(X - x, Z - z)
  const mx = (x + X) / 2,
    mz = (z + Z) / 2,
    u = (X - x) / W,
    v = (Z - z) / W
  const level = (a, d) => ground(mx - u * a + v * d, mz - v * a - u * d) - base
  // The map colour is painted on TWO flat triangles per height-map cell.
  // ground() is bilinear inside a cell and can differ from that exact mesh;
  // at a threshold, interpolate the same diagonal as THREE.PlaneGeometry.
  const paving = (a, d) => roadHeight(mx - u*a + v*d, mz - v*a - u*d) - base
  const add = (geo, col, a, y, d, w, h, t) => {
    if (!mat.has(col)) mat.set(col, new T.MeshLambertMaterial({ color: col }))
    const m = new T.Mesh(geo, mat.get(col))
    m.position.set(a, y, d)
    m.scale.set(w, h, t)
    g.add(m)
    return m
  }
  const box = (a, y, d, w, h, t, c) => add(cube, c, a, y, d, w, h, t)
  const beam = (a, b, A, B, d, h, t, c) => {
    const m = box((a + A) / 2, (b + B) / 2, d, Math.hypot(A - a, B - b), h, t, c)
    m.rotation.z = Math.atan2(B - b, A - a)
    return m
  }
  const slab = (a, l, h, d, w, t, c) => box(a, (l + h) / 2, d, w, h - l, t, c)
  const bed = (a, top, d, w, t, c) =>
    slab(
      a,
      Math.min(level(a - w / 2, d - t / 2), level(a + w / 2, d + t / 2), level(a, d)) - 0.3,
      top,
      d,
      w,
      t,
      c,
    )
  function triangle(a, y, d, w, h, t, c) {
    const s = new T.Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(0, h)
    s.closePath()
    return add(new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }), c, a, y, d, 1, 1, 1)
  }
  function arch(a, y, d, r, h, c) {
    const s = new T.Shape()
    s.moveTo(-r, 0)
    s.lineTo(r, 0)
    s.lineTo(r, h)
    s.absarc(0, h, r, 0, Math.PI, false)
    s.closePath()
    add(
      new T.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: false, curveSegments: 14 }),
      c,
      a,
      y,
      d,
      1,
      1,
      1,
    )
  }
  function win(a, y, w, h, d = 0.12, grille = false) {
    box(a, y, d, w + 0.24, h + 0.24, 0.15, chalk)
    box(a, y, d + 0.095, w + 0.06, h + 0.06, 0.11, 0x7e7167)
    box(a, y, d + 0.14, w, h, 0.055, iron)
    box(a, y, d + 0.177, w - 0.15, h - 0.13, 0.04, glass)
    box(a, y, d + 0.206, 0.062, h, 0.045, oak)
    box(a, y + 0.22 * h, d + 0.209, w, 0.059, 0.048, oak)
    box(a, y - h / 2 - 0.095, d + 0.14, w + 0.42, 0.12, 0.34, chalk)
    if (grille) {
      for (let i = -2; i <= 2; i++) box(a + (i * w) / 5, y, d + 0.33, 0.025, h + 0.04, 0.032, iron)
      for (const dir of [-1, 1])
        beam(a - w / 2, y + dir * h * 0.4, a + w / 2, y - dir * h * 0.4, d + 0.33, 0.03, 0.033, iron)
    }
  }
  function door(a, bottom, d, w, h, flush = false, style = 'panel') {
    box(a, bottom + h * 0.5, d, w + 0.36, h + 0.3, 0.22, chalk)
    box(a, bottom + h * 0.5, d + 0.128, w, h, 0.092, iron)
    box(a, bottom + h * 0.5, d + 0.152, w - 0.13, flush ? h : h - 0.11, 0.06, style === 'plain' ? 0x575a57 : oak)
    if(style==='plain'){
      box(a+w*.34,bottom+h*.47,d+.20,.12,.04,.05,iron)
      return
    }
    if(style==='double')box(a,bottom+h*.50,d+.187,.027,h,.032,iron)
    for (const i of [-1, 1])
      for (const k of [0.27, 0.72])
        box(a + i * w * 0.22, bottom + h * k, d + 0.2, w * 0.32, h * 0.33, 0.038, 0x433128)
  }
  function lantern(a, y, d, offset) {
    beam(a, y - 0.21, a + offset * 0.4, y + 0.07, d, 0.067, 0.075, iron)
    box(a + offset * 0.4, y + 0.061, d + 0.18, 0.068, 0.065, 0.42, iron)
    const A = a + offset * 0.4
    box(A, y + 0.38, d + 0.43, 0.29, 0.46, 0.29, 0xf9c772)
    for (const k of [-1, 1]) {
      box(A, y + 0.38 + 0.25 * k, d + 0.43, 0.38, 0.077, 0.38, iron)
      box(A + k * 0.144, y + 0.37, d + 0.586, 0.026, 0.5, 0.032, iron)
    }
  }
  function gable(a, y, d, w, h) {
    triangle(a, y, d, w, h, 0.32, cream)
    for (const dir of [-1, 1]) {
      beam(a + (dir * w) / 2, y, a, y + h, d + 0.25, 0.15, 0.42, chalk)
      beam(a + (dir * w) / 2, y + 0.16, a, y + h + 0.16, d + 0.26, 0.09, 0.57, 0x467264)
    }
    box(a, y, d + 0.25, w + 0.18, 0.22, 0.48, chalk)
    arch(a, y + 0.09, d + 0.34, w * 0.076, 0, iron)
    box(a, y + 0.19, d + 0.43, 0.039, 0.26, 0.03, chalk)
  }
  const museum = part === 'portal' || part === 'side'
  if (museum) {
    const portal = part === 'portal',
      c = 0xe3d7cf,
      eave = 11.0
    slab(0, -3, eave, -0.03, W, eave * 0.017, c)
    slab(0, -2.9, 2.6, 0.057, W, 0.16, 0xe4d9d1)
    box(0, 2.72, 0.14, W + 0.035, 0.19, 0.32, chalk)
    box(0, 2.84, 0.13, W, 0.08, 0.27, 0x8a817a)
    for (const [Y, H, D] of [
      [10.77, 0.17, 0.34],
      [10.93, 0.16, 0.52],
      [11.1, 0.15, 0.65],
    ])
      box(0, Y, 0.13, W + 0.1, H, D, chalk)
    for (let a = -W / 2 + 0.3; a < W / 2; a += 0.61) box(a, 10.59, 0.17, 0.15, 0.17, 0.28, chalk)
    const ris = portal ? W * 0.54 : W * 0.49
    slab(0, 2.81, 10.75, 0.2, ris, 0.34, c)
    gable(0, 11.12, 0.07, ris + 1.15, 1.72)
    for (const s of [-1, 1]) {
      box(s * (ris / 2 - 0.3), 6.77, 0.39, 0.43, 7.9, 0.32, cream)
      box(s * (ris / 2 - 0.3), 10.52, 0.48, 0.65, 0.34, 0.48, chalk)
      box(s * (ris / 2 - 0.3), 3.13, 0.48, 0.7, 0.38, 0.54, chalk)
    }
    for (const a of [-W / 2 + 0.07, ...(portal ? [-ris / 2 + 0.08, ris / 2 - 0.07] : [ris / 2 - 0.07])]) {
      const D = Math.abs(a) < W * 0.45 ? 0.5 : 0.18,
        low = level(a, D) + 0.16
      add(circle, 0x427569, a, (low + 11.13) / 2, D, 0.069, 11.13 - low, 0.069)
      for (const h of [1.2, 4.7, 8.4]) box(a, h, D, 0.17, 0.07, 0.18, 0x52645c)
    }
    const row = portal ? [-0.4, -0.22, 0, 0.22, 0.4] : [-0.405, -0.245, -0.13, 0, 0.13, 0.245, 0.405]
    for (let i = 0; i < row.length; i++) {
      const a = W * row[i],
        D = Math.abs(a) < ris / 2 ? 0.4 : 0.11
      if (!portal || Math.abs(row[i]) > 0.27) {
        win(a, 5.02, 1.02, 2.21, D)
        if (!portal && Math.abs(row[i]) < 0.2) triangle(a, 6.37, D - 0.05, 1.86, 0.48, 0.36, chalk)
      }
      win(a, 8.88, 0.94, 1.72, D)
      if (!portal || Math.abs(row[i]) > 0.27) win(a, 1.34, 1.08, 1.32, 0.12, true)
    }
    if (portal) {
      // Central Palladian composition: arch over the middle light, flat
      // heads over its lateral lights; two pilasters and two round columns.
      for (const sign of [-1, 1]) {
        win(sign * 2.72, 5.1, 1.23, 2.4, 0.36)
        box(sign * 3.66, 5.16, 0.58, 0.47, 3.73, 0.42, chalk)
        box(sign * 2.02, 7.07, 0.61, 3.11, 0.26, 0.69, chalk)
        add(circle, chalk, sign * 1.42, 5.12, 0.69, 0.22, 3.91, 0.22)
        for (const yy of [3.24, 7]) box(sign * 1.42, yy, 0.68, 0.64, 0.21, 0.68, chalk)
      }
      arch(0, 3.47, 0.36, 1.18, 2.66, chalk)
      arch(0, 3.6, 0.428, 0.97, 2.49, oak)
      arch(0, 3.66, 0.495, 0.84, 2.43, glass)
      box(0, 5.21, 0.58, 0.065, 3.11, 0.055, oak)
      box(0, 6.08, 0.58, 1.82, 0.075, 0.055, oak)
      const threshold = level(0, 0.75) + 0.13
      door(0, threshold, 0.22, 1.49, 2.37)
      bed(0, threshold, 0.57, 2, 0.99, 0x837c73)
      for (const sign of [-1, 1]) lantern(sign * 0.62, threshold + 2.44, 0.48, sign * 0.69)
      box(2.03, threshold + 1.84, 0.22, 0.93, 0.59, 0.11, 0x8a8172)
    } else {
      // Photo shows solid low fence panels between capped piers, not an
      // open invented route through a courtyard. Stay on the public side.
      const a = -W / 2 + 0.43
      for (let i = 0; i <= 2; i++) {
        const d = 1.25 + i * 3.6,
          top = level(a, d) + 1.73
        bed(a, top, d, 0.49, 0.51, chalk)
        box(a, top + 0.059, d, 0.59, 0.13, 0.63, cream)
        add(new T.ConeGeometry(1, 1, 4), 0x8d9394, a, top + 0.21, d, 0.48, 0.21, 0.48).rotation.y =
          Math.PI / 4
        if (i < 2) {
          const D = d + 1.8,
            Y = level(a, D) + 1.3
          bed(a, Y, D, 0.32, 3.33, cream)
          box(a, Y + 0.055, D, 0.41, 0.13, 3.39, chalk)
          box(a, Y + 0.14, D, 0.43, 0.065, 3.4, 0x8b9190)
        }
      }
    }
  } else if (part === 'ochre' || part === 'gable') {
    const c = 0xecaa8a,
      H = 6.28
    slab(0, -2.3, H, -0.04, W, 0.21, c)
    box(0, H - 0.08, 0.05, W, 0.4, 0.41, chalk)
    box(0, H + 0.16, 0.04, W, 0.13, 0.64, chalk)
    if (part === 'ochre') {
      for (let i = 0; i < 9; i++) {
        const a = -W / 2 + ((i + 0.5) * W) / 9
        const isDoor = i === 0 || i === 6
        if (isDoor) {
          // 2018 (This is Andy) and 2019 (Homoatrox): nearest/uphill door
          // opens directly onto paving. A raised landing is visible further
          // downhill. Do not stamp a copy of the same front stoop on both.
          const upper = i === 0
          const y = upper
            ? Math.max(paving(a-.60,.51),paving(a+.60,.51)) + .007
            : paving(-4*W/9,.344) + .035
          door(a, y, 0.17, 1.13, 2.29, true, upper ? 'plain' : 'double')
          const top = y + 2.95
          for (const dir of [-1, 1]) {
            const tile = box(a + dir * 0.58, top, 0.74, 1.39, 0.085, 1.63, 0x484844)
            tile.rotation.z = -dir * 0.505
          }
          triangle(a, top - 0.34, 1.29, 2.32, 0.64, 0.11, 0x4e4741)
          for (const s of [-1, 1]) beam(a + s * 1.02, top - 0.31, a, top + 0.31, 1.37, 0.06, 0.1, iron)
          // Both approach surfaces extend UNDER the closed door, including
          // both jambs. Decorative panels hang on the leaf, not over a void.
          if (upper) {
            // Crown of the paving at the reveal. Taper continuously into the
            // real sloped mesh at all three exposed edges: no raised front step.
            const xs = [-1.03,-.61,.61,1.03], ds = [.11,.52,1.02,1.54]
            const pos=[], idx=[]
            for(let j=0;j<ds.length;j++) for(let k=0;k<xs.length;k++){
              const A=a+xs[k], D=ds[j], through=k===1 || k===2
              const mix=through ? [1,1,.50,0][j] : 0
              const land=paving(A,D)-.004
              pos.push(A,land+(y-land)*mix,D)
              const n=j*xs.length+k
              if(j && k) idx.push(n-5,n-1,n-4,n-4,n-1,n)
            }
            const apron=new T.BufferGeometry()
            apron.setAttribute('position',new T.Float32BufferAttribute(pos,3))
            apron.setIndex(idx);apron.computeVertexNormals()
            add(apron,0x987868,0,0,0,1,1,1).name='upper-paved-apron'
            // Street-side fence, not two side-rails pointing out of the door.
            const kerb=cube.clone(), pts=kerb.attributes.position, dc=1.39
            for (let k=0; k<pts.count; k++) {
              const A=a+2.61+pts.getX(k)*3.56,D=dc+pts.getZ(k)*.19
              pts.setXYZ(k,A,paving(A,D)+(pts.getY(k)>0?.11:-.020),D)
            }
            pts.needsUpdate=true;kerb.computeVertexNormals()
            add(kerb,0x947665,0,0,0,1,1,1)
            const railY=A=>paving(A,dc)+.98
            for(let j=0;j<8;j++){
              const A=a+.94+j*.46
              slab(A,paving(A,dc)+.104,railY(A),dc,.029,.034,iron)
            }
            for(const h of [0,-.58])beam(a+.94,railY(a+.94)+h,a+4.16,railY(a+4.16)+h,dc,.055,.061,iron)
          } else {
            // Landing and short run parallel to the facade, not three steps
            // projecting into the street. Photos do not supply surveyed sizes.
            const depth=1.48, run=.43, half=1.06, count=4
            // Approximate common ground-floor datum; the downstream pavement
            // is lower. The width of the final riser meets that tilted terrain.
            const rise=(y-paving(a+half+count*run,.90))/(count+1)
            bed(a,y-.032,.90,2*half,depth,0xca9479)
            box(a,y-.016,.90,2*half+.002,.032,depth+.002,0x83776b).name='lower-landing'
            for(let j=0;j<count;j++){
              const A=a+half+(j+.5)*run,H=y-(j+1)*rise
              bed(A,H-.032,.90,run,depth,0xca9479)
              box(A,H-.016,.90,run+.001,.032,depth+.002,0x83776b).name='lower-tread-'+(j+1)
            }
            // Sloping rendered cheek under the street-side rail, visible on
            // the 2018 photograph. Keep the walking strip of the steps open.
            const rim=cube.clone(),pos=rim.attributes.position
            const last=a+half+count*run
            for(let k=0;k<pos.count;k++){
              const t=pos.getX(k)+.5,A=a+half+t*count*run,D=1.59+pos.getZ(k)*.115
              pos.setXYZ(k,A,pos.getY(k)>0 ? y-t*count*rise : paving(A,D)-.025,D)
            }
            pos.needsUpdate=true;rim.computeVertexNormals()
            add(rim,0xca9479,0,0,0,1,1,1)
            for(let j=0;j<8;j++)slab(a-.945+j*.27,y-.004,y+.97,1.51,.029,.034,iron)
            for(const h of [.33,.95]){
              box(a,y+h,1.51,1.96,.057,.065,iron)
              box(a-.945,y+h,1.26,.055,.057,.54,iron)
              beam(a+.945,y+h,last-.10,y+h-count*rise,1.51,.055,.065,iron)
            }
            for(let j=0;j<count;j++){
              const A=a+half+(j+.6)*run,B=y-(j+1)*rise
              slab(A,B-.004,y+.95-(A-a-.945)*count*rise/(last-.10-a-.945),1.51,.029,.034,iron)
            }
          }
        } else {
          win(a, 2.96, 1.35, 1.94)
          box(a, 4.22, 0.14, 1.84, 0.16, 0.31, chalk)
        }
        {
          box(a, H + 0.69, -0.66, 1.12, 1.46, 1.6, 0x497258)
          box(a, H + 0.7, 0.17, 0.79, 1.05, 0.13, glass)
          box(a, H + 0.64, 0.249, 0.06, 1.06, 0.04, oak)
          box(a, H + 1.48, -0.69, 1.35, 0.12, 1.91, 0x45644b)
        }
      }
    } else {
      for (const yy of [2.36, 4.7]) win(-W * 0.17, yy, 0.77, 1.25)
      triangle(0, H, -0.12, W, 2.32, 0.21, c)
    }
  } else {
    const wall = 0xf2ede2,
      H = 6.37
    slab(0, -2, H, -0.026, W, 0.18, wall)
    slab(0, -2, 0.96, 0.04, W, 0.15, 0xa39583)
    box(0, H - 0.1, 0.07, W + 0.01, 0.2, 0.36, chalk)
    box(0, H + 0.09, 0.1, W + 0.06, 0.13, 0.43, chalk)
    if (part === 'corner') {
      // Photograph: the door meets the paving directly. The stone sill stays
      // inside the reveal; do not put a conjectural stair out on the street.
      const sill = Math.max(paving(-0.61,0.322),paving(0.61,0.322))+0.007
      door(0, sill, 0.17, 1.21, 2.21, true)
      bed(0, sill, 0.31, 1.26, 0.17, 0xa39886)
      door(0, 3.51, 0.16, 1.11, 2.21)
      box(0, 3.45, 0.42, W + 0.08, 0.22, 0.87, cream)
      for (let i = -5; i <= 5; i++) box(i * 0.204, 3.94, 0.85, 0.032, 0.86, 0.035, iron)
      for (let h of [3.62, 4.38]) box(0, h, 0.85, 2.16, 0.051, 0.07, iron)
    } else {
      const n = part === 'west' ? 4 : 13
      for (let i = 0; i < n; i++) {
        const a = -W / 2 + ((i + 0.5) * W) / n
        win(a, 4.77, 1.08, 1.81)
        if (part === 'west' && i === 2) {
          // Shallow closed recess: a photo may show an arch, not a traversable passage.
          arch(a, 0.21, 0.125, 1.32, 2.01, 0xa39786)
          arch(a, 0.23, 0.192, 1.18, 1.9, 0x473c35)
        } else win(a, 1.89, 0.97, 1.36)
      }
    }
  }
  return g
}
