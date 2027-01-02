import { oldTownWash } from './leafLight.js'
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// The x/y scale in the projection matrix also accounts for portrait FOV changes.
export function cameraRayScale(camera) {
  const m = camera.projectionMatrix.elements
  return [2 / m[0], 2 / m[5]]
}
export function shadowWidth(height, flying) {
  return flying ? T.MathUtils.clamp(108 + Math.max(0, height) * 1.18, 115, 254) : 54
}
export function useDepthPass(width, height, maxSamples, smallDevice) {
  return !smallDevice && width > 0 && height > 0 && maxSamples >= 4 && width * height <= 2150000
}

// A single pass over the resolved colour and depth. Reconstruct the local normal
// from the nearer neighbours so a distant wall cannot shade the foreground.
// No additional city traversal, normal pre-pass, HDR textures or network requests.
export function lighting(renderer, camera, offline) {
  const mobile = !offline && (innerWidth < 750 || (navigator.deviceMemory || 8) < 4)
  let target = null,
    enabled = false
  const u = {
    source: { value: null },
    depths: { value: null },
    pixel: { value: new T.Vector2() },
    lens: { value: new T.Vector2() },
    clipZ: { value: new T.Vector2(camera.near, camera.far) },
    phase: { value: 0 },
    star: {value:new T.Vector3()},
  }
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      vertexShader: `varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    uniform sampler2D source,depths;
    uniform vec2 pixel,lens,clipZ;
    uniform float phase;
    uniform vec3 star;
    varying vec2 coord;
    float viewDepth(vec2 at){
      float raw=texture2D(depths,at).x;
      return clipZ.x*clipZ.y/(clipZ.x+(1.-raw)*(clipZ.y-clipZ.x));
    }
    vec3 delta(vec2 uv,vec2 ref,float z) {
      vec2 q=uv*pixel;
      float dz=viewDepth(coord+q)-z;
      return vec3(q*lens*(z+dz)+ref*dz,-dz);
    }
    vec3 basis(vec2 off,vec2 ref,float z){
      vec3 a=delta(off,ref,z),b=delta(-off,ref,z);
      return abs(a.z)<abs(b.z)?a:-b;
    }
    float visibility(float z){
      vec2 ref=(coord-.5)*lens;
      vec3 n=cross(basis(vec2(1,0),ref,z),basis(vec2(0,1),ref,z));
      n*=inversesqrt(max(dot(n,n),1.e-16));
      float r=clamp(.43+.026*z,.43,2.6);
      float span=clamp(r/(pixel.y*lens.y*z),2.,36.);
      float ao=0.;
      // Small, repeating rotations break up spokes, without temporal jitter.
      vec2 ij=mod(floor(gl_FragCoord.xy),4.);
      float angle=mod(ij.x*2.+ij.y*3.,7.)*.13;
      vec2 ray=vec2(cos(angle),sin(angle));
      for(int i=0;i<8;i++){
         vec3 a=delta(round(ray*max(1.4,span*.28)),ref,z);
         vec3 b=delta(round(ray*span*.86),ref,z);
         vec2 d2=vec2(dot(a,a),dot(b,b));
         vec2 horizon=max(vec2(dot(n,a),dot(n,b))*inversesqrt(d2+1.e-7)-.105,0.);
         vec2 w=horizon*max(1.-d2/(r*r*1.8),0.);
         ao+=max(w.x,w.y);
         ray=mat2(.707107,.707107,-.707107,.707107)*ray;
      }
      return 1.-min(.55,ao*.175)*(1.-smoothstep(115.,245.,z));
    }
    void main(){
      vec3 c=texture2D(source,coord).rgb;
      float z=viewDepth(coord);
      if(z<245.)c*=visibility(z);
      // Keep bright clouds intact and retain detail under the station canopy.
      float y=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(y),c,1.06);
      c=max(c,0.)*(.91+.18*smoothstep(.05,.74,y));
      c*=1.-.17*dot(coord-.5,coord-.5);
      c+=vec3(.0016,.0021,.0030)*(1.-min(phase*.35,.65));
      // Integrate light along projected sun rays. A wall or branch
      // attenuates the shaft at its actual position in the depth buffer.
      if(star.z>0. && phase<1.5){
        vec2 ray=star.xy-coord;
        float r=length(ray*lens);
        if(r<.84){
          float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          float sky=0.,through=1.;
          for(int i=0;i<18;i++){
            float f=(float(i)+jitter)/18.;
            vec2 at=coord+ray*(1.-f*f);
            float openSky=smoothstep(620.,970.,viewDepth(at));
            through*=mix(.64,1.,openSky);
            sky+=through*(.38+.62*openSky);
          }
          float veil=sky/18.*(1.-smoothstep(.05,.84,r))*star.z;
          float opacity=(.035+.095*smoothstep(1.,24.,z))*(1.-smoothstep(300.,990.,z)*.55);
          c+=veil*opacity*mix(vec3(1.,.82,.49),vec3(1.,.51,.18),phase);
        }
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  const size = new T.Vector2()
  function resize(allow = true) {
    renderer.getDrawingBufferSize(size)
    const { x, y } = size
    enabled = allow && useDepthPass(x, y, renderer.capabilities.maxSamples, mobile)
    if (!enabled) {
      target?.dispose()
      target = null
      u.source.value = u.depths.value = null
      return
    }
    if (!target) {
      target = new T.WebGLRenderTarget(x, y, {
        samples: 4,
        colorSpace: T.SRGBColorSpace,
        depthTexture: new T.DepthTexture(x, y, T.UnsignedIntType),
      })
      u.source.value = target.texture
      u.depths.value = target.depthTexture
    } else target.setSize(x, y)
    u.lens.value.set(...cameraRayScale(camera))
    u.pixel.value.set(1 / x, 1 / y)
  }
  return {
    resize,
    light: (mode) => (u.phase.value = mode),
    draw(scene, sun) {
      if (!enabled) return renderer.render(scene, camera)
      camera.updateMatrixWorld()
      u.lens.value.set(...cameraRayScale(camera))
      const p=u.star.value.copy(sun).transformDirection(camera.matrixWorldInverse)
      if(p.z<-.01){
        p.set(.5-p.x/p.z/u.lens.value.x,.5-p.y/p.z/u.lens.value.y,1)
        p.z=T.MathUtils.smoothstep(Math.min(p.x,p.y,1-p.x,1-p.y),0,.075)
      }else p.z=0
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
  }
}

// Warm grazing lights, in the local frame of the two towers.
export const architecturalLight = `
  ${oldTownWash}
  if(phase>.5 && surfaceType!=1. && surfaceType<2.5){
    vec2 d=metre.xz+vec2(619.6,-1168.4);
    vec2 mail=metre.xz+vec2(371.3,-1166.8);
    if(dot(d,d)<2250. || dot(mail,mail)<2900.){
      bool chapel=dot(d,d)<2250.;
      float h=metre.y-(chapel?churchBase:postBase);
      float axis=chapel?wall.x:dot(mail,vec2(-.776,.63));
      float r=abs(mod(axis,5.)-2.5);
      float cone=1.-smoothstep(.0,.73+max(h,0.)*.139,r);
      vec3 beam=vec3(.99,.82,.58)*(.17+.68*cone)*(.26+.85*exp(-max(0.,h)*.095));
      totalEmissiveRadiance+=diffuseColor.rgb*beam*(chapel?1.85:.74)*(phase>1.5?1.:.51);
    }
  }
  if(phase>.5 && abs(metre.x+360.68)<154. && abs(metre.z-1672.8)<80.){
    vec2 point=metre.xz-vec2(-360.68,1672.8);
    vec2 site=mat2(.9462,-.32357,.32357,.9462)*point;
    float level=metre.y-gateBase;
    float east=step(0.,site.x);
    vec2 face=abs(site-mix(vec2(-28.82,1.18),vec2(28.79,-.85),east));
    float fade=phase>1.5?.55:.36;
    vec3 alabaster=diffuseColor.rgb*vec3(1.35,.91,.58);
    if(face.x<12.1 && face.y<13.3 && level>-.2){
      bool upper=level>25.6;
      float across=(face.x-.98>face.y)?face.y:face.x;
      float base=upper?26.:(level>13.9?14.08:1.3);
      float rise=max(.0,level-base);
      float pitch=upper?4.2:3.97;
      float edge=abs(mod(across,pitch)-.5*pitch);
      float cone=1.-smoothstep(.20,.52+rise*.177,edge);
      float boost=exp(-.139*rise);
      float uplight=.13+.78*boost+(1.42*boost+.42)*cone;
      float rim=max(1.-smoothstep(.08,.83,abs(level-25.2)),1.-smoothstep(.12,1.3,abs(level-38.2)));
      if(level>38.2)uplight=.46+.51*exp(-.22*(level-38.2));
      vec3 lightColor=level>38. || (level>19.6 && level<25.6)?vec3(1.2,.66,.23):vec3(1.03,1.01,1.);
      if(surfaceType<.5){
        float norm=mix(1.,.26,max(0.,n.y));
        totalEmissiveRadiance+=fade*norm*alabaster*lightColor*(uplight+.55*rim);
      }
      if(face.y>8. && level>36. && face.x<2.5 && east<.5)
        totalEmissiveRadiance+=diffuseColor.rgb*fade*vec3(1.,.86,.57);
    }else if(abs(site.y)<20. && abs(site.x)<139. && surfaceType<.5){
      float beam=1.-smoothstep(.0,.63+.079*max(0.,level),abs(mod(site.x+1.5,6.)-3.));
      totalEmissiveRadiance+=alabaster*fade*(.064+beam*.41+.30*exp(-abs(level-17.8)*.94));
    }
  }`

// All mapped lamps in one draw call. Depth testing keeps the glow behind walls.
export function streetGlow(scene, positions) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { brightness: { value: 0 } },
    vertexShader: `
    varying float falloff;
    void main(){
      vec4 q=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*q;
      falloff=1.-smoothstep(60.,430.,-q.z);
      gl_PointSize=clamp(3600./max(1.,-q.z),6.,130.);
    }`,
    fragmentShader: `
    uniform float brightness;
    varying float falloff;
    void main(){
      float d=length(gl_PointCoord-.5)*2.;
      float k=(exp(-d*4.4)*.25+exp(-d*d*65.)*.68)*(1.-smoothstep(.76,1.,d));
      gl_FragColor=vec4(1.,.6,.24,k*brightness*falloff);
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Points(geometry, material)
  scene.add(mesh)
  return (phase) => {
    mesh.visible = !!phase
    material.uniforms.brightness.value = phase === 2 ? 0.94 : 0.54
  }
}

// A slow browser tab or a single long shader compile should not switch quality.
// Evaluate complete windows of active frames and recover with hysteresis.
export function qualityWindow(initial = 0) {
  let tier = initial
  const samples = []
  return (elapsed) => {
    if (!Number.isFinite(elapsed) || elapsed <= 0 || elapsed > 1000) {
      samples.length = 0
      return null
    }
    samples.push(elapsed)
    if (samples.length < 64) return null
    const typical = samples.sort((a, b) => a - b)[32]
    samples.length = 0
    let next = tier
    if (typical > 45) next = Math.min(2, tier + 1)
    if (typical < 19) next = Math.max(0, tier - 1)
    if (next === tier) return null
    tier = next
    return tier
  }
}

// Keep the light projection fixed between camera moves. Only re-draw
// the casters when visible motion justifies the extra pass.
export function shadowInterval(tier, small, mode, airborne) {
  if (airborne) return Infinity
  const day = [140, 240, 520][tier]
  return Math.max(day, small ? 300 : 0, mode === 2 ? 500 : 0)
}
