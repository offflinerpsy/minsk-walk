// Four hand-drawn variants per bay, packed in a single atlas. The alpha
// channel measures glass coverage. Nothing here needs transparent sorting.
import * as T from 'three'
import { rand } from './geo.js'

export const bay = {
  townhouse: 0,
  classical: 1,
  avenue: 2,
  panel: 3,
  brick: 4,
  office: 5,
  shop: 6,
  arcade: 7,
  retail: 8,
  oak: 9,
  entry: 10,
  stone: 11,
  zinc: 12,
  tile: 13,
  gravel: 14,
  stucco: 15,
}
function makeAtlas() {
  const size = 256,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 8
  const g = canvas.getContext('2d', { willReadFrequently: true })
  const r = rand(93483)
  function rect(x, y, w, h, fill) {
    g.fillStyle = fill
    g.fillRect(x, y, w, h)
  }
  function fade(x, y, w, h, colors, across = false) {
    const ink = g.createLinearGradient(x, y, across ? x + w : x, across ? y : y + h)
    colors.forEach((c, i) => ink.addColorStop(i / (colors.length - 1), c))
    rect(x, y, w, h, ink)
  }
  function relief(x, y, w, h, overhang = 6) {
    fade(x - 1, y + h - 1, w + 3, overhang, ['#20140887', '#301d0d00'])
    fade(x, y, w, h, ['#fff', '#fffdf9', '#cfc8bc'])
    rect(x, y + h - 2, w, 2, '#9a9387')
  }
  // Double-hung casements and shop glazing. The actual frame covers
  // the glass mask after the panes have been painted.
  function glass(x, y, w, h, variant, shop, office) {
    fade(
      x,
      y,
      w,
      h,
      [
        ['#303a42', '#718698', '#384856', '#25282e'],
        ['#222630', '#51687a', '#333e48', '#272526'],
        ['#303e46', '#7c93a1', '#495663', '#3a3835'],
        ['#171c24', '#4a5f71', '#2d3643', '#20232b'],
      ][variant],
    )
    for (let i = 0; i < 6; ++i) {
      let left = x + (i * w) / 6,
        top = y + (0.4 + r() * 0.22) * h
      rect(left, top, w / 6 + 1, y + h - top, '#11192656')
      for (let j = 0; j < 3; j++) rect(left + 4, top + 6 + j * 15, 4, 6, '#e1dbbf21')
    }
    if (shop) {
      // Recessed shelves, pendants, and a brightly edged display plinth.
      rect(x + 6, y + h * 0.28, w - 12, h * 0.72, '#1c1a1c7e')
      if (variant === 2) {
        // A curtain and a pool of light above a café table.
        fade(x + 10, y + h * 0.52, w - 20, h * 0.48, ['#c5986950', '#5e473763', '#34271e85'])
        rect(126, y + h * 0.76, 5, h * 0.23, '#211f1e')
        rect(98, y + h * 0.75, 61, 4, '#382a20')
        for (const side of [x + 20, x + w - 39]) {
          rect(side, y + h * 0.68, 19, h * 0.13, '#71452f')
          rect(side + 7, y + h * 0.81, 4, h * 0.18, '#27201f')
        }
      }
      if (variant === 3) {
        rect(x + 12, y + h * 0.32, w - 24, h * 0.59, '#d6b9835e')
        for (let i = 0; i < 10; i++) rect(x + 12, y + h * (0.36 + 0.05 * i), w - 24, 2, '#2e271e75')
      }
      for (let j = 0; j < 3; j++) {
        if (variant === 0 || (variant === 1 && j === 2)) {
          const base = y + h * (0.63 + j * 0.14)
          rect(x + 10, base, w - 20, 3, '#886e52')
          for (let i = 12; i < w - 16; i += 10)
            rect(
              x + i,
              base,
              6 + r() * 4,
              -4 - r() * 14,
              ['#c7a6798c', '#965135a1', '#738897aa'][Math.floor(r() * 3)],
            )
        }
        const a = x + w * (0.22 + 0.28 * j)
        rect(a, y, 1.4, h * 0.33, '#272123ac')
        rect(a - 4, y + h * 0.33, 9, 3, '#ffebbd')
        fade(a - 16, y + h * 0.33 + 3, 32, 34, ['#f9cc723b', '#e6a24400'])
      }
      rect(x, y + h - 16, w, 16, '#1e1817a8')
    } else if (variant === 1 || office) {
      const l = h * (0.18 + 0.47 * r())
      rect(x, y, w, l, '#ceccc98d')
      for (let k = 5; k < l; k += 4) rect(x, y + k, w, 1, '#473e3a80')
    } else if (variant !== 3) {
      for (let d of [-1, 1]) {
        let width = w * (0.13 + 0.17 * r())
        for (let j = 0; j < width; j += 8) {
          fade(x + (d < 0 ? j : w - j - 8), y, 8.5, h, ['#ada9a14f', '#eae4d994', '#7e7c7961'], true)
        }
      }
    }
    fade(x, y, w, h * 0.16, ['#0f1016ae', '#17192000'])
    g.globalCompositeOperation = 'destination-out'
    rect(x, y, w, h, '#000000a8')
    g.globalCompositeOperation = 'source-over'
  }
  function opening(x, y, w, h, kind, variant) {
    const shop = kind >= bay.shop && kind <= bay.retail,
      door = kind === bay.oak || kind === bay.entry
    const arch = kind === bay.arcade,
      office = kind === bay.office
    const dark = shop || door || office || kind === bay.avenue
    const trim = dark ? '#3b3632' : '#e7e5d9'
    function outline(inset) {
      g.beginPath()
      if (arch) {
        g.arc(128, y + w / 2, w / 2 - inset, Math.PI, 2 * Math.PI)
        g.lineTo(x + w - inset, y + h - inset)
        g.lineTo(x + inset, y + h - inset)
      } else g.rect(x + inset, y + inset, w - inset * 2, h - inset * 2)
      g.closePath()
    }
    if (kind < bay.panel || kind === bay.oak || arch) {
      outline(-10)
      g.strokeStyle = '#948879'
      g.lineWidth = 2
      g.stroke()
      outline(-5)
      g.strokeStyle = '#fffdf7'
      g.lineWidth = 9
      g.stroke()
    }
    g.save()
    outline(0)
    g.clip()
    rect(x, y, w, h, '#554f46')
    rect(x, y + 10, w, h - 10, '#bfb8aa')
    rect(x + w - 6, y + 7, 6, h, '#918579')
    outline(6)
    g.clip()
    rect(x, y, w, h, trim)
    g.save()
    outline(11)
    g.clip()
    glass(x + 11, y + 11, w - 22, h - 22, variant, shop, office)
    g.restore()
    function bar(a, b, width, height) {
      rect(a + 2, b + 1, width, height, '#0e1116b8')
      rect(a, b, width, height, trim)
      rect(a, b, width, 1.2, dark ? '#938270' : '#fff')
      rect(a, b, 1, height, dark ? '#7a6e5d' : '#fff')
    }
    if (arch) {
      let radius = w / 2,
        cy = y + radius
      for (let i = 1; i < 6; i++) {
        g.beginPath()
        g.moveTo(128, cy)
        g.lineTo(128 + radius * Math.cos((i * Math.PI) / 6), cy - radius * Math.sin((i * Math.PI) / 6))
        g.strokeStyle = trim
        g.lineWidth = 3.5
        g.stroke()
      }
    }
    let cross = y + (arch ? w / 2 : h * (office ? 0.79 : shop || door ? 0.22 : 0.31))
    bar(x + 4, cross, w - 8, shop || door ? 8 : 5)
    let panes = shop || kind === bay.panel || kind === bay.brick ? 3 : 2
    for (let i = 1; i < panes; i++) {
      const b = arch ? cross : y + 7
      bar(x + (w * i) / panes - 2, b, 4.5, y + h - b - 7)
    }
    if (kind === bay.townhouse || kind === bay.avenue) bar(x + 5, y + h * 0.63, w - 10, 3)
    if (door) {
      const oak = kind === bay.oak
      for (let center of [128 - w / 4, 128 + w / 4]) {
        const a = center - w / 4 + 4,
          width = w / 2 - 8
        rect(a, cross + 4, width, h, oak ? '#51392b' : '#343c3d')
        for (let j = 0; j < 2; j++) {
          const b = cross + 12 + j * h * 0.34
          rect(a + 5, b, width - 10, h * 0.3, '#171919')
          if (!j) glass(a + 8, b + 3, width - 16, h * 0.3 - 6, 3, false, false)
          else
            fade(
              a + 7,
              b + 2,
              width - 14,
              h * 0.3 - 4,
              oak ? ['#36241c', '#6f4b34'] : ['#25292a', '#454b4c'],
            )
        }
        const pull = center < 128 ? 117 : 136
        rect(pull, cross + h * 0.27, 3, 27, '#ccac73')
      }
    }
    g.restore()
  }
  function paint(kind, v) {
    rect(0, 0, size, size, '#fcfcfa')
    if (kind === bay.tile) {
      for (let j = -1; j < 12; j++)
        for (let i = 0; i < 16; i++) {
          const x = i * 16,
            y = (j * size) / 12
          fade(x, y, 16, 24, ['#aea599', '#fff', '#ede4dc', '#cdc4bc', '#a89b91'], true)
          rect(x, y, 16, 2, '#47312365')
          rect(x, y + 2, 16, 1, '#fff6')
          rect(x, y, 16, 23, 'rgba(51,20,4,' + r() * 0.14 + ')')
        }
      return
    }
    if (kind === bay.zinc || kind === bay.gravel) {
      const zinc = kind === bay.zinc
      for (let x = 12; x < 256; x += zinc ? 51 : 84) {
        fade(x - 8, 0, 10, 256, ['#60524600', zinc ? '#3d342a80' : '#3d342a25'], true)
        rect(x, 0, zinc ? 2 : 1, 256, '#74716c')
        if (zinc) rect(x + 2, 0, 2, 256, '#fff')
        rect(x + 2, v * 45 + 20, 49, 1, '#43382b66')
      }
      return
    }
    const ashlar = kind === bay.stone || kind === bay.arcade || kind === bay.avenue
    if (ashlar || kind === bay.brick) {
      const rows = kind === bay.brick ? 32 : kind === bay.avenue ? 6 : 8
      const dx = kind === bay.brick ? 25.6 : 128,
        dy = 256 / rows
      for (let i = 0; i < rows; i++) {
        for (let j = (-(i % 2) * dx) / 2; j < 256; j += dx) {
          const y = i * dy
          rect(j, y, dx, dy, 'rgba(98,69,44,' + r() * (ashlar ? 0.045 : 0.21) + ')')
          rect(j, y, dx, 1.35, ashlar ? '#86807280' : '#b1a393a0')
          rect(j, y, 1, dy, ashlar ? '#86807255' : '#e6e0d6')
        }
      }
    }
    if (kind === bay.stone || kind === bay.stucco) {
      for (let i = 0; i < 40; i++)
        fade(r() * 256, 0, 2 + r() * 6, 85 + r() * 160, ['#47382609', '#49382700'])
      return
    }
    if (kind === bay.panel) {
      rect(0, 0, 256, 5, '#958d80')
      rect(0, 0, 4, 256, '#ada89f')
      rect(0, 5, 256, 2, '#fff')
    }
    // width, lintel position and height in a nominal 3.5 m module.
    const [w, y, h] = [
      [102, 43, 146],
      [108, 40, 148],
      [104, 43, 149],
      [145, 56, 128],
      [130, 49, 132],
      [260, 6, 218],
      [176, 40, 187],
      [171, 17, 217],
      [232, 34, 205],
      [130, 46, 205],
      [123, 49, 202],
    ][kind]
    const x = 128 - w / 2
    if (kind < bay.shop && kind !== bay.office) {
      fade(x - 7, y + h, w + 14, 43, ['#49342535', '#49342500'])
      for (let edge of [x - 6, x + w + 1]) fade(edge, y + h, 5, 56, ['#573f2d1b', '#634b3700'])
    }
    opening(x, y, w, h, kind, v)
    if (kind !== bay.office) relief(x - 13, y + h, w + 26, 8, 13)
    if (kind === bay.avenue || kind === bay.classical || kind === bay.oak) {
      relief(x - 15, y - 15, w + 30, 9, 12)
      relief(x - 20, y - 21, w + 40, 6, 7)
      relief(x - 23, y - 24, w + 46, 3, 4)
      if (kind === bay.avenue) {
        rect(x + 2, y + h + 16, w - 4, 34, '#b4a798')
        relief(x + 4, y + h + 19, w - 8, 31, 3)
        for (let a of [x - 10, x + w]) relief(a, y + h + 7, 10, 16, 7)
      }
    }
    if (kind === bay.arcade) {
      relief(118, 2, 20, 23, 12)
      for (let i of [x - 22, x + w - 6]) relief(i, y + w / 2 - 4, 28, 8, 7)
    }
    if (kind === bay.retail || kind === bay.shop) {
      const width = w + 16
      rect(x - 8, 10, width, y - 11, ['#323231', '#5c3c2e', '#2f4940', '#393331'][v])
      rect(x - 8, 11, width, 1.5, '#b99d68')
      rect(x - 8, y - 5, width, 1, '#ad9469')
      for (let i = 0; i < 3; i++) rect(113 + i * 12, 19, 6, 6, '#bda770')
    }
    if (kind === bay.oak || kind === bay.entry) {
      const a = x + w + 16
      rect(a, 132, 14, 25, '#46413c')
      for (let j = 0; j < 6; j++) rect(a + 3, 135 + 3 * j, 8, 1.4, j ? '#d9d2c3' : '#97bc9d')
    }
  }
  for (let id = 0; id < 64; id++) {
    g.save()
    g.translate((id % 8) * size, Math.floor(id / 8) * size)
    g.beginPath()
    g.rect(0, 0, size, size)
    g.clip()
    paint(Math.floor(id / 4), id % 4)
    g.restore()
  }
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const amplitude = i >= 0.875 * pixels.data.length ? 36 : 16
    const shade = (r() + r() - 1.15) * amplitude
    for (let j = 0; j < 3; j++) pixels.data[i + j] += shade
  }
  g.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Sample with unwrapped derivatives so seams in fract(uv) don't pick a
// lower mip level. One stable random value per floor, bay and wall.
const surface = `
  if (vBay >= 0.0) {
    float kind = floor(vBay);
    vec3 p = fract(vec3(floor(vMapUv), fract(vBay)*173.0) * vec3(.1031,.11369,.13787));
    p += dot(p, p.yzx + 19.19);
    vec2 dice = fract((p.xx + p.yz) * p.zy);
    float tile = kind * 4.0 + floor(dice.x * 4.0);
    vec2 cell = vec2(mod(tile, 8.0), 7.0 - floor(tile * .125));
    vec2 du = dFdx(vMapUv), dv = dFdy(vMapUv);
    vec2 pad = clamp(max(abs(du), abs(dv)) * .63, .003, .38);
    vec2 uv = (cell + clamp(fract(vMapUv), pad, 1.0 - pad)) * .125;
    vec4 pixel = textureGrad(map, uv, du * .125, dv * .125);
    float glass = min(1.0, (1.0 - pixel.a) * 1.52);
    diffuseColor.rgb *= pixel.rgb * mix(vColor, vec3(1.), glass);
    if (glass > .005 && kind < 11.) {
      vec3 ray = normalize(-vViewPosition);
      vec3 reflected = inverseTransformDirection(reflect(ray, normal), viewMatrix);
      float sky = smoothstep(.05, .6, reflected.y);
      float sheen = pow(1.0 - clamp(abs(dot(ray, normal)), .0, 1.), 4.);
      totalEmissiveRadiance += glass * (1.0 - dusk * .92) * vec3(.55,.75,1.)
        * (0.018 + sky * .16 + sheen * .3);
      bool store = kind >= 6. && kind < 9.;
      float on = step(store ? .09 : .67, dice.y);
      vec3 lamp = mix(vec3(1., .48, .16), vec3(1., .79, .58), dice.x);
      totalEmissiveRadiance += lamp * glass * dusk * on *
        (.21 + dice.y * .25 + pixel.r * 1.45);
    }
  } else {
    diffuseColor.rgb *= vColor;
  }
`

export function facadeMaterial() {
  const material = new T.MeshLambertMaterial({
    map: makeAtlas(),
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
  })
  const dusk = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = dusk
    shader.vertexShader =
      'attribute float panel; flat varying float vBay;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vBay = panel;')
    shader.fragmentShader =
      'uniform float dusk; flat varying float vBay;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', surface)
  }
  return {
    material,
    sunset: (on) => {
      dusk.value = +!!on
    },
  }
}
