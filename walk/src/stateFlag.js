import * as T from 'three'

// Reproject the hoist from the credited raster. The white margin in previews
// is included in the source strip. Rebuild both colour fields on exact thirds.
export const flagArtwork = 'gallery/belarus-flag.png'
export const flagLayout = Object.freeze({
  length: 3, height: 1.5, widthPx: 1800, heightPx: 900, hoistPx: 200, redPx: 600,
  sourceHoistPx: 116, sourceHeightPx: 500,
})
export function stateFlag() {
  const f = flagLayout
  const mat = new T.MeshLambertMaterial({side: T.DoubleSide})
  const mesh = new T.Mesh(new T.PlaneGeometry(f.length, f.height), mat)
  mesh.name = 'Дом правительства · Государственный флаг'
  mesh.userData.keepUV = true
  mesh.position.set(.45 + .083 + f.length / 2, 39.05, -3)
  mat.visible = false
  const url = typeof ASSETS !== 'undefined' && ASSETS[flagArtwork]
  if (url && typeof document !== 'undefined') {
    new T.ImageLoader().load(url, source => {
      const sheet = document.createElement('canvas')
      sheet.width = f.widthPx
      sheet.height = f.heightPx
      const ctx = sheet.getContext('2d')
      ctx.drawImage(source, 0, 0, f.sourceHoistPx, f.sourceHeightPx, 0, 0, f.hoistPx, f.heightPx)
      ctx.fillStyle = '#cf1721'
      ctx.fillRect(f.hoistPx, 0, f.widthPx - f.hoistPx, f.redPx)
      ctx.fillStyle = '#007c30'
      ctx.fillRect(f.hoistPx, f.redPx, f.widthPx - f.hoistPx, f.heightPx - f.redPx)
      mat.map = new T.CanvasTexture(sheet)
      mat.map.colorSpace = T.SRGBColorSpace
      mat.map.anisotropy = 8
      mat.visible = true
      mat.needsUpdate = true
    })
  }
  return mesh
}
