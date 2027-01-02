import {reach} from './riverEdge.js'
import {world as museumWorld, local as museumLocal,parkTrees} from './kupalaThreshold.js'
import parkTrail from '../data/kupala-park-walk.json' with {type:'json'}
import {pointSeg,lawns,entranceTrees,parkTreesAlongWalk} from './kupalaParkLayout.js'
import { at as crossingPoint, length as crossingSpan } from './additions/kupala-crossing-logic.js'
import { paintCurbs } from './curbs.js'
import { shadeStreet } from './paving.js'
import { city, R, rand, clamp, inRiver, blockedSurface, passages, islandSpan, spanWidth } from './geo.js'
import { views } from './views.js'
export function canvas(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
export const roads = city.roads
  .map((way) =>
    way[0] === 3 &&
    /^(Зыбицкая улица|улица Кирилла и Мефодия|улица Герцена|Музыкальный переулок)$/.test(way[4])
      ? [1, ...way.slice(1)]
      : way,
  )
  .sort((a, b) => a[2] - b[2] || a[0] - b[0])
const mappedParkLawns=lawns.map(b=>b.xz.flat())
const bounds = new WeakMap()
function visible(p, x, z, r) {
  let b = bounds.get(p)
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < p.length; i += 2) {
      b[0] = Math.min(b[0], p[i])
      b[2] = Math.max(b[2], p[i])
      b[1] = Math.min(b[1], p[i + 1])
      b[3] = Math.max(b[3], p[i + 1])
    }
    bounds.set(p, b)
  }
  return b[0] < x + r && b[1] < z + r && b[2] > x - r && b[3] > z - r
}
function line(c, p) {
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
}
function area(c, rings, color, border, width) {
  c.beginPath()
  for (const p of rings) {
    line(c, p)
    c.closePath()
  }
  if (border) {
    c.strokeStyle = border
    c.lineWidth = width
    c.stroke()
  }
  c.fillStyle = color
  c.fill('evenodd')
}
function stroke(c, p, w, color) {
  c.beginPath()
  line(c, p)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
// Horizontal offset at each vertex, with a bounded join for tight curves.
function offset(p, d) {
  const out = []
  for (let i = 0; i < p.length; i += 2) {
    const a = Math.max(0, i - 2),
      b = Math.min(p.length - 2, i + 2)
    const dx = p[b] - p[a],
      dz = p[b + 1] - p[a + 1],
      t = d / (Math.hypot(dx, dz) || 1)
    out.push(p[i] - dz * t, p[i + 1] + dx * t)
  }
  return out
}
function lanes(c, roads, x, z, r) {
  c.lineCap = 'butt'
  const drives = roads.filter(([k, w]) => k >= 3 && w >= 5)
  for (const [, w, , p, , lanes, oneway] of drives) {
    const count = clamp(lanes || Math.round(w / 3.45), 1, 8)
    if (p.length === 4 && Math.hypot(p[0] - p[2], p[1] - p[3]) < 5) continue
    for (let i = 1; i < count; i++) {
      const center = !oneway && i * 2 === count && count > 2
      c.setLineDash(center ? [] : [3, 6])
      stroke(c, offset(p, w * (i / count - 0.5)), 0.155, '#eee9da')
      if (center) stroke(c, offset(p, 0.31), 0.135, '#eee9da')
    }
    c.setLineDash([])
    if (w >= 8)
      for (const side of [-1, 1]) stroke(c, offset(p, side * (w * 0.5 - 0.37)), 0.132, '#d5d3c9')
  }
  for (const [a, b] of city.crossings) {
    if (Math.abs(a - x) > r || Math.abs(b - z) > r) continue
    // Here the 2026 approach shows a dashed boundary, not a solid field of zebra stripes.
    // The two local signs and kerbs are rendered by the crossing module.
    if (Math.hypot(a-636.377,b-299.519)<0.4 || Math.hypot(a-627.875,b-290.148)<0.4) continue
    let best = 1.6,
      heading,
      width
    for (const [, w, , p] of drives)
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2],
          dz = p[i + 1] - p[i - 1],
          ax = a - p[i - 2],
          az = b - p[i - 1]
        const f = clamp((ax * dx + az * dz) / (dx * dx + dz * dz || 1), 0, 1)
        const d = (ax - f * dx) ** 2 + (az - f * dz) ** 2
        if (d < best) {
          heading = Math.atan2(dz, dx)
          width = w
          best = d
        }
      }
    if (!width) continue
    c.save()
    c.translate(a, b)
    c.rotate(heading)
    c.fillStyle = '#626569'
    c.fillRect(-2.25, -width / 2, 4.5, width)
    for (let j = 0.35; j < width - 0.55; j += 1.04) {
      c.fillStyle = '#e4e2d7'
      c.fillRect(-1.85, j - width / 2, 3.7, 0.52)
    }
    c.restore()
  }
  c.lineCap = 'round'
}
function tracks(c, items, close) {
  for (const p of items) stroke(c, p, 3.45, '#878078')
  if (close) {
    c.lineCap = 'butt'
    c.setLineDash([0.24, 0.39])
    for (const p of items) stroke(c, p, 2.65, '#50443e')
    c.setLineDash([])
  }
  for (const p of items)
    for (const side of [-0.76, 0.76]) {
      const rail = offset(p, side)
      stroke(c, rail, close ? 0.218 : 0.4, '#4b443f')
      if (close) stroke(c, rail, 0.105, '#c3bfb6')
    }
  c.lineCap = 'round'
}
let shade
function shadows(c, planted, x, z, r) {
  if (!shade) {
    shade = canvas(96)
    const gr = shade.createRadialGradient(48, 48, 0, 48, 48, 48)
    gr.addColorStop(0, '#14230891')
    gr.addColorStop(0.36, '#1c271646')
    gr.addColorStop(1, '#1a231500')
    shade.fillStyle = gr
    shade.fillRect(0, 0, 96, 96)
  }
  for (const [a, b, h] of planted) {
    if (Math.abs(a - x) > r + 10 || Math.abs(b - z) > r + 10) continue
    const rad = h * 0.55
    c.drawImage(shade.canvas, a - rad, b - rad, rad * 2, rad * 2)
  }
}
// One geographic drawing for the atlas, distant ground and a high-resolution moving patch.
export function paint(c, x, z, r, detail, planted) {
  const close = !!planted,
    scale = c.canvas.width / (2 * r)
  const show = (p) => !close || visible(p, x, z, r + 25)
  c.setTransform(scale, 0, 0, scale, (r - x) * scale, (r - z) * scale)
  c.fillStyle = detail ? '#bcb5a9' : '#f1ecdf'
  c.fillRect(x - r, z - r, r * 2, r * 2)
  c.lineJoin = c.lineCap = 'round'
  for (const p of city.grass) if (show(p[0])) area(c, p, detail ? '#849951' : '#b3cda0')
  for (const p of city.paved) if (show(p[0])) area(c, p, detail ? '#beb6aa' : '#fcfaf6')
  for (const ring of mappedParkLawns) if(show(ring))area(c,[ring],detail?'#899952':'#b3cda0')
  for (const p of city.pools) if (show(p[0])) area(c, p, detail ? '#548892' : '#8cc5cf', '#ded6c4', 1)
  for (const p of city.water)
    if (show(p[0])) {
      area(c, p, detail ? '#477f8a' : '#87c7d5', detail ? '#928b7d' : '#a6babe', 2.6)
      if (detail) {
        c.globalCompositeOperation = 'destination-out'
        c.fill('evenodd')
        c.globalCompositeOperation = 'source-over'
      }
    }
  if(detail && show(reach)){
    // Only tint the dry side of the cutout. Roads and bridge decks are painted next.
    c.globalCompositeOperation = "source-atop"
    stroke(c,reach,2.85,"#81934d")
    stroke(c,reach,1.68,"#65573f")
    stroke(c,reach,1.18,"#453e32")
    c.globalCompositeOperation = "source-over"
  }
  const paths = roads
      .filter((d) => show(d[3]) && !(detail && d === islandSpan))
      .map((d) => (d === islandSpan ? [0, spanWidth, ...d.slice(2)] : d)),
    rails = city.rails.filter(show)
  if (!detail) for (const p of rails) stroke(c, p, 1.8, '#bcb2a6')
  for (const [k, w, b, p] of paths)
    if (k >= 2 || b) stroke(c, p, w + (b ? 1.6 : k === 4 ? 5 : 2.2), detail ? '#b1aba1' : '#d8d1c3')
  if (close) {
    for (const [k, w, , p] of paths) if (k >= 2) stroke(c, p, w + 0.74, '#8b8981')
    for (const [k, w, , p] of paths) if (k >= 2) stroke(c, p, w + 0.48, '#c8c5bd')
    for (const [k, w, , p] of paths) if (k >= 2) stroke(c, p, w + 0.16, '#47484a')
  }
  let ribbons = close
  for (const [k, w, , p] of paths) {
    if (ribbons && k >= 2) {
      paintCurbs(c, roads, x, z, r, true)
      ribbons = false
    }
    stroke(c, p, w, detail ? ['#cec5b6', '#c8baa6', '#898986', '#707173', '#626569'][k] : '#fffefa')
  }
  if (close) {
    paintCurbs(c, roads, x, z, r)
    shadeStreet(c, x, z, r)
    lanes(c, paths, x, z, r + 14)
  }
  if(detail && Math.abs(x-631)<r+18 && Math.abs(z-294)<r+18){
    // The generic road-width brush otherwise paints a second, false asphalt
    // lane and its white stripe between the verified sidewalk and the mapped kerb.
    // Alter only the short approach, feathering across rather than widening the road.
    for(const [u,v] of [[-8,0],[crossingSpan,crossingSpan+6]]){
      const q=[crossingPoint(u,-7.8),crossingPoint(v,-7.8),crossingPoint(v,7.8),crossingPoint(u,7.8)]
      const ends=[crossingPoint((u+v)/2,-7.8),crossingPoint((u+v)/2,7.8)].flat()
      const brush=c.createLinearGradient(...ends);
      for(const [stop,opacity] of [[0,0],[.15,1],[.85,1],[1,0]])brush.addColorStop(stop,'rgba(195,184,167,'+opacity+')')
      area(c,[q.flat()],brush)
    }
  }
  if (detail) tracks(c, rails, close)
  for (const b of city.buildings)
    if (show(b[1][0])) {
      if (detail) {
        area(c, b[1], '#938578', '#a39a8d', 3.8)
        if (close) area(c, b[1], '#8f877b', '#827c70', 0.96)
      } else area(c, b[1], b[4] ? '#c4b7a7' : '#d1c7b9', '#b9ad9e', 0.85)
    }
  if (detail) {
    c.save()
    c.lineCap = 'butt'
    for (const p of passages)
      for (const { edge, sign, run } of p.stairs) {
        const path = [...p.xy(edge - sign * 2.1), ...p.xy(edge + sign * (run + 0.52))]
        if (!show(path)) continue
        stroke(c, path, 5.26, '#bab1a5')
        stroke(c, [...p.xy(edge), ...p.xy(edge + sign * (run + 0.36))], 5.14, '#89817a')
      }
    c.restore()
  } else {
    c.save()
    for (const p of passages) {
      c.setLineDash([3.2, 3.2])
      stroke(c, [...p.xy(p.down), ...p.xy(p.length - p.up)], 2.6, '#427489')
      c.setLineDash([])
      for (const s of p.stairs)
        stroke(c, [...p.xy(s.edge), ...p.xy(s.edge + s.sign * s.run)], 4.4, '#316481')
    }
    c.restore()
  }
  if (close) shadows(c, planted, x, z, r)
}
function clearView(x, z) {
  for (const [, , , a, b, , u, v] of Object.values(views)) {
    if (Math.abs(u - x) + Math.abs(v - z) > 50) continue
    const len = Math.hypot(a - u, b - v) || 1,
      dx = (a - u) / len,
      dz = (b - v) / len
    const along = (x - u) * dx + (z - v) * dz
    if (along >= -3 && along < Math.min(len, 32) && Math.abs((x - u) * dz - (z - v) * dx) < 3.1)
      return false
  }
  return true
}
export function drawMap(detail = false) {
  const c = canvas(detail ? 4096 : 3072)
  paint(c, 0, 0, R, detail)
  if (!detail) return c.canvas
  const scale = c.canvas.width / (2 * R),
    r = rand(756)
  const meta = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data
  const planted = [],
    occupied = new Set()
  // Keep the authored stems at their exact positions and in the original
  // seeded order. Reserve cells so ordinary city trees cannot displace one.
  const cellKey=(x,z)=>Math.floor(x / 4) * 10000 + Math.floor(z / 4)
  const reserved=new Set(parkTreesAlongWalk.map(([x,z])=>cellKey(x,z)))
  function plant([x,z,h]) {
    occupied.add(cellKey(x,z))
    planted.push([x,z,h])
  }
  function add(x, z, h, localTree=false) {
    if(!localTree && Math.abs(x-547)<45 && Math.abs(z-102)<45) {
      const [u,v]=museumLocal(x,z)
      // Replace randomly seeded foliage only in the immediate forecourt photographed by Mi1ancy.
      if(v>-1 && v<29 && Math.abs(u)<20) return
    }
    const k = cellKey(x,z)
    if (
      (x>445 && x<690 && z> -76 && z<246 && parkTrail.path.some((b,i,p)=>i && pointSeg(x,z,p[i-1],b)<1.45)) ||
      occupied.has(k) || reserved.has(k) ||
      Math.hypot(x - 1188, z + 186) < 55 ||
      !clearView(x, z) ||
      inRiver(x, z) ||
      blockedSurface(x, z)
    )
      return
    plant([x,z,h])
  }
  for (const [u,v,h] of parkTrees) {
    const [x,z]=museumWorld(u,v); add(x,z,h,true)
  }
  for (const p of entranceTrees) plant(p)
  for (const [x, z] of city.trees) add(x, z, 5.5 + r() * 6.5)
  for (const p of parkTreesAlongWalk) plant(p)
  for (let i = 0; i < 9; i++) {
    add(-67 + i * 5.8, 414 - i * 2.9, 8 + r() * 3)
    add(-61 + i * 5.8, 427 - i * 2.9, 9 + r() * 4)
    add(-89 + i * 7, 191 - i * 3.7, 7 + r() * 4)
  }
  for (let i = 0; i < 7; i++) add(-31 + i * 3.9, 359 + i * 7.7, 7 + r() * 3)
  for (let i = 0; i < 6; i++)
    add(i === 4 ? -101.8 : -127 + i * 6, i === 4 ? 331.4 : 308 + i * 6, 8.5 + r() * 2.5)
  for (let i = 0; i < 113000; i++) {
    const x = r() * R * 2 - R,
      z = r() * R * 2 - R
    const m = 4 * (Math.floor((z + R) * scale) * c.canvas.width + Math.floor((x + R) * scale))
    if (meta[m + 1] === 153 && meta[m] === 132 && Math.hypot(x + 58, z - 383) > 26)
      add(x, z, 5 + r() * 10)
  }
  shadows(c, planted, 0, 0, R)
  return { image: c.canvas, planted }
}
