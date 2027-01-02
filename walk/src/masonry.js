// One linear, seamless field shared by the mapped blocks and the modelled
// landmarks. RG: slopes, B: sand and pores, A: slower changes in the binder.
// All frequencies divide N. The texture can use the GPU mip chain even on
// buildings with no UVs (including all the baked architectural models).
import * as T from 'three'
import { rand } from './geo.js'

let shared
export function mineralField() {
  if (shared) return shared
  const N = 512, mask = N - 1, r = rand(485371)
  const data = new Uint8ClampedArray(N * N * 4)
  const sand = new Float32Array(N*N), binder = new Float32Array(N*N)
  for (let i = 0; i < sand.length; i++) sand[i] = (r() + r() - 1) * .7 - (r() < .041 ? .55 : 0)
  for (let cells = 4; cells <= 256; cells *= 2) {
    const lattice = Float32Array.from({ length: cells*cells }, () => r() - .5)
    const layer = cells >= 64 ? sand : binder
    const weight = cells >= 64 ? .42 : .62
    for (let y = 0; y < N; y++) {
      const v = y*cells/N, row = Math.floor(v), fy = v-row
      const a = row*cells, b = ((row+1)%cells)*cells, t = fy*fy*(3-2*fy)
      for (let x = 0; x < N; x++) {
        const u = x*cells/N, i = Math.floor(u), j = (i+1)%cells, fx = u-i
        const s = fx*fx*(3-2*fx)
        const l = lattice[a+i]*(1-s) + lattice[a+j]*s
        const h = lattice[b+i]*(1-s) + lattice[b+j]*s
        layer[y*N+x] += (l*(1-t) + h*t) * weight
      }
    }
  }
  for (let y=0; y<N; y++) for (let x=0; x<N; x++) {
    const i = y*N+x
    data[i*4] = 127.5 + 126*(sand[y*N+((x-1)&mask)]-sand[y*N+((x+1)&mask)])
    data[i*4+1] = 127.5 + 126*(sand[((y-1)&mask)*N+x]-sand[((y+1)&mask)*N+x])
    data[i*4+2] = 131 + 158*sand[i]
    data[i*4+3] = 128 + 136*binder[i]
  }
  const field = new T.DataTexture(new Uint8Array(data.buffer), N, N)
  field.name = 'Lime, grit and weathering'
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.magFilter = T.LinearFilter
  field.minFilter = T.LinearMipmapLinearFilter
  field.generateMipmaps = true
  field.needsUpdate = true
  shared = field
  return shared
}

// p is the physical wall plane, not an atlas cell. Work in world space so
// nearby ledges, panels and reveals share streaks. Only the lighting normal
// changes. All feature placement and shadow projection use the design normal.
export const masonryGLSL = `
uniform sampler2D mineral;
float stoneHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
vec3 wornFinish(vec2 p, vec3 axis, inout vec3 viewNormal, float strength,
                float spill, bool oak, bool granite){
  vec2 uv=oak?p*vec2(1.26,.093):p*.58;
  vec4 sand=texture2D(mineral,uv)-.5;
  vec4 mottling=texture2D(mineral,mat2(.121,.057,-.057,.121)*p)-.5;
  vec4 run=texture2D(mineral,p*vec2(.38,.037))-.5;
  float dark=smoothstep(.045,.34,run.a+.48*run.b-.34*mottling.a);
  float sandLight=sand.b*(granite?.93:.46)+sand.a*.32+mottling.b*.22;
  float tone=1.+sandLight+.36*mottling.a;
  if(oak){
    float line=sin(p.x*392.+sand.a*17.+run.a*5.)*(1.-smoothstep(.002,.008,fwidth(p.x)));
    tone=1.+sand.b*.28+sand.a*.51+run.b*.62+run.a*.32+.094*line;
  }
  vec3 tint=vec3(tone)-dark*spill*vec3(.24,.28,.31);
  tint+=vec3(.054,.011,-.059)*(mottling.a-sand.a);
  vec3 right=abs(axis.y)>.75?vec3(1.,0.,0.):normalize(vec3(axis.z,0.,-axis.x));
  vec3 up=abs(axis.y)>.75?vec3(0.,0.,1.):cross(axis,right);
  vec2 slope=(sand.rg*.44+mottling.rg*.13)*strength;
  viewNormal=normalize(viewNormal+mat3(viewMatrix)*(right*slope.x+up*slope.y));
  return mix(vec3(1.),clamp(tint,.39,1.61),strength);
}
// Offset bond, mortar bed, recessed upper lip and a lower bevel. Fade at
// subpixel spans rather than drawing dark interference bands down the street.
vec3 coursing(vec2 p, float strength){
  vec2 pitch=vec2(.924,.354);
  vec2 grid=p/pitch;
  vec2 aa=clamp(fwidth(grid)*.48,.002,.48);
  grid.x+=.5*mod(floor(grid.y),2.);
  vec2 local=fract(grid);
  vec2 joint=vec2(.009,.023);
  vec2 edge=min(local,1.-local);
  vec2 seam=1.-smoothstep(joint-aa,joint+aa,edge);
  float fired=stoneHash(floor(grid))-.5;
  vec3 tint=vec3(1.)+fired*vec3(.22,.23,.25);
  vec2 bevel=smoothstep(joint*1.9-aa,joint*1.9+aa,edge)-smoothstep(joint*3.5-aa,joint*3.5+aa,edge);
  tint+=dot(bevel*sign(local-.5),vec2(.10,-.21));
  tint=mix(tint,vec3(.51,.48,.46),max(seam.x,seam.y));
  return mix(vec3(1.),tint,strength*(1.-smoothstep(.12,.42,max(aa.x,aa.y))));
}
// Sheers and the back wall sit on two planes behind the sash. This is
// composited into the opaque glazing so solid mullions always occlude it.
vec3 innerLight(vec2 uv, vec3 incident, vec3 axis, float seed, float night, float lit){
  vec2 slope=vec2(dot(incident.xz,vec2(axis.z,-axis.x)),incident.y)/max(.34,abs(dot(axis,incident)));
  vec2 voile=uv+slope*vec2(.093,.052);
  vec2 back=uv+slope*vec2(.45,.26);
  float pinch=sin(clamp(voile.y,0.,1.)*3.14159);
  float part=.15+.17*seed-.087*pinch;
  float folds=voile.x*83.+seed*13.+pinch*sign(.5-voile.x)*1.75;
  float wave=.61+(.29*sin(folds)+.10*sin(2.*folds+.48))*(1.-smoothstep(1.3,3.15,fwidth(folds)));
  float cloth=(1.-smoothstep(part-.015,part+.015,min(voile.x,1.-voile.x)))*wave;
  vec2 trim=min(uv,1.-uv);
  float reveal=smoothstep(-.016,.086,min(trim.x,trim.y));
  float glow=max(0.,1.-length((back-vec2(.28+.44*seed,.78))*vec2(1.72,2.05)));
  vec3 linen=mix(vec3(.22,.193,.157),vec3(.15,.182,.205),seed);
  vec3 lamp=mix(vec3(1.,.49,.18),vec3(1.,.79,.53),seed);
  return (.26+.74*reveal)*(linen*cloth*(.85-.62*night)
      +lamp*(.022+.071*glow+night*lit*(.14+.44*glow+.37*cloth)));
}
`

// Preserve custom lighting and surfaces in station halls and church interiors.
export const landmarkFinish = `
  float craft=floor(detailUV.z*255.+.5);
  // Local solution for the southeast exhibition façade. Keep the colour
  // calibration out of the city blocks and the other landmark materials.
  vec2 kupalaOffset=metre.xz-vec2(548.15,101.53);
  vec2 kupalaLocal=mat2(.70854,.70567,-.70567,.70854)*kupalaOffset;
  bool atMuseum=abs(kupalaLocal.x)<20.5 && kupalaLocal.y> -17. && kupalaLocal.y<.95;
  bool atFront=atMuseum && kupalaLocal.y> -1.1;
  bool streetPane=atFront && metre.y-museumBase<5.35 && phase<.5;
  if(nearFactor>0. && (surfaceType<.5 || surfaceType==2. ||
      (metre.z>500. && (liteSeed==246. || liteSeed==254.))) && craft!=9.){
    bool wood=craft==2.;
    bool slab=craft==3.;
    float h=metre.y-museumBase;
    bool facade=craft>=5. && craft<=7.;
    float spill=abs(n.y)<.65?.46:0.;
    float strength=nearFactor*(craft==0.?.52:.78);
    // The Town Hall's lime render has much finer grain than exposed stone.
    bool lime=distance(metre.xz,vec2(-58.54,382.75))<23. && !wood && !slab &&
      surfaceType<.5 && min(diffuseColor.g,diffuseColor.b)>.53;
    if(lime){
      strength*=.23;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.948,.895),.37);
    }
    if(atMuseum && !slab && !wood){
      strength*=facade?.63:.46;
      vec3 plasterTint=vec3(1.065,1.286,1.50);
      float greenWall=smoothstep(.13,.26,diffuseColor.g);
      diffuseColor.rgb*=mix(vec3(1.),plasterTint,greenWall);
    }
    if(atFront && wood && abs(kupalaLocal.x)<1.08 && h<3.90)
      diffuseColor.rgb*=vec3(1.83,1.72,1.55);
    if(facade){
      // Shade under real cornices and sills. Concentrate runoff at drip ends.
      float eave=max(0.,10.29-h);
      float apron=1.-smoothstep(.12,1.48,h);
      float drip=craft==7.?1.-smoothstep(.08,1.37,6.145-h):0.;
      float ends=smoothstep(.31,.49,abs(detailUV.x-.5));
      spill+=.90*apron+.62*exp(-eave*.92)+drip*(.37+1.1*ends);
      float shadow=.34*exp(-eave*4.)+.28*apron+.29*drip*exp(-max(0.,6.145-h)*4.);
      if(craft==6.)shadow+=.14*smoothstep(.41,.505,abs(detailUV.x-.5));
      diffuseColor.rgb*=1.-nearFactor*shadow;
    }
    diffuseColor.rgb*=wornFinish(p,n,normal,strength,spill,wood,slab);
    if(!wood){
      // The church has its own custom mortar and inlays in independenceLight.
      bool chapel=surfaceType==2. && distance(metre.xz,vec2(-619.6,1168.4))<34.;
      vec3 rock=chapel?vec3(1.):surfaceType==2.?mwBrick(p):(slab || craft==4. || liteSeed>245.5)?mwStone(p):mwPlaster(p);
      float worn=atMuseum && !slab && craft!=4.?(facade?.54:.30):1.;
      diffuseColor.rgb*=mix(vec3(1.),rock,nearFactor*worn*(lime?.22:1.));
    }
    if(craft==4. && abs(n.y)<.65){
      diffuseColor.rgb*=coursing(vec2(p.x,h),nearFactor);
      diffuseColor.rgb*=1.-.30*nearFactor*(1.-smoothstep(.05,.72,h));
    }
    if(slab || wood){
      vec3 eye=normalize(cameraPosition-metre);
      float edge=1.-abs(dot(eye,n));
      float gloss=slab?.074:.113;
      totalEmissiveRadiance+=vec3(.85,.89,1.)*gloss*edge*edge*nearFactor*(phase>1.?.15:1.);
    }
  }
`

// Keep finishType intact (including dedicated station and avenue surface codes).
export function finishDetail(o, paint, finish, oldPane) {
  const name = o.name
  if (o.isInstancedMesh || name.startsWith('museum-photo-')) return 9
  if (finish === 1 || oldPane) {
    if (o.geometry.type === 'BoxGeometry' &&
        o.scale.x > .55 && o.scale.y > .9 && o.scale.z < .25) return 1
    return 0
  }
  if (finish !== 0) return 0
  if (/^(oak-|door-field-|door-recess|wooden-jamb|mullion|upper-light|window-(bottom|side)|bench-(seat|back)-slat)/.test(name) ||
      paint === 0x63361e || paint === 0x603627) return 2
  if (/^(granite-|stair-|park-paving|cheek|museum-stone-)/.test(name)) return 3
  if (/^(base-course|end-plinth|end-opening-(head|sill))/.test(name)) return 4
  if (name === 'pilaster') return 6
  if (name === 'between-windows' && o.position.y > 4 && o.position.y < 6) return 7
  if (/^(wall-bay|between-windows|lintel-wall|rear-volume)$/.test(name)) return 5
  return 0
}

export function detailAttribute(count, details) {
  const detail = new Uint8Array(4 * count)
  for (const [start, geo, craft, seed] of details) {
    const uv = geo.attributes.uv
    const n = geo.index?.count ?? geo.attributes.position.count
    for (let i = 0; i < n; i++) {
      const j = geo.index ? geo.index.getX(i) : i
      const k = 4 * (start+i)
      if (uv && (craft === 1 || craft === 6 || craft === 7)) {
        detail[k] = Math.round(uv.getX(j)*255)
        detail[k+1] = Math.round(uv.getY(j)*255)
      }
      detail[k+2] = craft
      detail[k+3] = seed
    }
  }
  return new T.BufferAttribute(detail, 4, true)
}
