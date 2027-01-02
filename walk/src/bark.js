import * as T from 'three'
import { rand } from './geo.js'

// Periodic value noise. Stretch the cells vertically, then bend the long
// channels with two slower fields so the ridges break up at different heights.
function field(r, columns, rows) {
  const values = Float32Array.from({ length: columns * rows }, r)
  return (u, v) => {
    const x = (u + 1) * columns,
      y = (v + 1) * rows
    const i = Math.floor(x),
      j = Math.floor(y)
    const a = x - i,
      b = y - j,
      tx = a * a * (3 - 2 * a),
      ty = b * b * (3 - 2 * b)
    const left = i % columns,
      right = (i + 1) % columns
    const top = (j % rows) * columns,
      bottom = ((j + 1) % rows) * columns
    return (
      ((1 - tx) * values[top + left] + tx * values[top + right]) * (1 - ty) +
      ((1 - tx) * values[bottom + left] + tx * values[bottom + right]) * ty
    )
  }
}
export function barkRelief(width = 256, height = 512) {
  const r = rand(142),
    drift = field(r, 6, 7),
    warp = field(r, 21, 13),
    groove = field(r, 33, 12),
    crack = field(r, 77, 32),
    grain = field(r, 119, 140),
    moss = field(r, 9, 16)
  const pixels = new Uint8ClampedArray(width * height * 4),
    normals = new Uint8ClampedArray(pixels.length)
  const heights = new Float32Array(width * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x,
        u = x / width,
        v = y / height
      const s = u + 0.065 * drift(u, v) + 0.019 * warp(u, v)
      const fine = grain(s, v),
        fissure = Math.abs(groove(s, v) - 0.48)
      const h = 0.5 * Math.min(1, 5 * fissure) + 0.3 * crack(s, v) + 0.15 * fine + 0.05 * r()
      heights[i] = h
      const lichen = Math.max(0, moss(s, v) + 0.2 * fine - 0.78) * 115
      const lum = 46 + 139 * h + 29 * (r() - 0.5)
      pixels.set([lum + lichen * 0.7, lum * 0.91 + lichen, lum * 0.81 + 0.65 * lichen, 255], 4 * i)
    }
  // Row zero is the bottom edge in a DataTexture. Sample across the seam.
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const dx =
        2.2 * (heights[i + (x ? -1 : width - 1)] - heights[i + (x === width - 1 ? 1 - width : 1)])
      const dy =
        2.2 *
        (heights[(i + heights.length - width) % heights.length] - heights[(i + width) % heights.length])
      const n = 127 / Math.hypot(dx, dy, 1)
      normals.set([128 + dx * n, 128 + dy * n, 128 + n, 255], 4 * i)
    }
  function tex(array) {
    const t = new T.DataTexture(new Uint8Array(array.buffer), width, height)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.generateMipmaps = true
    t.magFilter = T.LinearFilter
    t.minFilter = T.LinearMipmapLinearFilter
    t.anisotropy = 2
    t.needsUpdate = true
    return t
  }
  const map = tex(pixels)
  map.colorSpace = T.SRGBColorSpace
  return { map, normalMap: tex(normals) }
}
