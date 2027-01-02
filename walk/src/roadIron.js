import * as T from 'three'
import { crossingBase, rand } from './geo.js'
import { at, length } from './additions/kupala-crossing-logic.js'

// Reuse the mapped runs flanking the Lenina stops. Their atlas impressions
// are replaced, not covered by a second mesh. Elsewhere keep the cheap LOD.
export function detailedRun(e) {
  return e.avenue && Math.hypot(e.x - 111, e.z - 742) < 52
}

// Both bases run along a kerb (t) then inward (d). The ironwork is a
// reconstruction, not a survey of individual utility locations.
export function roadMetal(sections = null) {
  const positions = [], colors = [], indices = []
  const rng = rand(sections ? 46322 : 1057)
  const c = new T.Color()
  let world
  function point([t,d,h], color, brightness=1) {
    const [x,z] = world(t,d)
    positions.push(x,crossingBase(x,z)+h,z)
    c.set(color).multiplyScalar(brightness).toArray(colors,colors.length)
  }
  function panel(a,b,c,d,tone,far=tone,k=1) {
    const i=positions.length/3
    point(a,tone,k); point(b,tone,k); point(c,far,k); point(d,far,k)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function rect(t,d,u,v,h,tone,far=tone) {
    panel([t,d,h],[u,d,h],[u,v,h],[t,v,h],tone,far)
  }
  // Rounded leading edge, worn crown and shaded opposite flank of a casting.
  function rib(t,d,u,v) {
    const k=.84+.25*rng()
    const p=[[d,.011],[d+.004,.024],[d+.01,.028],[v-.005,.028],[v,.011]]
    const shade=[0x342f27,0x998a72,0x72695d,0x484139,0x252221]
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i]
      panel([t,...a],[u,...a],[u,...b],[t,...b],shade[i-1],shade[i],k)
    }
  }
  function drain(t,d) {
    const l=t-.435, r=t+.435, a=d-.236, b=d+.236
    // Dark bed is below the bright iron arrises, never coplanar with the terrain.
    rect(l-.024,a-.017,r+.024,b+.022,.012,0x282523,0x403c35)
    rect(l,a,r,b,.016,0x635948,0x746e61)
    rect(l+.03,a+.035,r-.03,b-.035,.018,0x131311,0x201e1a)
    for(let j=0;j<7;j++) rib(l+.031,a+.051+j*.058,r-.031,a+.088+j*.058)
    for(const x of [l+.042,t-.142,t+.142,r-.042]){
      rect(x-.014,a+.026,x+.014,b-.026,.030,0x61584d,0x8a806d)
      rect(x-.014,a+.026,x-.009,b-.026,.032,0x968977)
    }
    rib(l,a,r,a+.031)
    rib(l,b-.031,r,b)
    for(const u of [l+.023,r-.023]) for(const v of [a+.019,b-.019]){
      rect(u-.013,v-.012,u+.013,v+.012,.031,0x2c2924)
      rect(u-.008,v-.007,u+.008,v+.007,.034,0x9e988d,0x67584c)
    }
  }
  function lid(t,d) {
    const count=40
    // From the seal to the lifting boss. Opaque stepped faces leave a
    // genuine annular shadow gap and a slightly sunken central disc.
    const profile=[
      [.428,.008,0x59585a],[.398,.014,0x303032],[.384,.022,0x998a75],
      [.351,.022,0x66594b],[.342,.013,0x282521],[.331,.013,0x1c1a18],
      [.324,.024,0x978774],[.302,.024,0x685e51],[.294,.018,0x433b34],
      [.171,.018,0x514a42],[.162,.025,0x958673],[.153,.025,0x695f51],
      [.147,.018,0x393734],[.082,.018,0x534c43],[.073,.024,0x85786b]
    ]
    const radius=Array.from({length:count},()=>rng()*.035)
    function polar(i,r,h) {
      const a=i*(Math.PI*2/count)
      return [t+Math.cos(a)*r,d+Math.sin(a)*r,h]
    }
    for(let i=0;i<count;i++){
      const k=.86+.22*rng()
      for(let j=1;j<profile.length;j++){
        const [r,h,a]=profile[j-1],[s,H,b]=profile[j]
        const l=j===1 ? radius[i] : 0, u=j===1 ? radius[(i+1)%count] : 0
        panel(polar(i,r+l,h),polar(i+1,r+u,h),polar(i+1,s,H),polar(i,s,H),a,b,k)
      }
      const j=positions.length/3
      point(polar(i,.073,.024),0x817464)
      point(polar(i+1,.073,.024),0x817464)
      point([t,d,.024],0x4c473f)
      indices.push(j,j+1,j+2)
      if(i%2===0){
        for(const [a,b,h,H,A,B] of [[0,.2,.018,.026,0x4d443c,0x9b8976],[.2,.6,.026,.026,0x938574,0x655b51],[.6,.82,.026,.018,0x6a5f54,0x342f2b]]){
          panel(polar(i+a,.288,h),polar(i+b,.288,H),polar(i+b,.181,H),polar(i+a,.181,h),A,B,k)
        }
      }
    }
    for(const x of [t-.103,t+.103]) rect(x-.012,d-.032,x+.012,d+.032,.021,0x211e1c)
  }
  function channel(t,u,d,w) {
    const k=.74+.28*rng()
    const bevel=(v,h,V,H,A,B)=>panel([t,v,h],[u,v,h],[u,V,H],[t,V,H],A,B,k)
    bevel(d,.01,d+.045,.018,0x292621,0x70675a)
    bevel(d+.045,.018,w-.019,.012,0x70675a,0x938877)
    bevel(w-.019,.012,w,.007,0x887962,0x332f2d)
  }
  if(sections){
    for(const e of sections.filter(detailedRun)){
      world=(t,d)=>[e.x+e.u*t-e.v*(e.r-d),e.z+e.v*t+e.u*(e.r-d)]
      for(const {start,step,count} of e.runs) for(let i=0;i<count;i++){
        const t=start+step*i
        if(i%27===7) drain(t+step*.5,.258)
        else channel(t+.006,t+step-.006,-.021,.225)
        if(i%41===14) lid(t+step*.5,1.705)
      }
    }
  } else {
    for(const side of [1,-1]){
      world=(t,d)=>side===1?at(d,t):at(length-d,-t)
      const grate=side===1 ? 3.12 : 4.48
      drain(grate,.349)
      for(const [a,b] of [[-7.96,-2.54],[2.54,grate-.47],[grate+.47,7.96]]){
        const n=Math.ceil(b-a), step=(b-a)/n
        for(let i=0;i<n;i++) channel(a+i*step+.006,a+(i+1)*step-.006,.053,.595)
      }
    }
    world=(t,d)=>at(d,t)
    lid(3.62,1.64)
    lid(-7.48,length-1.68)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export function installRoadMetal(scene, sections, tile) {
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.13})
  material.onBeforeCompile=s=>{
    s.uniforms.castSurface={value:tile}
    s.vertexShader='varying vec2 casting;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncasting=position.xz;')
    s.fragmentShader='uniform sampler2D castSurface; varying vec2 casting;\n'+s.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec4 fleck=texture2D(castSurface,casting/1.96);
        diffuseColor.rgb*=1.+.69*(fleck.r-.49)+.15*(fleck.g-.50);
      `)
  }
  const meshes=[null,sections].map(group=>{
    const mesh=new T.Mesh(roadMetal(group),material)
    mesh.name=group?'Lenina drains and access covers':'Kupala crossing gutters'
    mesh.receiveShadow=true
    scene.add(mesh)
    return mesh
  })
  return ({x,y,z})=>{
    for (const m of meshes) {
      const {center,radius}=m.geometry.boundingSphere
      m.visible=Math.abs(y-center.y)<46 && (x-center.x)**2+(z-center.z)**2<(radius+66)**2
    }
  }
}
