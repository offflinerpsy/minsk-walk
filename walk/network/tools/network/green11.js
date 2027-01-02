import * as T from 'three'
import {ground} from '../../../src/geo.js'
import vegetation from '../../data/green11.json' with {type:'json'}

import {crowns} from '../../../src/treeTextures.js'

// Unit height, with one instanced draw per tile and plant type. Negative UVs
// reserve opaque wood in the same draw as the alpha-tested branch sprays.
function shape(level,bush){
  const pos=[],norm=[],rgb=[],uv=[],colour=new T.Color()
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  let seed=3917+level+(bush?97:0)
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function limb(p,end,r,sides){
    const dir=end.clone().sub(p)
    const tube=new T.CylinderGeometry(r*.47,r,dir.length(),sides,1,true)
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),dir.normalize()))
    const mid=p.clone().lerp(end,.5)
    tube.translate(mid.x,mid.y,mid.z)
    const {position,normal}=tube.attributes
    for(const i of tube.index.array){
      pos.push(position.getX(i),position.getY(i),position.getZ(i))
      norm.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      colour.set(0x826657).multiplyScalar(.68+.23*normal.getX(i))
      rgb.push(colour.r,colour.g,colour.b)
      uv.push(-1,-1)
    }
    tube.dispose()
  }
  function spray(center,yaw,tilt,w,h){
    const up=vec(Math.sin(yaw)*Math.sin(tilt),Math.cos(tilt),Math.cos(yaw)*Math.sin(tilt))
    const across=vec(Math.cos(yaw),0,-Math.sin(yaw)).applyAxisAngle(up,(rand()-.5)*1.8)
    const slot=level===0?Math.floor(rand()*4):0
    const span=level===0?.5:1
    const light=.83+rand()*.29
    for(const index of [0,1,3,0,3,2]){
      const u=index&1,v=index>>1
      const p=center.clone().addScaledVector(across,(u-.5)*w).addScaledVector(up,(v-.5)*h)
      const n=vec(p.x,p.y-(bush?.32:.51),p.z).normalize().addScaledVector(up,.26).normalize()
      pos.push(p.x,p.y,p.z)
      norm.push(n.x,n.y,n.z)
      const ao=light*T.MathUtils.clamp(.26+p.y*.88+Math.hypot(p.x,p.z)*.94,.42,1.3)
      rgb.push(ao*.94,ao,ao*.91)
      uv.push(((slot&1)+.01+.98*u)*span,((slot>>1)+.01+.98*v)*span)
    }
  }
  const root=vec(0,-.052,0),leader=vec(.013,.82,.012)
  if(!bush)limb(root,leader,.022,level===0?7:level===1?4:3)
  if(level===0){
    // Concentric sprays attach to a branch rather than to independently
    // displaced polygon faces. A mix of inclined and upright twigs keeps
    // individual leaf silhouettes visible both from above and at eye level.
    const count=bush?9:14
    for(let i=0;i<count;i++){
      const f=(i+.5)/count,a=2.39996*i+rand()*.32
      const radius=(.19+.063*rand())*Math.sqrt(1-((f-.36)/.71)**2)
      const center=vec(Math.sin(a)*radius,(bush?.19:.39)+f*(bush?.61:.47),Math.cos(a)*radius)
      const base=root.clone().lerp(leader,.34+.53*f)
      if(bush)base.set(0,.17+f*.48,0)
      else limb(base,center,.008-.003*f,3)
      for(let j=0;j<5;j++){
        const end=base.clone().lerp(center,.31+.18*j)
        end.y+=.055*rand()
        const angle=a+1.93*j+.31*rand()
        const scale=(bush?1.38:1)*(.91+rand()*.17)
        spray(end,angle,.32+rand()*1.35,.31*scale,.312*scale)
      }
    }
  }else{
    // A baked composite canopy still contains the original twig cutouts.
    // Crossed, tilted clusters include a top view for helicopter cameras.
    const cy=bush?.46:.64
    for(let k=0;k<3;k++)
      spray(vec(0,cy,0),k*1.72,k===2?1.51:.21+.36*k,.76,bush?1.14:.83)
    if(level===1)for(let k=0;k<6;k++){
      const angle=k*2.4
      const offset=.175-.024*(k%3)
      const center=vec(Math.sin(angle)*offset,cy+(k/5-.5)*.30,Math.cos(angle)*offset)
      spray(center,angle,.35+rand()*1.22,.43,bush?.7:.48)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array] of [['position',pos],['normal',norm],['color',rgb],['uv',uv]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,name==='uv'?2:3))
  return g
}

function foliage(time,map,depth=false){
  const options={map,side:T.DoubleSide,alphaTest:.34}
  const material=depth?new T.MeshDepthMaterial({...options,depthPacking:T.RGBADepthPacking}):
    new T.MeshLambertMaterial({...options,vertexColors:true})
  material.customProgramCacheKey=()=>depth?'green11-shadow':'green11-leaves'
  material.onBeforeCompile=s=>{
    s.uniforms.greenSeconds=time
    s.vertexShader='uniform float greenSeconds;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 anchor=instanceMatrix[3].xz;
      float phase=dot(anchor,vec2(.153,.212));
      float gust=sin(greenSeconds*1.44+phase)+.37*sin(greenSeconds*2.71+phase*1.9);
      transformed.xz+=vec2(.008,.004)*gust*smoothstep(.24,1.,position.y);
      transformed.x+=.024*sin(phase)*position.y*position.y;
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      if(vMapUv.x>=0.){
        #include <map_fragment>
      }
    `)
    if(depth)return
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      if(vMapUv.x>=0.)normal*=faceDirection;
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        if(vMapUv.x>=0.){
          float glow=max(0.,dot(-directionalLights[0].direction,normalize(vViewPosition)));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*
            vec3(1.07,.96,.53)*(.047+.117*glow*glow);
        }
      #endif
    `)
  }
  return material
}

const palette=[0xffefbf,0xeaffdc,0xb4dfc3,0xe7edca,0xcde7a8,0xddffef,0xfffccc]
const side=vegetation.cell
export function createGreenery(scene,shell,map,graphData) {
  // Shell, painted roads and the outdoor graph have already been masked by green11.py.
  if(shell?.meta?.sha256 && shell.meta.sha256!==vegetation.sha256)
    throw Error('Несовместимый срез OSM для озеленения')
  const active=new Map(),time={value:0}
  // Node geometry checks do not render and have no canvas.
  const maps=typeof document==='undefined'?[new T.Texture(),new T.Texture()]:crowns()
  const materials=maps.map(map=>foliage(time,map))
  const shadows=maps.map(map=>foliage(time,map,true))
  const shapes=[shape(0,false),shape(1,false),shape(2,false),shape(0,true),shape(1,true)]
  const dummy=new T.Object3D(),color=new T.Color()
  let prev='',total=0
  function add(id,i,j,level) {
    const bytes=atob(vegetation.tiles[id])
    const meshes=[]
    for(let shrub=0;shrub<=(level===2?0:1);shrub++){
      let count=0
      for(let k=2;k<bytes.length;k+=3)if(bytes.charCodeAt(k)>>3===shrub)count++
      if(!count)continue
      const mesh=new T.InstancedMesh(shapes[level+3*shrub],materials[Math.min(1,level)],count)
      if(level<2)mesh.customDepthMaterial=shadows[level]
      mesh.name='Minsk green '+id+(shrub?' shrubs':' trees')
      mesh.castShadow=mesh.receiveShadow=level<2
      let n=0
      for(let k=0;k<bytes.length;k+=3){
        const code=bytes.charCodeAt(k+2)
        if(code>>3!==shrub)continue
        const x=i*side+bytes.charCodeAt(k)*.5,z=j*side+bytes.charCodeAt(k+1)*.5
        let seed=(Math.imul(2*x,73856093)^Math.imul(2*z,19349663))>>>0
        const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
        const slender=rand()<.19
        const height=shrub?.78+.87*rand():code===2?11+6*rand():code===5?9+4*rand():7.2+6.2*rand()
        const width=shrub?1.9+rand()*1.2:Math.min(10.6,height*(slender?.51:.86+.18*rand()))
        dummy.position.set(x,ground(x,z),z)
        dummy.rotation.y=rand()*Math.PI*2
        dummy.scale.set(width,height,width*(.86+.18*rand()))
        dummy.updateMatrix()
        mesh.setMatrixAt(n,dummy.matrix)
        mesh.setColorAt(n++,color.set(palette[Math.floor(rand()*palette.length)]).multiplyScalar(.83+.4*rand()))
      }
      total+=count
      meshes.push(mesh)
      scene.add(mesh)
    }
    active.set(id,{level,meshes})
  }
  function release(id){
    for(const mesh of active.get(id).meshes){
      scene.remove(mesh)
      total-=mesh.count
      mesh.dispose()
    }
    active.delete(id)
  }
  function update(x,z,timeSeconds=0){
    time.value=timeSeconds
    // Reconsider LOD every 30 m. Retain unchanged batches across cell boundaries.
    const a=Math.floor(x/30),b=Math.floor(z/30),key=a+','+b
    if(prev===key)return total
    prev=key
    const wanted=new Map()
    for(let i=Math.floor(x/side)-7;i<=Math.floor(x/side)+7;i++)
      for(let j=Math.floor(z/side)-7;j<=Math.floor(z/side)+7;j++){
        const id=i+','+j
        if(!vegetation.tiles[id])continue
        const d=Math.hypot((i+.5)*side-(a+.5)*30,(j+.5)*side-(b+.5)*30)
        if(d>810)continue
        const level=d<160?0:d<370?1:2
        wanted.set(id,level)
        if(active.get(id)?.level===level)continue
        if(active.has(id))release(id)
        add(id,i,j,level)
      }
    for(const id of active.keys())if(!wanted.has(id))release(id)
    return total
  }
  update.dispose=()=>{
    for(const id of active.keys())release(id)
    for(const g of shapes)g.dispose()
    for(const resource of [...materials,...shadows,...maps])resource.dispose()
  }
  return update
}
