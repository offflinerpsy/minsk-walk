import * as T from 'three'
import {ground} from './geo.js'

// The glass uses the world's existing equirectangular sky. The darker return
// and shadow ribs below it are approximate. No transparent sorting, cube map
// pass or second copy of the sky is required.
function glazing(){
  const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x667888,shininess:84})
  const panorama={value:null},rotation={value:0}
  material.onBeforeRender=(_,scene)=>{
    panorama.value=scene.background?.isTexture?scene.background:null
    rotation.value=scene.backgroundRotation?.y??0
  }
  material.onBeforeCompile=s=>{
    s.uniforms.hallSky17=panorama
    s.uniforms.hallRotation17=rotation
    const io='varying vec3 hallPoint17, hallNormal17; varying vec2 hallUV17;\n'
    s.vertexShader=io+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hallPoint17=position;
      hallNormal17=normal;
      hallUV17=uv;
    `)
    s.fragmentShader=io+'uniform sampler2D hallSky17; uniform float hallRotation17;\n'+
      s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 eye17=normalize(hallPoint17-cameraPosition);
      vec3 face17=normalize(hallNormal17);
      vec3 ray17=reflect(eye17,face17);
      float cos17=cos(hallRotation17),sin17=sin(hallRotation17);
      vec2 horizon17=ray17.xz;
      ray17.xz=mat2(cos17,sin17,-sin17,cos17)*ray17.xz;
      vec3 blue17=texture2D(hallSky17,equirectUv(ray17)).rgb;
      float crown17=.38+.14*sin(17.*horizon17.x+6.*horizon17.y)+.06*sin(41.*horizon17.y);
      vec3 env17=mix(vec3(.031,.076,.068),blue17,smoothstep(crown17-.06,crown17+.03,ray17.y));
      vec2 uv17=hallUV17;
      float angle17=clamp(dot(-eye17,face17),.0,1.);
      float edge17=min(min(uv17.x,1.-uv17.x),min(uv17.y,1.-uv17.y));
      vec3 glass17=diffuseColor.rgb*(.46+.54*smoothstep(.0,.102,edge17));
      vec3 stripe17=vec3(.073,.097,.11)*(1.-smoothstep(.006,.033,abs(uv17.y-.12)));
      diffuseColor.rgb=glass17+stripe17+env17*vec3(.34,.47,.57)*(.36+.92*pow(1.-angle17,2.));
    `)
  }
  return material
}

const V=(x,y,z)=>new T.Vector3(x,y,z)
const lerp=(a,b,t)=>a.clone().lerp(b,t)

// Two indexed batches with sharp edges on the castings and folded sheet.
function batch(){
  const position=[],uv=[],color=[],index=[],tint=new T.Color()
  function quad(a,b,c,d,paint){
    const n=position.length/3
    tint.set(paint)
    for(const v of d?[a,b,c,d]:[a,b,c]){
      position.push(v.x,v.y,v.z)
      color.push(tint.r,tint.g,tint.b)
    }
    uv.push(0,0,0,1,1,1)
    index.push(n,n+1,n+2)
    if(d){uv.push(1,0);index.push(n,n+2,n+3)}
  }
  function mesh(name,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('color',new T.Float32BufferAttribute(color,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    const m=new T.Mesh(g,material)
    m.name=name
    m.castShadow=m.receiveShadow=true
    return m
  }
  return {quad,mesh}
}

export function createHallSkylight(footprint){
  const corners=footprint[5][0].slice(0,4).map(([x,z])=>V(x,0,z))
  const center=corners.reduce((v,p)=>v.add(p),V(0,0,0)).multiplyScalar(.25)
  const datum=ground(center.x,center.z)
  const apex=V(center.x,datum+3,center.z)
  const group=new T.Group(),body=batch(),glass=batch()
  group.name='hall-skylight-33506454'
  // Follow the four surveyed edges. Splay the corners inside the outline,
  // leaving room for the bent stanchions outside the weather flashing.
  const ring=[]
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4]
    ring.push(lerp(a,b,.132),lerp(a,b,.868))
  }
  const at=(p,r,h)=>lerp(center,p,r).setY(datum+h)
  const foot=(p,r,h)=>{
    const v=lerp(center,p,r)
    return v.setY(ground(v.x,v.z)+h)
  }
  function pipe(a,b,r,paint){
    const axis=b.clone().sub(a).normalize()
    const u=V(0,1,0)
    if(Math.abs(axis.y)>.94)u.set(1,0,0)
    u.cross(axis).normalize().multiplyScalar(r)
    const v=axis.clone().cross(u)
    const offset=j=>u.clone().multiplyScalar(Math.cos(j*Math.PI/4)).addScaledVector(v,Math.sin(j*Math.PI/4))
    for(let j=0;j<8;j++){
      const p=offset(j),q=offset(j+1)
      body.quad(a.clone().add(p),a.clone().add(q),b.clone().add(q),b.clone().add(p),paint)
    }
  }
  const steel=0xa6afb1,light=0xcad1cf,seal=0x1b2931
  const tones=[0x21445a,0x406274,0x305369,0x244254,0x466777,0x315363,0x1e3a49]
  for(let i=0;i<8;i++){
    const a=ring[i],b=ring[(i+1)%8],wide=i%2===0
    const along=(u)=>lerp(a,b,u)
    // Lower skirt follows grade. Coping, channels and glass sit level.
    body.quad(foot(a,.946,-.105),at(a,.946,.265),at(b,.946,.265),foot(b,.946,-.105),0x393934)
    function course(r,h,R,H,color){
      body.quad(at(a,r,h),at(a,R,H),at(b,R,H),at(b,r,h),color)
    }
    course(.946,.265,.952,.29,0x67675e)
    course(.952,.29,.952,.335,0x929994)
    course(.952,.335,.927,.353,light)
    course(.927,.353,.927,.403,seal)
    const left=at(a,.927,.403),right=at(b,.927,.403)
    const length=left.distanceTo(right)
    const face=apex.clone().sub(left).cross(right.clone().sub(left)).normalize()
    const point=(u,t,lift=0)=>lerp(lerp(left,right,u),apex,t).addScaledVector(face,lift)
    function patch(lo,hi,start,end,lift,color,target=body){
      target.quad(point(lo,start,lift),point(lo,end,lift),point(hi,end,lift),point(hi,start,lift),color)
    }
    // A standing seam follows the slope, with a rubber gasket on either side.
    function rib(u,width,end){
      const strip=(w,lift,tint)=>{
        const half=t=>Math.min(w/(2*length*(1-t)),.103)
        const split=end>.84?[0,.53,.82,end]:[0,.52,end]
        for(let j=1;j<split.length;j++){
          const lo=split[j-1],hi=split[j]
          body.quad(point(u-half(lo),lo,lift),point(u-half(hi),hi,lift),
            point(u+half(hi),hi,lift),point(u+half(lo),lo,lift),tint)
        }
      }
      strip(width+.042,.009,seal)
      strip(width,.023,0x73878c)
      strip(width*.52,.031,light)
    }
    // Unequal bays and a lower opaque silver apron, as seen from the garden.
    const divisions=wide?[0,.207,.51,.802,1]:[0,.56,1]
    for(let j=1;j<divisions.length;j++){
      const l=divisions[j-1],r=divisions[j]
      patch(l,r,0,.125,0,j%2?0x82949e:0x96a5ab)
      patch(l,r,.125,.522,0,tones[(i*2+j*3)%tones.length],glass)
      patch(l,r,.522,.89,0,tones[(i+j*2+1)%tones.length],glass)
      if(j>1)rib(l,j===2&&wide?.083:.049,.89)
    }
    patch(0,1,.89,.964,0,0x233b49,glass)
    for(const t of [.125,.522,.89]){
      const w=t===.522?.013:.006
      patch(0,1,t-w,t+w,.011,seal)
      patch(0,1,t+.001,t+w,.019,t===.522?0x566e76:steel)
    }
    // Raised corner caps join neighbouring planes and converge at the crown.
    pipe(left,point(0,.967),.048,0xb4c1c4)
    patch(0,1,.964,.986,0,light)
    body.quad(point(0,.986),apex,point(1,.986),null,light)
    // Ring rails with inward-folded heads, a lower round rail and socket feet.
    const posts=wide?5:1
    const lower=p=>at(p,.969,.69),upper=p=>at(p,.941,.977)
    pipe(lower(a),lower(b),.038,steel)
    pipe(upper(a),upper(b),.047,light)
    for(let j=0;j<posts;j++){
      const p=along(j/posts)
      pipe(foot(p,.969,-.012),lower(p),.031,steel)
      pipe(foot(p,.969,-.025),foot(p,.969,.081),.063,0x626763)
      pipe(lower(p),upper(p),.034,steel)
    }
  }
  group.add(body.mesh('hall-skylight-frame',new T.MeshPhongMaterial({
    vertexColors:true,specular:0x888d92,shininess:47,side:T.DoubleSide
  })),glass.mesh('hall-skylight-glass',glazing()))
  return group
}
