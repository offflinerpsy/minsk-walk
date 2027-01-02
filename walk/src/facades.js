// Four hand-drawn variants per bay, packed in a single atlas. The alpha
// channel measures glass coverage. Nothing here needs transparent sorting.
import * as T from 'three'
import { masonryGLSL, mineralField } from './masonry.js'
import { bindWalls } from './minskMaterials.js'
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
// width, lintel position and height in a nominal 3.5 m module.
const openings = [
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
]
const apertureGLSL = openings.map(([w,y,h]) =>
  `vec4(${[128-w/2, 256-y-h, w, h].map(v => v.toFixed(1)).join(',')})`
).join(', ')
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
    // Offset masonry is now projected in metres, across adjacent bays.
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
    const [w, y, h] = openings[kind]
    const x = 128 - w / 2
    if (kind < bay.shop && kind !== bay.office) {
      fade(x - 7, y + h, w + 14, 43, ['#36251c62', '#49342500'])
      fade(x + w, y - 4, 16, h + 10, ['#38271845', '#47392300'], true)
      for (const corner of [x - 9, x + w + 4]) {
        for (let i = 0; i < 6; i++)
          fade(corner + 8*r(), y+h+6, 1+2*r(), 11+47*r(), ['#4d402923','#59482a00'])
      }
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
  vec3 worldN=inverseTransformDirection(normal,viewMatrix);
  vec2 wall=abs(worldN.y)>.75?blockPoint.xz:vec2(dot(blockPoint.xz,vec2(worldN.z,-worldN.x)),blockPoint.y);
  float closeUp=1.-smoothstep(29.,144.,length(vViewPosition));
  if(vMapUv.x<0. && (floor(vBay)==6. || floor(vBay)==7.)){
    // Rear wall of the recessed shops only. Warm pools below the suspended
    // lamps and slatted timber stay fixed as the front displays move in view.
    vec2 q=vec2(-vMapUv.x-.5,vMapUv.y);
    float t=abs(q.x);
    float seed=fract(vBay);
    vec2 offset=vec2(8.*(t-.096),4.2*(q.y-.53));
    float cone=exp(-dot(offset,offset));
    float edge=1.-smoothstep(.15,.385,t);
    float slat=.5+.5*cos(138.*q.x);
    float panel=.68+.32*slat*(1.-smoothstep(.005,.026,fwidth(q.x)));
    vec3 wood=mix(vec3(.21,.126,.073),vColor,.35);
    vec3 lamp=mix(vec3(1.,.56,.27),vec3(1.,.76,.45),seed);
    diffuseColor.rgb*=wood*(.4+.38*edge)*panel;
    totalEmissiveRadiance+=lamp*panel*(.033+.27*cone+.14*edge)*(.49+1.12*dusk);
  } else if (vBay >= 0.0) {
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
    // Panel ageing and differently tinted glazing, fixed to the bay in
    // world space. Remains visible after the fine normal detail fades out.
    if(kind<6.){
      vec3 tint=mix(vec3(.68,.83,.99),vec3(1.10,.91,.74),dice.y);
      float stain=.93+.085*dice.x+.055*dice.y;
      diffuseColor.rgb*=mix(vec3(stain),tint*(.61+.67*dice.x),glass);
    }
    // Keep the atlas frames, doors and painted transoms free of masonry.
    vec4 opening=apertures[clamp(int(kind),0,10)];
    vec2 moduleUV=fract(vMapUv)*256.-opening.xy;
    vec2 paneUV=(moduleUV-11.)/(opening.zw-22.);
    if(closeUp>0. && (kind<12. || kind==15.)){
      float rim=kind<3.?12.:5.;
      vec2 edge=min(moduleUV,opening.zw-moduleUV);
      float mask=kind>=11.?1.:1.-smoothstep(-rim-2.,-rim,min(edge.x,edge.y));
      bool stone=kind==2. || kind==7. || kind==11.;
      vec3 body=kind==4.?mwBrick(wall):stone?mwStone(wall):mwPlaster(wall);
      if(stone)body*=coursing(wall,1.);
      float spill=kind==11.?1.2:.52;
      float weight=closeUp*mask*(1.-glass);
      diffuseColor.rgb*=mix(vec3(1.),body,weight);
      diffuseColor.rgb*=wornFinish(wall,worldN,normal,weight*.68,spill,false,stone);
      if(kind==11.)diffuseColor.rgb*=1.-.30*closeUp*(1.-smoothstep(.70,1.,vMapUv.y));
    }
    if (glass > .005 && kind < 11.) {
      vec3 ray = normalize(-vViewPosition);
      vec3 reflected = inverseTransformDirection(reflect(ray, normal), viewMatrix);
      float sky = smoothstep(.05, .6, reflected.y);
      float sheen = pow(1.0 - clamp(abs(dot(ray, normal)), .0, 1.), 4.);
      vec3 reflection=vec3(.55,.75,1.);
      if(closeUp>0.) {
        float a=phase>0.?2.5:1.3;
        reflected.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*reflected.xz;
        reflected.y=max(.015,reflected.y);
        reflection=mix(reflection,texture2D(panorama,equirectUv(normalize(reflected))).rgb,closeUp);
      }
      totalEmissiveRadiance += glass * (phase>1.?.10:1.) * reflection
        * (.042 + sky*.26 + sheen*.44);
      bool store = kind >= 6. && kind < 9.;
      float on = step(store ? .09 : .67, dice.y);
      vec3 lamp = mix(vec3(1., .48, .16), vec3(1., .79, .58), dice.x);
      if(kind<5. && closeUp>0.){
        vec3 incident=normalize(blockPoint-cameraPosition);
        // Atlas U runs leftward on outside faces, so mirror it for local +X.
        vec2 windowUV=vec2(1.-paneUV.x,paneUV.y);
        float seed=fract(dice.x*7.+dice.y);
        totalEmissiveRadiance+=innerLight(windowUV,incident,worldN,seed,dusk,on)*glass*closeUp*.84;
      }
      totalEmissiveRadiance += lamp * glass * dusk * on *
        (.21 + dice.y * .25 + pixel.r * 1.45)*(kind<5.?1.-.61*closeUp:1.);
    }
  } else {
    diffuseColor.rgb *= vColor;
    if(vBay == -2.){
      if(closeUp>0.) {
        diffuseColor.rgb*=mix(vec3(1.),mwStone(wall)*coursing(wall,1.),closeUp);
        diffuseColor.rgb*=wornFinish(wall,worldN,normal,.65*closeUp,.38,false,true);
      }
      float turn=1.-abs(dot(worldN,normalize(blockPoint-cameraPosition)));
      totalEmissiveRadiance+=vec3(.055,.065,.078)*turn*turn*(1.-.7*dusk);
    } else if(vBay == -3. || vBay == -5.){
      if(vBay == -3. && closeUp>0.)
        diffuseColor.rgb*=wornFinish(wall,worldN,normal,.71*closeUp,.14,true,false);
      totalEmissiveRadiance+=vColor*vec3(1.,.81,.61)*(.34+.85*dusk);
    } else if(vBay == -4. || vBay == -7.){
      float rim=1.-abs(dot(worldN,normalize(blockPoint-cameraPosition)));
      vec3 metalLight=vec3(.82,.88,.99)*rim*rim*(.32-.18*dusk);
      totalEmissiveRadiance+=metalLight+vColor*(vBay == -4. ? .46+.55*dusk : .14);
    } else if(vBay == -8.){
      float h=vMapUv.y;
      float gold=1.-smoothstep(.04,.068,abs(h-.82));
      gold+=1.-smoothstep(.012,.033,abs(h-.675));
      vec3 body=mix(vColor,vec3(.82,.53,.19),gold);
      float shine=pow(max(0.,dot(worldN,normalize(cameraPosition-blockPoint+vec3(1.,2.,0.)))),18.);
      diffuseColor.rgb*=body;
      totalEmissiveRadiance+=body*vec3(1.,.86,.74)*(.21+.31*h+.68*dusk)
        +shine*vec3(.25,.21,.16);
    } else if(vBay == -6.){
      totalEmissiveRadiance+=vColor*(1.8+2.8*dusk);
    } else if(closeUp>0.)diffuseColor.rgb*=wornFinish(wall,worldN,normal,.51*closeUp,.35,false,false);
  }
`

export function facadeMaterial(panorama, phase) {
  const material = new T.MeshLambertMaterial({
    map: makeAtlas(),
    vertexColors: true,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
  })
  const dusk = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = dusk
    shader.uniforms.panorama = panorama
    shader.uniforms.phase = phase
    shader.uniforms.mineral = { value: mineralField() }
    shader.vertexShader =
      'attribute float panel; varying vec3 blockPoint; flat varying float vBay;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vBay = panel; blockPoint=position;')
    shader.fragmentShader =
      `${masonryGLSL}
       const vec4 apertures[11] = vec4[11](${apertureGLSL});
       varying vec3 blockPoint;
       uniform sampler2D panorama;
       uniform float phase, dusk;
       flat varying float vBay;
      ` +
      shader.fragmentShader
        .replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', surface)
    bindWalls(shader)
  }
  return {
    material,
    sunset: (on) => {
      dusk.value = +!!on
    },
  }
}
