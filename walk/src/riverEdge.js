// Park-side revetment. Follow the same OSM vertices as the alpha cutout.
// Heights and stone sizes are visual estimates, not a survey of this reach.
import {bankFrames,layBank} from './riverJoints20.js'
import * as T from 'three'
import {city, crossingBase, rand, inRiver} from './geo.js'
import {treadAt} from './kupalaParkLayout.js'
import {bindBank} from './minskMaterials.js'

const ring = city.water.flat().find(r => r.some((x,i)=>x===469.7 && r[i+1]===30.6))
export const reach = ring.slice(ring.indexOf(444,ring.indexOf(469.7)-8),ring.indexOf(519.2,ring.indexOf(469.7))+2)
const points = Array.from({length:reach.length/2},(_,i)=>reach.slice(i*2,i*2+2))
const segments = points.slice(1).map(([x,z],i)=>{
  const dx=x-points[i][0], dz=z-points[i][1], length=Math.hypot(dx,dz)
  return {length,n:[-dz/length,dx/length]}
})
// Miter offsets share vertices on both sides of each bend.
const normals=points.map((_,i)=>{
  const a=(segments[i-1]||segments[i]).n, b=(segments[i]||segments[i-1]).n
  return a.map((v,j)=>(v+b[j])/(1+a[0]*b[0]+a[1]*b[1]))
})
export function buildEdge(){
  const random=rand(6122), roots=[], courses=[]
  const stone=[], colors=[], foliage=[], hues=[]
  const uv=new WeakMap(), local=[], anchors=[]
  const tint=(color,k)=>new T.Color(color).multiplyScalar(k).toArray()
  function tri(a,b,c,col,leaf=false){
    ;(leaf?foliage:stone).push(...a,...b,...c)
    if(leaf){
      const root=roots.at(-1)
      anchors.push(...root,...root,...root)
    }else for(const v of [a,b,c])local.push(...(uv.get(v)??[0,0,-1]))
    ;(leaf?hues:colors).push(...col,...col,...col)
  }
  function quad(a,b,c,d,col){
    tri(a,b,c,col)
    tri(a,c,d,col)
  }
  let distance=0
  for(const [i,{length}] of segments.entries()){
    function at(s,u,y){
      const t=s/length
      const [x,z]=points[i].map((v,j)=>(v+u*normals[i][j])*(1-t)+(points[i+1][j]+u*normals[i+1][j])*t)
      return [x,y??crossingBase(x,z),z]
    }
    const count=Math.round(length/1.46)
    for(let j=0;j<count;j++){
      const a=j*length/count,b=(j+1)*length/count
      const k=.79+.37*random(), depth=.155+random()*.028
      courses.push([distance+a,distance+b,depth,k])
      // Small, embedded stones in the soil on the land side. No obstacles
      // or fictitious stone beach in the navigable channel.
      const patch=.5+.31*Math.sin((distance+a)*.81)+.19*Math.cos((distance+a)*1.93)
      for(let n=0;n<patch*9;n++){
        const s=a+random()*(b-a),u=.62+random()*.33,r=.026+random()**3*.107
        const [cx,h,cz]=at(s,u),base=[],top=[]
        for(let m=0;m<7;m++){
          const ang=m*.8976,rad=r*(.76+.37*random())
          const dx=rad*Math.cos(ang),dz=rad*.81*Math.sin(ang)
          base.push([cx+dx,h-r*.52,cz+dz])
          top.push([cx+dx*.74,h+r*(.24+.27*random()),cz+dz*.74])
        }
        const color=[0x777464,0x938677,0x68665b,0x9f998b][Math.floor(random()*4)]
        for(let m=0;m<7;m++){
          const l=(m+1)%7
          quad(base[m],base[l],top[l],top[m],tint(color,.78))
          tri(top[m],top[l],[cx,h+r*.65,cz],tint(color,1))
        }
      }
      for(let n=0;n<patch*12;n++){
        const [cx,h,cz]=at(a+random()*(b-a),.64+random()*.64)
        if(inRiver(cx,cz)||treadAt(cx,cz,crossingBase)!=null)continue
        roots.push([cx,h,cz])
        const size=.09+random()**2*.32
        for(let m=0;m<12;m++){
          const angle=random()*Math.PI*2,dx=Math.cos(angle),dz=Math.sin(angle)
          const len=size*(.5+.6*random()),bend=len*(.24+.59*random()),w=.007+.012*random()
          const tip=[cx+dx*bend,h+len*.84,cz+dz*bend]
          const v=(t,f)=>[cx+dx*bend*t*t+dz*w*f,h-.016+len*t,cz+dz*bend*t*t-dx*w*f]
          const c=[0x8d9843,0x50612b,0xa49e55,0x697d36][Math.floor(random()*4)]
          tri(v(0,-1),v(0,1),v(.52,1),tint(c,.59),true)
          tri(v(0,-1),v(.52,1),v(.52,-1),tint(c,.59),true)
          tri(v(.52,-1),v(.52,1),tip,tint(c,1.08),true)
        }
      }
    }
    distance+=length
  }
  const masonryStart=stone.length
  const layout=bankFrames(points,normals)
  const {sections,blocks}=layBank(layout,courses,tri,quad,tint,uv)
  return {stone,colors,foliage,hues,roots,sections,distance,layout,blocks,masonryStart,local,anchors}
}
export function installEdge(scene){
  const {stone,colors,foliage,hues,local,anchors}=buildEdge()
  for(const [positions,tones,rock] of [[stone,colors,true],[foliage,hues,false]]){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    geometry.setAttribute(rock?'bankUV':'bankRoot',new T.Float32BufferAttribute(rock?local:anchors,3))
    geometry.computeVertexNormals()
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    if(rock)material.onBeforeCompile=s=>{
      bindBank(s)
      s.vertexShader='attribute vec3 bankUV; varying vec3 bankCoord,edgePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        edgePoint=position;
        bankCoord=bankUV;`)
      s.fragmentShader='varying vec3 bankCoord,edgePoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        // Station runs through adjacent blocks. A separate sheet of grime
        // follows gravity, even across the rounded moulding.
        float slab=step(-.75,bankCoord.z);
        vec2 face=vec2(mix(.74*edgePoint.x-.67*edgePoint.z,bankCoord.x,slab),edgePoint.y);
        vec3 top=mwStone(mix(edgePoint.xz,bankCoord.xy,slab));
        vec3 wall=mwStone(face);
        vec3 nEdge=normalize(cross(dFdx(edgePoint),dFdy(edgePoint)));
        float upEdge=smoothstep(.32,.95,abs(nEdge.y));
        vec3 stoneEdge=mix(wall,top,upEdge);
        float grain=dot(stoneEdge,vec3(.3,.5,.2))-1.;
        float joint=min(bankCoord.z,1.-bankCoord.z);
        float stain=texture2D(mwsStoneColor,face*vec2(.67,.049)).g;
        float jointShade=(1.-smoothstep(.008,.064,joint+grain*.052))*step(0.,joint);
        float seep=1.-smoothstep(.18,.58,stain+grain*.13);
        float damp=1.-smoothstep(-.59,-.29,edgePoint.y+grain*.20+.08*stain);
        float rim=1.-smoothstep(.005,.087,min(bankCoord.y+.14,.50-bankCoord.y)+grain*.052);
        diffuseColor.rgb*=stoneEdge*(1.-slab*(.31*jointShade+.16*rim*upEdge));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.56,.48),slab*seep*(1.-.72*upEdge));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.49,.42),damp);
      `)
    }
    const mesh=new T.Mesh(geometry,material)
    if(!rock){
      // Shadow and colour passes use the same eye, including mirror views.
      const eye={value:new T.Vector3()}
      mesh.onBeforeRender=mesh.onBeforeShadow=(_renderer,_scene,camera)=>eye.value.setFromMatrixPosition(camera.matrixWorld)
      mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
      material.onBeforeCompile=mesh.customDepthMaterial.onBeforeCompile=s=>{
        s.uniforms.bankEye=eye
        s.vertexShader='attribute vec3 bankRoot; uniform vec3 bankEye;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float thinEdge=smoothstep(12.,34.,length(bankEye.xz-bankRoot.xz));
          transformed=mix(position,bankRoot-vec3(0.,.02,0.),thinEdge);`)
      }
    }
    mesh.name=rock?'Kupala granite and gravel':'Kupala edge sedges'
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  }
}
