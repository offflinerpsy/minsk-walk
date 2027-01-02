import * as T from 'three'
import { ground, rand } from './geo.js'
// The 48 brass nozzles are part of the baked geometry in avenue.js.
// One GPU point cloud follows ballistic arcs around the lip of the basin.
export function installFountain(scene, clock) {
  const geometry = new T.BufferGeometry()
  const attributes = [],
    random = rand(2605)
  for (let nozzle = 0; nozzle < 48; nozzle++) {
    const a = (nozzle * Math.PI) / 24
    for (const direction of [-1, 1])
      for (let i = 0; i < 84; i++) {
        attributes.push(a, (i + random()) / 84, direction * (0.92 + random() * 0.16))
      }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(attributes, 3))
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 17)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { seconds: clock, dark: { value: 0 }, viewport: { value: 800 } },
    vertexShader: `
   uniform float seconds, viewport;
   varying float shine, alpha;
   void main(){
     float t=fract(position.y+seconds/.68);
     float noise=abs(position.z)-1.;
     float angle=position.x+sign(position.z)*.13*t;
     float radius=15.42-1.22*t*(1.-t)+noise*t;
     float height=.88-.12*t+2.268*t*(1.-t)*(1.+noise*2.);
     vec3 p=vec3(sin(angle)*radius,height,cos(angle)*radius);
     vec4 mv=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mv;
     float size=viewport*projectionMatrix[1][1]*.022/max(1.,-mv.z);
     gl_PointSize=clamp(size,1.,13.);
     alpha=min(1.,size)*(.38+.19*t);
     shine=.72+.26*cos(position.y*110.+position.x+seconds*8.);
   }`,
    fragmentShader: `
   uniform float dark;
   varying float shine, alpha;
   void main(){
     vec2 d=gl_PointCoord*2.-1.;
     vec3 tint=mix(vec3(.77,.91,.98),vec3(.1,.78,1.),dark);
     gl_FragColor=vec4(tint*shine,alpha*(1.-smoothstep(.1,1.,dot(d,d))));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
  })
  const spray = new T.Points(geometry, material)
  spray.position.set(-587.83, ground(-587.83, 1264.32), 1264.32)
  scene.add(spray)
  return (camera, height, mode) => {
    spray.visible = spray.position.distanceToSquared(camera.position) < 180 ** 2
    material.uniforms.dark.value = mode === 2 ? 1 : mode === 1 ? 0.38 : 0
    material.uniforms.viewport.value = height
  }
}
