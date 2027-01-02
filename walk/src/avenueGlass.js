// A single alpha pass for the recessed street displays. All panes face the road
// and are separated by opaque piers. Their merchandise stays in the stone batch.
import * as T from 'three'

export function shopGlassMesh({ positions, normals }, panorama, phase) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { panorama, phase },
    vertexShader: `
      varying vec3 point, faceNormal;
      void main(){
        point=position;
        faceNormal=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      #include <common>
      varying vec3 point, faceNormal;
      uniform sampler2D panorama;
      uniform float phase;
      void main(){
        vec3 view=normalize(point-cameraPosition);
        vec3 ray=reflect(view,faceNormal);
        float facing=max(dot(ray,faceNormal),.12);
        float grazing=1.-facing;
        // Approximate the other side of the avenue as a single reflected
        // elevation, 40 m away. The projection moves as the walker turns.
        vec3 hit=point+ray*(40./facing);
        float along=dot(hit.xz,vec2(faceNormal.z,-faceNormal.x));
        float height=hit.y-16.;
        float wing=floor(along/23.);
        float roof=18.+1.5*sin(wing*3.7);
        float dark=min(1.,phase);
        vec2 cell=vec2(along/3.83,(height-4.3)/3.46);
        vec2 bay=fract(cell)-.5;
        float col=abs(bay.x);
        float pilaster=smoothstep(.368,.41,col);
        float light=fract(sin(dot(floor(cell),vec2(17.,61.)))*1618.);
        float glass=(1.-smoothstep(.193,.214,col))*(1.-smoothstep(.269,.299,abs(bay.y)));
        float cornice=1.-smoothstep(.045,.083,abs(bay.y+.37));
        float frame=min(1.,smoothstep(.139,.214,col)+smoothstep(.217,.284,abs(bay.y))
          +1.-smoothstep(.005,.018,min(col,abs(bay.y-.104))));
        vec3 room=mix(vec3(.054,.096,.112),vec3(.178,.24,.27),light);
        room=mix(room,vec3(.54,.48,.4),.68*frame);
        vec3 opposite=mix(vec3(.57,.46,.34),vec3(.74,.65,.56),.5+.41*sin(wing));
        opposite*=.84+.23*pilaster+.31*cornice-.3*smoothstep(.31,.39,bay.x);
        opposite=mix(opposite,room,glass);
        float shop=step(.0,height)*step(height,4.3);
        opposite=mix(opposite,mix(room*.52,vec3(.39,.33,.29),smoothstep(.285,.31,col)),shop);
        opposite=mix(vec3(.13,.14,.145),opposite,smoothstep(-.32,.22,height));
        float lit=step(.7,light)*glass*(1.-frame);
        opposite=mix(opposite,opposite*.085+lit*vec3(.45,.25,.105),dark);
        float a=phase>0.?2.5:1.3;
        ray.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*ray.xz;
        vec3 sky=texture2D(panorama,equirectUv(normalize(vec3(ray.x,max(ray.y,.01),ray.z)))).rgb;
        float fade=1.-smoothstep(45.,105.,length(point-cameraPosition));
        vec3 reflection=mix(opposite,sky,smoothstep(roof-.48,roof+.48,height));
        gl_FragColor=vec4(reflection*vec3(.75,.89,1.),(.15+.65*grazing*grazing)*(1.-.38*dark)*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const panes = new T.Mesh(geometry, material)
  panes.name = 'avenue-shop-glass'
  return panes
}
