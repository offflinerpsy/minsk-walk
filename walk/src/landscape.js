import { installRoadMetal } from './roadIron.js'
import { asphaltFunctions, crossingCoordinates, crossingFinish } from './roadSurface.js'
import {installEdge} from './riverEdge.js'
import { bindGround } from './minskMaterials.js'
import { streetTile } from './streetSurface.js'
import { lawnEdges } from './lawn.js'
import { benchSource as parkBench } from './kupalaParkLayout.js'
import { installCurbs, roadHeight, curbSections } from './curbs.js'
import { entranceBandShader } from './additions/kupala-entrance.js'
import { lamps as parkFixtures, piers as parkPiers } from './kupalaParkLayout.js'
import { cutStairs } from './underpassTerrain.js'
import { installUnderpasses } from './underpassModel.js'
import { promenade, spill, deckSpill } from './leafLight.js'
import { installSquare, pavingShader } from './paving.js'
import { installAvenueLamps } from './additions/avenue-lamp.js'
import { streetGlow } from './lighting.js'
import * as T from 'three'
import { buildSpan } from './bridge.js'
import { railAxis } from './oldTownRails.js'
import { city, ground, R, rand, samples, islandSpan } from './geo.js'
import { drawMap, canvas, paint, roads } from './map.js'
import { texture } from './textures.js'
import { groves } from './trees.js'
import { river } from './river.js'

function terrain(scene, image, planted, night, wash) {
  const g = new T.PlaneGeometry(2 * R, 2 * R, samples - 1, samples - 1).rotateX(-Math.PI / 2)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)))
  g.computeVertexNormals()
  cutStairs(g)
  const patch = canvas(innerWidth < 750 ? 1024 : 2048),
    anchor = new T.Vector2(1e5, 1e5)
  const map = texture(image),
    detail = texture(patch)
  map.wrapS = map.wrapT = detail.wrapS = detail.wrapT = T.ClampToEdgeWrapping
  map.anisotropy = 1
  const material = new T.MeshLambertMaterial({ map, alphaTest: 0.48 })
  const lamps = canvas(512),
    lightMap = texture(lamps)
  lightMap.wrapS = lightMap.wrapT = T.ClampToEdgeWrapping
  wash.map = lightMap
  wash.anchor = anchor
  const fixtures = [...city.lamps, ...promenade, ...spill, ...parkFixtures.map(([x,z])=>[x,z,9,.94]), ...parkPiers.map(([x,z])=>[x,z,7,.85])]
  const microSurface = streetTile()
  const metal = installRoadMetal(scene, curbSections(roads), microSurface)
  const lawn = lawnEdges(scene, patch, anchor, innerWidth < 750)
  material.onBeforeCompile = (s) => {
    s.uniforms.microSurface = { value: microSurface }
    s.uniforms.lampMap = { value: lightMap }
    s.uniforms.nightGlow = night
    s.uniforms.focus = { value: anchor }
    s.uniforms.nearby = { value: detail }
    s.fragmentShader =
      `
  ${asphaltFunctions}
  uniform vec2 focus;
  uniform sampler2D nearby,lampMap,microSurface; uniform float nightGlow;
  float grain(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  // Existing mapped paving-stone alleys only. No height displacement or collision changes.
  bool parkPaverStrip(vec2 p,vec2 a,vec2 b,out vec2 st) {
    vec2 d=b-a; float n=length(d); vec2 t=d/n, q=p-a;
    st=vec2(dot(q,vec2(-t.y,t.x)),dot(q,t));
    return abs(st.x)<1.22 && st.y>=0. && st.y<n;
  }
  // Same classified lawn as the map painter. This shades the existing edge;
  // it neither invents lawn patches nor moves the pavement.
  float kupalaLawn(vec3 c){return smoothstep(0.,.035,min(c.g-c.r*1.15,c.g-c.b*1.32));}
  float patches(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
  }
  ` +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec2 m=(vMapUv-.5)*${2 * R}.;
    vec2 uv=(m-focus)/256.;
    float rad=max(abs(uv.x),abs(uv.y));
    vec4 texel=mix(texture2D(nearby,uv+.5),texture2D(map,vMapUv),smoothstep(.375,.50,rad));
    diffuseColor*=texel;
    vec3 litAlbedo=texel.rgb;
    vec3 col=texel.rgb;
    float dist=length(vViewPosition);
    float nearFactor=1.-smoothstep(20.,135.,dist);
    vec2 av=mat2(.765,-.644,.644,.765)*m;
    bool avenue=abs(av.y+632.)<53. && m.x>-710. && m.x<550.;
    bool town=abs(m.x)<235. && abs(m.y+145.)<290.;
    vec2 road=avenue ? av : town ? mat2(.953,.303,-.303,.953)*m : m;
    // In #75 align sidewalk joints with the mapped avenue rather than the world axes.
    // World coordinates in the texture have north-positive Y, unlike scene +Z south.
    ${crossingCoordinates}
    // Map UV south is -m.y. The first, fortieth and forty-second route segments
    // use paving_stones (ways 689916464, 33308576, 33308578); the stairs and asphalt do not.
    vec2 pXZ=vec2(m.x,-m.y), alleyUV=vec2(0.); bool parkPaving=false;
    if(pXZ.x>532. && pXZ.x<625. && pXZ.y>117. && pXZ.y<241.){
      parkPaving=parkPaverStrip(pXZ,vec2(620.24742,238.14861),vec2(622.86,210.92),alleyUV);
      if(!parkPaving) parkPaving=parkPaverStrip(pXZ,vec2(535.82,147.12),vec2(564.1,118.5),alleyUV);
      if(!parkPaving) parkPaving=parkPaverStrip(pXZ,vec2(567.58,121.81),vec2(610.1,161.41),alleyUV);
      if(parkPaving) road=alleyUV;
    }
    bool inPark=pXZ.x>491. && pXZ.x<663. && pXZ.y> -72. && pXZ.y<245.;
    vec2 pixel=max(fwidth(road),vec2(.0001));
    // Filter the chip layer independently of the moving street atlas.
    vec4 chip=texture2D(microSurface,pXZ/1.82);
    vec2 slope=(chip.gb-.502)*nearFactor;
    float flakes=chip.r-.493;
    if(kupala && road.y>24. && road.y<63. && abs(road.x)<32. && rad<.375 && nearFactor>.001){
      vec2 q=uv+.5,dx=vec2(.20/256.,0.),dy=dx.yx;
      float grass=kupalaLawn(col);
      float nextGrass=max(max(kupalaLawn(texture2D(nearby,q+dx).rgb),kupalaLawn(texture2D(nearby,q-dx).rgb)),
                          max(kupalaLawn(texture2D(nearby,q+dy).rgb),kupalaLawn(texture2D(nearby,q-dy).rgb)));
      float joint=(1.-grass)*nextGrass*nearFactor*(1.-smoothstep(.06,.24,max(pixel.x,pixel.y)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.83,.78),joint);
    }
    float grit=(grain(floor(m*85.))-.5)*(1.-smoothstep(.01,.058,max(pixel.x,pixel.y)));
    float speck=patches(m*2.)-.5,wear=patches(m*.26)-.5;
    diffuseColor.rgb*=1.+.095*wear+.05*speck+nearFactor*.15*grit;
    // Bright road paint is slightly warm like paving, but does not have
    // mortar joints. Preserve the mapped stripe geometry and scuff its film.
    bool roadPaint=col.r>.675 && col.b>.57 && col.r<col.b*1.31;
    ${pavingShader}if(col.g>col.r*1.15 && col.g>col.b*1.32){
      slope*=.28;
      vec3 grassTone=mix(vec3(.68,.79,.74),vec3(1.18,1.04,.86),patches(m*.56+wear*.48));
      diffuseColor.rgb*=mwGrass(pXZ)*mix(vec3(1.),grassTone*(1.+.68*(chip.a-.443)),nearFactor);
      if(inPark){
        float tuft=patches(m*vec2(7.,10.))-.5;
        float tones=patches(m*.72+.23*patches(m*2.8));
        vec3 turf=mix(vec3(.70,.74,.60),vec3(1.06,1.01,.85),tones);
        diffuseColor.rgb*=mix(vec3(1.),turf*(1.+.22*tuft+.13*wear),nearFactor);
      }
      float blades=grain(floor(m*vec2(72.,31.)))-.5;
      diffuseColor.rgb*=vec3(.84,.94,1.08)*(1.+.36*wear+.17*speck+nearFactor*.51*blades);
    }else if(!roadPaint && col.r>.29&&col.r>col.b*1.14){
      vec2 size=parkPaving ? vec2(.58,.36) : kupala ? vec2(.48,.24) : avenue ? vec2(.30,.20) : town ? vec2(.215,.125) : vec2(.54,.27);
      vec2 tile=road/size;
      tile.x+=mod(floor(tile.y),2.)*.5;
      vec2 gap=abs(fract(tile+.5)-.5)*size;
      vec2 seam=(1.-smoothstep(vec2(.001),.006+.62*pixel,gap))*min(vec2(1.),.012/pixel);
      float detail=1.-smoothstep(.18,.9,max(pixel.x/size.x,pixel.y/size.y));
      float variation=(grain(floor(tile))-.5)*detail;
      float mortar=max(seam.x,seam.y)*(parkPaving?1.22:1.);
      vec3 stone=vec3(1.);
      if(avenue||town){
        float pigment=smoothstep(1.34,1.9,col.r/max(col.b,.001));
        stone=mix(avenue?vec3(.76,.81,.88):vec3(.75,.74,.77),vec3(.94),pigment);
        if(avenue && col.g>col.b*2.25){
          float ribs=abs(fract(road.y/.038)-.5);
          stone*=1.-.34*(1.-smoothstep(.05,.31,ribs))*(1.-smoothstep(.01,.038,pixel.y));
        }
      }
      // Eroded edges expose a warm dusty bed. Narrow light and shadow
      // faces sit on opposite sides of the same joint, in paving space.
      float chipWidth=.011+.009*flakes+.005*speck;
      vec2 lip=(1.-smoothstep(vec2(.003),chipWidth+pixel*.74,gap))*min(vec2(1.),.018/pixel);
      float edgeShade=dot(sign(.5-fract(tile))*lip,vec2(.26,-.23))*detail;
      vec3 tint=mix(vec3(.91,.95,1.02),vec3(1.06,1.,.92),grain(floor(tile)+31.));
      stone*=mix(vec3(1.),tint,detail);
      stone*=max(.14,1.+.30*variation-.63*mortar+.13*speck+edgeShade+.36*flakes);
      stone*=mix(vec3(1.),vec3(.81,.75,.68),max(lip.x,lip.y));
      stone*=mwSlab(pXZ);
      slope*=.56;
      if(inPark||kupala){
        // Bevels and recessed joints fade below pixel resolution.
        vec2 edge=fract(tile);
        vec2 bevel=(1.-smoothstep(vec2(.002),vec2(.014)+pixel,gap))*min(vec2(1.),.014/pixel);
        float facet=dot(sign(.5-edge)*bevel,vec2(.21,-.17));
        float dust=patches(road*8.7)-.5;
        float quartz=grain(floor(m*164.))-.5;
        float fine=1.-smoothstep(.005,.035,max(pixel.x,pixel.y));
        stone*=vec3(.96,.97,.985)*(1.+.13*variation+facet*detail+.12*dust+.27*quartz*fine);
        stone*=mix(vec3(1.),vec3(.86,.81,.75),max(bevel.x,bevel.y)*(.67-.6*dust));
      }
      diffuseColor.rgb*=mix(vec3(1.),stone,nearFactor);
    }else{
      if(col.r<.295) {
        // Cold binder, warmer worn aggregate. Road paint remains independent.
        float binder=1.-smoothstep(.19,.295,col.r);
        vec3 asphalt=roadAggregate(pXZ,wear)*vec3(1.03,1.04,1.055);
        asphalt*=max(.36,1.+.2*wear+nearFactor*(.62*flakes+.21*speck+.14*grit));
        diffuseColor.rgb*=mix(vec3(1.),asphalt,binder);
        slope*=1.15;
      } else slope*=.43;
      // Recover the thin paint edge from the filtered local map. Let the
      // mipmaps take over at grazing angles and at the edge of the patch.
      if((avenue||town)&&col.r>.155){
        float coverage=smoothstep(.17,.28,col.r)*(1.-smoothstep(.045,.20,max(pixel.x,pixel.y)));
        float marking=smoothstep(.235,.475,col.r+.1*grit+.05*wear);
        vec3 line=mix(vec3(.126,.134,.145),vec3(.68,.66,.61),marking);
        diffuseColor.rgb=mix(diffuseColor.rgb,line*(1.+.15*grit+.09*speck),coverage*nearFactor*.87);
      }
      if(roadPaint){
        float abrasion=(1.-smoothstep(-.34,-.19,flakes+.12*speck+.18*wear));
        diffuseColor.rgb*=1.-nearFactor*(.48*abrasion+.08*wear);
      }
    }
    ${crossingFinish}
    if(nightGlow>.0 && rad<.5){
     float beam=texture2D(lampMap,uv+.5).r*(1.-smoothstep(.409,.5,rad));
     totalEmissiveRadiance+=litAlbedo*vec3(1.,.60,.25)*beam*nightGlow;
    }
    ${entranceBandShader}
  `,
      ).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      `)
    bindGround(s)
  }
  const land = new T.Mesh(g, material)
  land.receiveShadow = true
  scene.add(land)
  return ({ x, y, z }, moving, t) => {
    metal({x,y,z})
    if (moving) return
    if (Math.max(Math.abs(anchor.x - x), Math.abs(anchor.y + z)) < 68) return lawn(t,{x,y,z})
    const a = Math.round(x / 16) * 16,
      b = Math.round(z / 16) * 16
    anchor.set(a, -b)
    paint(patch, a, b, 128, true, planted)
    lamps.fillStyle = '#000'
    lamps.fillRect(0, 0, 512, 512)
    lamps.globalCompositeOperation = 'lighter'
    for (const [lx, lz, radius = 8.5, strength = 1] of fixtures) {
      const reach = radius * 2
      let px = (lx - a) * 2 + 256,
        py = (lz - b) * 2 + 256
      if (px < -18 || py < -18 || px > 530 || py > 530) continue
      lamps.globalAlpha = strength
      const pool = lamps.createRadialGradient(px, py, 0, px, py, reach)
      pool.addColorStop(0, '#fff')
      pool.addColorStop(0.37, '#aaa')
      pool.addColorStop(0.8, '#404040')
      pool.addColorStop(1, '#000')
      lamps.fillStyle = pool
      lamps.fillRect(px - reach, py - reach, reach * 2, reach * 2)
    }
    lamps.globalAlpha = 1
    lamps.globalCompositeOperation = 'source-over'
    lightMap.needsUpdate = true
    detail.needsUpdate = true
    lawn(t,{x,y,z})
  }
}
export function landscape(scene) {
  installEdge(scene)
  const night = { value: 0 },
    wash = { night },
    globes = []
  let { image, planted } = drawMap(true),
    patch = terrain(scene, image, planted, night, wash),
    curbs = installCurbs(scene, roads),
    water = river(scene),
    trees = groves(scene, planted, wash)
  const r = rand(475),
    dummy = new T.Object3D(),
    tint = new T.Color(),
    cube = new T.BoxGeometry(),
    lit = new T.MeshLambertMaterial()
  function instances(geometry, material, count, shadow = true) {
    let mesh = new T.InstancedMesh(geometry, material, count)
    mesh.count = 0
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    scene.add(mesh)
    return (x, y, z, w, h, d, a, color) => {
      dummy.position.set(x, y, z)
      dummy.rotation.y = a
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count++, tint.set(color))
    }
  }
  const add = instances(cube, lit, 26000),
    lamp = new T.MeshLambertMaterial({ emissive: 0xffbd73, emissiveIntensity: 0 })
  const light = instances(new T.SphereGeometry(1, 7, 5), lamp, 4500, false)
  const iron = '#343f42',
    wood = '#976641'
  function pole(x, z) {
    let y = ground(x, z)
    add(x, y + 1.81, z, 0.105, 3.85, 0.105, 0, iron)
    add(x, y + 0.39, z, 0.24, 0.86, 0.24, 0, iron)
    add(x, y + 3.7, z, 0.38, 0.1, 0.38, 0, iron)
    globes.push(x, y + 4, z)
    light(x, y + 4, z, 0.23, 0.32, 0.23, 0, '#fff4d6')
    add(x, y + 4.3, z, 0.36, 0.1, 0.36, 0, iron)
  }
  const avenue = installAvenueLamps(scene, city, ground, globes)
  const station = installSquare(scene, globes, light)
  for (const p of city.lamps) if (!avenue.skip.has(p) && !station.has(p)) pole(...p)
  for (const [x, z] of promenade) {
    pole(x, z)
    const y = ground(x, z)
    // Caps and narrow rails around each lantern share the existing street mesh.
    for (const a of [-1, 1])
      for (const b of [-1, 1]) add(x + a * 0.157, y + 4, z + b * 0.157, 0.022, 0.57, 0.022, 0, iron)
    add(x, y + 4.39, z, 0.21, 0.12, 0.21, 0, iron)
    add(x, y + 4.52, z, 0.075, 0.2, 0.075, 0, iron)
    add(x, y + 0.85, z, 0.195, 0.075, 0.195, 0, iron)
  }
  for (let [x, z] of city.benches) {
    // Every source bench has a reserved random draw, including replacements.
    // Otherwise one local bench shifts the orientation of all later instances.
    const angle = r() * Math.PI
    if (x === parkBench[0] && z === parkBench[1]) continue
    const y = roadHeight(x, z)
    const street = Math.hypot(x - 169, z - 747) < 22
    const close = street || Math.hypot(x + 60, z - 385) < 48 || Math.hypot(x + 144, z + 131) < 62
    // The benches beside Lenina face the road. Keep the existing orientations
    // elsewhere, where the map usually only supplies a point.
    const a = street ? Math.PI - 0.91 : angle
    const place = (u, h, v, w, b, d, color) =>
      add(
        x + Math.cos(a) * u + Math.sin(a) * v,
        y + h,
        z - Math.sin(a) * u + Math.cos(a) * v,
        w,
        b,
        d,
        a,
        color,
      )
    if (close) {
      for (let i = -2; i <= 2; i++)
        place(0, 0.475, i * 0.106, 1.78, 0.048, 0.095, i % 2 ? '#8b5538' : '#a76740')
      for (let i = 0; i < 3; i++)
        place(0, 0.65 + 0.126 * i, -0.239 - 0.018 * i, 1.78, 0.099, 0.042, i % 2 ? '#a5623b' : '#8e5635')
      for (const j of [-0.67, 0.67]) {
        place(j, 0.42, 0, 0.06, 0.062, 0.54, iron)
        place(j, 0.068, 0, 0.088, 0.055, 0.48, iron)
        place(j, 0.65, -0.29, 0.048, 0.568, 0.056, iron)
        for (const v of [-0.177, 0.177]) place(j, 0.246, v, 0.06, 0.35, 0.055, iron)
      }
    } else {
      place(0, 0.48, 0, 1.78, 0.1, 0.52, wood)
      place(0, 0.77, -0.22, 1.78, 0.43, 0.068, wood)
      for (const j of [-0.67, 0.67]) place(j, 0.22, 0, 0.1, 0.5, 0.44, iron)
    }
  }
  installUnderpasses(scene, night)
  // Tree-lined alley lamp meshes are authored in kupala-park; do not create duplicate poles.
  for (const [x,z] of parkFixtures) globes.push(x,ground(x,z)+3.64,z)
  const glow = streetGlow(scene, globes)
  scene.add(deckSpill(buildSpan(), wash))
  for (const [k, width, b, path, , , , wayId] of city.roads) {
    if (!b || k !== 0 || path === islandSpan[3]) continue
    const p = railAxis(path, wayId)
    for (let i = 2; i < p.length; i += 2) {
      let X = p[i - 2],
        Z = p[i - 1],
        u = p[i] - X,
        v = p[i + 1] - Z,
        L = Math.hypot(u, v)
      if (!L) continue
      const a = Math.atan2(u, v)
      for (let j of [-1, 1]) {
        let x = X + (((j * width) / 2) * v) / L,
          z = Z - (((j * width) / 2) * u) / L
        const y = ground(x + u / 2, z + v / 2)
        for (let h of [0.18, 1.08]) add(x + u / 2, y + h, z + v / 2, 0.09, 0.09, L + 0.02, a, iron)
        for (let d = 0; d < L; d += 1.7)
          add(x + (d * u) / L, y + 0.52, z + (d * v) / L, 0.09, 1.18, 0.09, a, iron)
      }
    }
  }
  return {
    tick(t, pos, moving) {
      patch(pos, moving, t)
      curbs(pos)
      trees(t, pos)
      water.tick(t, pos)
    },
    dusk(phase) {
      night.value = phase === 2 ? 0.83 : phase === 1 ? 0.39 : 0
      avenue.dusk(phase)
      glow(phase)
      lamp.emissiveIntensity = phase ? 2 : 0
      water.light(phase)
    },
  }
}
