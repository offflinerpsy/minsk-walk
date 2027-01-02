import * as T from 'three'
import { rand } from './geo.js'
import { canvas } from './map.js'
export function texture(c) {
  let t = new T.CanvasTexture(c.canvas || c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}
export function facade(old, evening = false) {
  const c = canvas(1024, 256),
    r = rand(54)
  function rect(x, y, w, h, col) {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  rect(0, 0, 1024, 256, '#fffef9')
  const wash = c.createLinearGradient(0, 0, 0, 256)
  for (let [pos, a] of [
    [0, 0.26],
    [0.055, 0.08],
    [0.15, 0],
    [0.9, 0.035],
    [1, 0.13],
  ])
    wash.addColorStop(pos, 'rgba(60,41,29,' + a + ')')
  rect(0, 0, 1024, 256, wash)
  for (let i = 0; i < 22000; i++) rect(r() * 1024, r() * 256, r() * 2, 1, '#312b2310')
  if (old) {
    rect(0, 235, 1024, 7, '#fffcf3')
    rect(0, 242, 1024, 3, '#968776')
  }
  for (let x = 0; x < 1024; x += 256) {
    let w = old ? 94 : 123,
      y = 52,
      h = old ? 144 : 131,
      u = x + (256 - w) / 2
    rect(u - 10, y - 10, w + 27, h + 26, '#46342c44')
    rect(u - 11, y - 11, w + 22, h + 22, '#fffefa')
    if (old) {
      rect(u - 16, y - 17, w + 36, 10, '#a49885')
      rect(u - 18, y - 20, w + 36, 10, '#fffef5')
    }
    rect(u - 2, y - 2, w + 4, h + 4, '#5b534b')
    let g = c.createLinearGradient(0, y, 0, y + h)
    let lit = evening && r() > 0.4
    g.addColorStop(0, lit ? '#e29344' : '#304553')
    g.addColorStop(0.45, lit ? '#ffc984' : '#66899e')
    g.addColorStop(0.6, lit ? '#ffcf84' : '#354f55')
    g.addColorStop(1, lit ? '#9c6727' : '#293437')
    rect(u, y, w, h, g)
    rect(u, y, 5, h, '#181f27')
    rect(u, y, w, 6, '#242833')
    rect(u + 6, y + 5, r() * 35, h - 6, '#fffaed42')
    rect(u + w - 21, y + 4, 18, h - 7, '#fffaed26')
    for (let k = 1; k < (old ? 2 : 3); k++) {
      rect(u + (w * k) / (old ? 2 : 3) - 3, y, 5, h, '#d4d2c7')
    }
    rect(u, y + 40, w, 5, '#e1dbca')
    rect(u - 13, y + h + 9, w + 33, 11, '#38281c66')
    rect(u - 16, y + h + 4, w + 32, 8, '#fffef7')
  }
  return texture(c)
}
export function leafTexture() {
  const c = canvas(512),
    r = rand(16)
  function branch(x, y, l, an, d) {
    let u = x + Math.sin(an) * l,
      v = y - Math.cos(an) * l
    c.strokeStyle = '#433d2c'
    c.lineWidth = d * 1.65
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
    if (d > 0)
      for (let j = -1; j <= 1; j++)
        branch(u, v, l * (0.58 + 0.2 * r()), an + j * (0.3 + r() * 0.6) + r() * 0.5 - 0.25, d - 1)
    if (d < 3)
      for (let i = 0; i < 190; i++) {
        let a = r() * 6.283,
          s = Math.sqrt(r()) * (15 + 24 * r())
        let tx = u + Math.cos(a) * s,
          ty = v + Math.sin(a) * s
        let lum = 32 + 24 * (1 - ty / 512) + r() * 22 + (i < 50 ? -12 : 0)
        c.fillStyle = 'hsl(' + (70 + 30 * r()) + ',38%,' + lum + '%)'
        c.beginPath()
        c.ellipse(tx, ty, 1.8 + 4 * r(), 1.8 + 2 * r(), a, 0, Math.PI * 2)
        c.fill()
      }
  }
  for (let i = -2; i <= 2; i++) branch(256, 380, 83, i * 0.44, 2)
  let blobs = []
  for (let i = 0; i < 175; i++) {
    let a = r() * 6.283,
      d = Math.sqrt(r()),
      x = 256 + Math.cos(a) * d * 176,
      y = 226 + Math.sin(a) * d * 158
    blobs.push({
      x,
      y,
      size: 28 + r() * 32,
      shade: 16 + r() * 16 + 21 * (1 - y / 430) + 6 * (1 - x / 512),
    })
  }
  blobs.sort((a, b) => b.y - a.y)
  for (let { x, y, size, shade } of blobs) {
    for (let i = 0; i < 520; i++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()),
        v = Math.sin(a) * d
      let tx = x + Math.cos(a) * d * size,
        ty = y + v * size
      let lum = shade + (r() - 0.5) * 24 - 11 * v
      c.fillStyle = 'hsl(' + (68 + 26 * r()) + ',39%,' + lum + '%)'
      c.beginPath()
      c.ellipse(tx, ty, 1 + r() * 4, 1 + r() * 2, a, 0, Math.PI * 2)
      c.fill()
    }
  }
  return texture(c)
}
