import * as T from 'three'

// Argon by, 2004, CC BY-SA 3.0. Source, licence and changes in docs/gates10.md.
// The elliptical photo crop, measured in pixels on the 1280 × 1671 file,
// is mapped to a circular face. Keep the sculpted fallback while loading.
export const emblemPhoto = 'gallery/gates-emblem.jpg'
export const crop = [548, 379, 198, 181]

export function medallion() {
  const geo = new T.CircleGeometry(2.12, 48)
  const material = new T.MeshStandardMaterial({
    roughness: .77, metalness: .12, bumpScale: .065, emissiveIntensity: .2,
    emissive: 0xffdfbd,
  })
  material.visible = false
  const mesh = new T.Mesh(geo, material)
  mesh.name = 'Кирова, 2 · БССР'
  mesh.userData.gateMedallion = true
  mesh.position.set(28.79, 38.93, 8.55 + .91)
  const url = typeof ASSETS !== 'undefined' && ASSETS[emblemPhoto]
  if (url && typeof document !== 'undefined') {
    new T.ImageLoader().load(url, image => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 192
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, ...crop, 0, 0, 192, 192)
      const frame = ctx.getImageData(0, 0, 192, 192)
      // Lift the shaded metal. Preserve the dark grooves in the cast lettering.
      for (let i = 0; i < frame.data.length; i += 4) {
        const p = frame.data
        const v = (p[i] + 2*p[i+1] + p[i+2]) * .6 - 8
        p[i] = v * .94
        p[i+1] = v
        p[i+2] = v * 1.02
      }
      ctx.putImageData(frame, 0, 0)
      const map = new T.CanvasTexture(canvas)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      material.map = material.bumpMap = material.emissiveMap = map
      material.needsUpdate = true
      material.visible = true
    })
  }
  return mesh
}
