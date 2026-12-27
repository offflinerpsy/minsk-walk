import * as T from 'three'
import { rand } from './geo.js'
import { canvas } from './map.js'
import { texture } from './textures.js'

// Branches, twigs and pointed leaves. Retain small gaps all the way to the centre.
// All coordinates in this function are in pixels of a 320 × 320 tile.
function twig(c, r, type) {
  const dense = type === 0 || type === 3
  const clusters = []
  function line(x, y, u, v, w) {
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo((x + u) / 2 + 6 * r() - 3, (y + v) / 2 + 9 * r(), u, v)
    c.lineWidth = w
    c.stroke()
  }
  c.strokeStyle = '#635538'
  const rootX = 150 + r() * 20
  line(160, 266, rootX, 182, 2.35)
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.42 + (r() - 0.5) * 0.26,
      y = 191 - Math.cos(a) * (106 + 44 * r()) + r() * 13,
      x = 160 + Math.sin(a) * (87 + 24 * r()),
      u = 160 + (x - 160) * 0.43,
      v = 230 + (y - 230) * 0.46
    line(rootX, 185 + r() * 50, u, v, 1.45)
    line(u, v, x, y, 1.3)
    for (let j = 0; j < 8; j++) {
      const t = (j + r()) / 8
      const m = u + (x - u) * t,
        n = v + (y - v) * t
      const p = m + Math.cos(a) * ((j % 2 ? 1 : -1) * (16 + r() * 28))
      const q = n + Math.sin(a) * (p - m) + r() * 26 - 9
      const h = Math.max(39, Math.min(281, p)),
        k = Math.max(39, Math.min(266, q))
      line(m, n, h, k, 1.1)
      clusters.push([h, k, 18 + r() * 20])
    }
  }
  clusters.sort((a, b) => b[1] - a[1])
  for (const [x, y, size] of clusters) {
    const lit = 25 + 22 * (1 - y / 320) + r() * 19
    for (let j = 0; j < (dense ? 60 : 46); j++) {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * size
      const u = x + d * Math.sin(a),
        v = y + d * Math.cos(a)
      const theta = a + 0.95 * r() - 0.45,
        l = 3.2 + r() * 4.5
      const dx = l * Math.sin(theta),
        dy = l * Math.cos(theta)
      const k = type === 2 ? 0.41 : 0.61
      c.fillStyle =
        'hsl(' +
        (73 + 29 * r()) +
        ',' +
        (27 + 24 * r()) +
        '%,' +
        (lit - 14 + 30 * r() + (y - v) * 0.55) +
        '%)'
      c.beginPath()
      c.moveTo(u - dx, v - dy)
      c.quadraticCurveTo(u + dy * k, v - dx * k, u + dx, v + dy)
      c.quadraticCurveTo(u - dy * k * 1.3, v + dx * k * 1.3, u - dx, v - dy)
      c.fill()
    }
  }
}

function foliage(c) {
  const map = texture(c)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 2
  return map
}

export function crowns() {
  const c = canvas(640),
    r = rand(3207)
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate((i % 2) * 320, (i >> 1) * 320)
    twig(c, r, i)
    c.restore()
  }
  // Bake the distant tree from the same sprays instead of a second leaf generator.
  const far = canvas(448)
  for (let j = 0; j < 72; j++) {
    const a = j * 2.4,
      rad = Math.sqrt(r()),
      h = 163 * rad * Math.cos(a)
    far.save()
    far.translate(224 + Math.sin(a) * rad * 153, 220 + h)
    far.rotate(Math.PI - a)
    const size = 83 + r() * 74
    far.drawImage(
      c.canvas,
      (j % 2) * 320,
      (j % 4 >> 1) * 320,
      320,
      320,
      -size / 2,
      -size / 2,
      size,
      size,
    )
    far.restore()
  }
  return [foliage(c), foliage(far)]
}

// Bark ridges and narrow shadowed fissures. Each stroke wraps across atlas edges.
export function barkMap() {
  const c = canvas(256, 512),
    r = rand(142)
  c.fillStyle = '#928a7c'
  c.fillRect(0, 0, 256, 512)
  for (let k = 0; k < 2700; k++) {
    const x = r() * 256,
      y = r() * 512,
      w = 0.5 + r() * 3.2,
      h = 5 + r() * 65,
      dx = r() * 9 - 4.5,
      bend = r() * 11 - 5.5
    c.strokeStyle = r() < 0.65 ? '#382d269c' : '#f0ecdb70'
    c.lineWidth = w
    c.beginPath()
    for (const u of [x, x > 128 ? x - 256 : x + 256]) {
      for (const v of [y, y - 512]) {
        c.moveTo(u, v)
        c.bezierCurveTo(u + bend, v + 0.43 * h, u - bend, v + 0.66 * h, u + dx, v + h)
      }
    }
    c.stroke()
  }
  for (let i = 0; i < 13500; i++) {
    c.fillStyle = r() < 0.5 ? '#1b160f6a' : '#e8e3d964'
    c.fillRect(256 * r(), 512 * r(), 1 + r(), 1 + 3 * r())
  }
  const map = texture(c)
  map.anisotropy = 2
  return map
}
