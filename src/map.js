import { city, R, rand } from './geo.js'
export function canvas(w, h = w) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}
const roads = [...city.roads].sort((a, b) => a[0] - b[0])
function line(ctx, p) {
  ctx.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
}
function area(ctx, rings, color, border, width) {
  ctx.beginPath()
  for (let p of rings) {
    line(ctx, p)
    ctx.closePath()
  }
  if (border) {
    ctx.strokeStyle = border
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.fill('evenodd')
}
// A common vector base keeps the compass, large map and ground in register.
export function drawMap(detail = false) {
  const scale = detail ? 1.28 : 0.96,
    C = canvas(2 * R * scale),
    r = rand(756)
  C.scale(scale, scale)
  C.translate(R, R)
  C.fillStyle = detail ? '#c6bdb0' : '#f1ecdf'
  C.fillRect(-R, -R, R * 2, R * 2)
  C.lineJoin = 'round'
  C.lineCap = 'round'
  for (let p of city.grass) area(C, p, detail ? '#849951' : '#b3cda0')
  for (let p of city.paved) area(C, p, detail ? '#c0b9ad' : '#fcfaf6')
  for (let p of city.pools) area(C, p, detail ? '#6d9ca2' : '#8cc5cf', '#ded6c4', 1)
  for (let p of city.water)
    area(C, p, detail ? '#477f8a' : '#87c7d5', detail ? '#8f8679' : '#a6babe', 2.8)
  for (let layer = 0; layer < 2; layer++)
    for (let [k, w, b, p] of roads) {
      if (!layer && k < 2 && !b) continue
      C.beginPath()
      line(C, p)
      C.lineWidth = w + (layer ? 0 : b ? 1.6 : k === 4 ? 5 : 2.2)
      C.strokeStyle = !layer
        ? detail
          ? '#b6b1a8'
          : '#d8d1c3'
        : detail
          ? ['#d4cabc', '#cdbdaa', '#98958e', '#77787b', '#696a6e'][k]
          : '#fffefa'
      C.stroke()
    }
  if (detail) {
    C.setLineDash([3.6, 6])
    C.strokeStyle = '#d3cfc1'
    C.lineWidth = 0.43
    for (let [k, w, , p] of roads)
      if (k >= 3 && w > 5) {
        C.beginPath()
        line(C, p)
        C.stroke()
      }
    C.setLineDash([])
  }
  for (let b of city.buildings) {
    if (detail) area(C, b[1], '#928879', '#a89e91', 2.8)
    else area(C, b[1], b[4] ? '#c4b7a7' : '#d1c7b9', '#b9ad9e', 0.85)
  }
  if (detail) {
    const meta = C.getImageData(0, 0, C.canvas.width, C.canvas.height)
    const planted = city.trees.map((p) => [...p, 6 + 5 * r()])
    // Sparse OSM planting in the square. Add plausible avenues outside the portico.
    for (let i = 0; i < 9; i++) {
      planted.push(
        [-67 + i * 5.8, 414 - i * 2.9, 8 + r() * 3],
        [-61 + i * 5.8, 427 - i * 2.9, 9 + r() * 4],
      )
    }
    for (let i = 0; i < 7; i++) planted.push([-31 + i * 3.9, 359 + i * 7.7, 7 + r() * 3])
    for (let i = 0; i < 6; i++) planted.push([-127 + i * 6, 308 + i * 6, 8.5 + r() * 2.5])
    for (let i = 0; i < 9; i++) planted.push([-89 + i * 7, 191 - i * 3.7, 7 + r() * 4])
    for (let i = 0; i < 62500; i++) {
      const x = r() * R * 2 - R,
        z = r() * R * 2 - R
      const m = 4 * (Math.floor((z + R) * scale) * C.canvas.width + Math.floor((x + R) * scale))
      if (meta.data[m + 1] === 153 && meta.data[m] === 132 && Math.hypot(x + 58, z - 383) > 26)
        planted.push([x, z, 5 + r() * 9])
    }
    for (let [x, z, h] of planted) {
      let rad = h * 0.6,
        gr = C.createRadialGradient(x, z, 0, x, z, rad)
      gr.addColorStop(0, '#14230889')
      gr.addColorStop(1, '#1a231500')
      C.fillStyle = gr
      C.fillRect(x - rad, z - rad, 2 * rad, 2 * rad)
    }
    return { image: C.canvas, planted }
  }
  return C.canvas
}
