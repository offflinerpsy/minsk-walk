import {installGrove21} from './additions/grove21.js'
import {barkMaps} from './minskMaterials.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rand } from './geo.js'
import { roadHeight } from './curbs.js'
import { treeFeet } from './treeFoot.js'
import { forms, specimen } from './treeModels.js'
import { barkRelief } from './bark.js'
import { crowns } from './treeTextures.js'

// Deform the shadow caster and visible tree identically, including the shared branch anchors.
function breeze(material, wind, foliage, wash) {
  const lanterns = wash && !material.isMeshDepthMaterial
  material.customProgramCacheKey = () =>
    (foliage ? 'tree-leaves' : 'tree-trunk') + (lanterns ? '-lit' : '')
  material.onBeforeCompile = (s) => {
    s.uniforms.breeze = wind
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float phase=dot(root,vec2(.12,.07));
      // Broad travelling gusts. Heavier lower limbs stay close to the leader.
      float gust=.5+.5*sin(.67*breeze-phase*.44);
      float wave=(.006+.014*gust)*sin(breeze*1.43-phase)+.004*sin(breeze*2.11+phase*1.82);
      float height=max(0.,position.y);
      // Upper limbs and their shadows share this transform. Leave trunks at eye height intact.
      if(root.x>491. && root.x<663. && root.y> -72. && root.y<245.){
        float high=smoothstep(1.9,4.1,height*length(instanceMatrix[1].xyz));
        transformed.xz*=1.0+high*(.93+.24*sin(phase*3.94));
        transformed.y+=high*height*(.18+.115*sin(phase*1.1));
      }
      float flex=wave*height*height;
      // A shared bend keeps the wood, leaves and shadow attached, even on
      // neighbouring instances of the same species.
      float split = .05*sin(phase*12.3);
      transformed.xz *= 1.+split*sin(9.*height);
      transformed.x += split*height*height;
      transformed.z += .025*sin(phase*3.1)*height*height;
      ${
        foliage
          ? `
        float flutter=sin(4.7*breeze+phase+dot(position,vec3(19.,8.,15.)));
        float reach=.37+.63*smoothstep(.06,.26,length(position.xz));
        float tip=(.002+.0047*gust)*flutter*reach;
        flex+=tip;
        transformed.y+=tip*.65;
      `
          : ''
      }
      vec2 windDir=vec2(.9,.44);
      transformed.x+=flex*dot(windDir,normalize(instanceMatrix[0].xz));
      transformed.z+=flex*dot(windDir,normalize(instanceMatrix[2].xz));
    `,
      )
    if (lanterns) {
      // Reuse the terrain's small light field, one texture lookup per nearby
      // vertex after dusk. No extra depth pass, lighting pass or scene lights.
      s.uniforms.lanternMap = { value: wash.map }
      s.uniforms.lanternCentre = { value: wash.anchor }
      s.uniforms.lanternLevel = wash.night
      s.vertexShader =
        `
        uniform sampler2D lanternMap;
        uniform vec2 lanternCentre;
        uniform float lanternLevel;
        varying float lampBounce;
      ` +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        lampBounce=0.;
        if(lanternLevel>0.){
          vec3 vertex=(instanceMatrix*vec4(transformed,1.)).xyz;
          vec2 q=(vec2(vertex.x,-vertex.z)-lanternCentre)/256.;
          float span=max(abs(q.x),abs(q.y));
          if(span<.5){
            float dy=vertex.y-instanceMatrix[3].y-4.;
            lampBounce=lanternLevel*texture2D(lanternMap,q+.5).r*(1.-smoothstep(.409,.5,span))/(1.+.14*dy*dy);
          }
        }
        #include <project_vertex>
      `,
        )
      s.fragmentShader =
        'varying float lampBounce;\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=lampBounce*diffuseColor.rgb*vec3(1.74,1.02,.33);
      `,
        )
    }
    if (!foliage || material.isMeshDepthMaterial) return
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <alphatest_fragment>',
        `
        // Thin out edge-on sprays before their texture stretches into a streak.
        vec3 plane=cross(dFdx(vViewPosition),dFdy(vViewPosition));
        float viewAngle=abs(dot(normalize(plane),normalize(vViewPosition)));
        diffuseColor.a*=smoothstep(.16,.59,viewAngle);
        #include <alphatest_fragment>
        // Cooler half-tones inside the crown, lighter outer tips.
        float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,.81)*mix(vec3(.72,.93,1.06),vec3(1.14,1.02,.83),smoothstep(.06,.37,lum));
      `,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `
        #include <normal_fragment_begin>
        normal *= faceDirection;
      `,
      )
      .replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Broad backlit glow through the thin outer leaves.
          float forwardLight=max(0.,dot(-directionalLights[0].direction,normalize(vViewPosition)));
          float scatter=.022+.148*forwardLight*forwardLight;
          float rim=1.-abs(dot(normal,normalize(vViewPosition)));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*
            vec3(1.15,.94,.37)*scatter*(.8+.58*rim);
        #endif
      `,
      )
  }
  return material
}

export function groves(scene, planted, wash) {
  const r = rand(7403),
    dummy = new T.Object3D(),
    tint = new T.Color()
  const [detail, silhouette] = crowns()
  const feet = treeFeet(scene)
  const wind = { value: 0 }
  const bark = breeze(
    new T.MeshLambertMaterial({ ...(barkMaps()??barkRelief()), vertexColors: true }),
    wind,
    false,
    wash,
  )
  const parkGrove = installGrove21(scene, planted, detail, bark, wind)
  const cutout = { map: detail, side: T.DoubleSide, shadowSide: T.DoubleSide, alphaTest: 0.39 }
  const leaf = breeze(new T.MeshLambertMaterial({ ...cutout, vertexColors: true }), wind, true, wash)
  const shadows = [{}, cutout].map((options, i) =>
    breeze(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, ...options }), wind, !!i),
  )
  const distant = new T.MeshLambertMaterial({ map: silhouette, side: T.DoubleSide, alphaTest: 0.32 })
  distant.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal*=faceDirection;',
    )
  }
  const twig = new T.MeshLambertMaterial()
  const branches = new T.CylinderGeometry(0.011, 0.02, 0.51, 3, 1, true).translate(0, 0.21, 0)
  const far = new T.PlaneGeometry(0.92, 0.82)
  const crossed = mergeGeometries([
    far.clone(),
    far.clone().rotateY(Math.PI / 2),
    far.clone().rotateX(Math.PI * 0.45),
  ]).translate(0, 0.59, 0)
  const { normal, position } = crossed.attributes
  for (let i = 0; i < normal.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(position, i)
    p.y = p.y * 0.85 - 0.17
    normal.setXYZ(i, ...p.normalize())
  }
  const variants = forms.map((_, i) => specimen(i))
  const districts = new Map()
  const cell = 96
  for (const [x, z, h] of planted) {
    const i = Math.floor(x / cell),
      j = Math.floor(z / cell)
    const group = Math.floor(i / 3) * 1000 + Math.floor(j / 3),
      key = i * 1000 + j
    if (!districts.has(group)) districts.set(group, { tiles: new Map(), meshes: [] })
    const tiles = districts.get(group).tiles
    if (!tiles.has(key))
      tiles.set(key, { x: (i + 0.5) * cell, z: (j + 0.5) * cell, lod: 0, items: [], meshes: [] })
    const a = r() * Math.PI * 2,
      w = 0.85 + 0.23 * r(),
      q = r()
    // Keep locations and RNG sequence fixed. Prefer mature broadleaf forms in the park.
    const inPark = x>491 && x<663 && z>-72 && z<245
    const n = inPark ? (q < .045 ? 1 : q < .69 ? 2 : 0) : q < 0.24 ? 1 : q < 0.52 ? 2 : 0
    tiles
      .get(key)
      .items.push({ x, z, h, y: roadHeight(x, z), a, w, n, color: forms[n].green[Math.floor(r() * 3)] })
  }
  function plant(items, [trunk, crown], near) {
    const trees = [
      new T.InstancedMesh(trunk, near ? bark : twig, items.length),
      new T.InstancedMesh(crown, near ? leaf : distant, items.length),
    ]
    for (let i = 0; i < items.length; i++) {
      const { x, z, y, w, h, n, a, color } = items[i]
      dummy.position.set(x, y, z)
      dummy.rotation.y = a
      for (let m = 0; m < 2; m++) {
        const d = h * w * (!near && m ? (n === 1 ? 0.56 : n === 2 ? 1.06 : 0.9) : 1)
        dummy.scale.set(d, h, d)
        dummy.updateMatrix()
        trees[m].setMatrixAt(i, dummy.matrix)
        trees[m].setColorAt(
          i,
          tint.set(m ? color : near ? (n === 1 ? '#fffaf9' : '#eee8ec') : '#685747'),
        )
      }
    }
    for (const [id, tree] of trees.entries()) {
      if (near) tree.customDepthMaterial = shadows[id]
      tree.castShadow = near
      tree.receiveShadow = near
      scene.add(tree)
    }
    return trees
  }
  function release(meshes) {
    for (const mesh of meshes) {
      scene.remove(mesh)
      mesh.dispose()
    }
    meshes.length = 0
  }
  // Only nearby trees need branches. Group distant trees from nine adjacent
  // tiles in one pair of draws. Rebuild that pair only when membership changes.
  let prevX = Infinity,
    prevZ = Infinity
  return (t, { x, z }) => {
    wind.value = t
    if (Math.max(Math.abs(x - prevX), Math.abs(z - prevZ)) < 3) return
    prevX = x
    prevZ = z
    parkGrove(x,z)
    const nearby = []
    const threshold = innerWidth < 750 ? 121 : 144
    for (const district of districts.values()) {
      let dirty = false
      for (const tile of district.tiles.values()) {
        const d = (x - tile.x) ** 2 + (z - tile.z) ** 2
        const radius = threshold + (tile.lod === 2 ? 24 : 0)
        const lod = d < radius ** 2 ? 2 : d < (tile.lod ? 958 : 934) ** 2 ? 1 : 0
        if (d < 101 ** 2)
          for (const item of tile.items) {
            const d = (item.x - x) ** 2 + (item.z - z) ** 2
            if (d < 32 ** 2) nearby.push({ item, d })
          }
        if (lod === tile.lod) continue
        if (lod === 1 || tile.lod === 1) dirty = true
        release(tile.meshes)
        tile.lod = lod
        if (lod === 2)
          for (let n = 0; n < variants.length; n++) {
            const items = tile.items.filter((v) => v.n === n)
            if (items.length) tile.meshes.push(...plant(items, variants[n], true))
          }
      }
      if (dirty) {
        release(district.meshes)
        const items = []
        for (const tile of district.tiles.values()) if (tile.lod === 1) items.push(...tile.items)
        if (items.length) district.meshes = plant(items, [branches, crossed], false)
      }
    }
    feet(nearby)
  }
}
