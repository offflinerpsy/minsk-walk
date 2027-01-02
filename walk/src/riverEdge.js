// Park-side revetment. Follow the same OSM vertices as the alpha cutout.
// Heights and stone sizes are visual estimates, not a survey of this reach.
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
  const random=rand(6122), roots=[], sections=[]
  const stone=[], colors=[], foliage=[], hues=[]
  const tint=(color,k)=>new T.Color(color).multiplyScalar(k).toArray()
  function tri(a,b,c,col,leaf=false){
    ;(leaf?foliage:stone).push(...a,...b,...c)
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
      // A continuous dark backing closes the joints all the way below water.
      const row=s=>{
        const h=at(s,0)[1]
        return [at(s,-.065,-.88),at(s,-.065,h+.037),at(s,.57,h+.037)]
      }
      const x=row(a),y=row(b)
      sections.push([x,y])
      for(let l=0;l<2;l++)quad(x[l],x[l+1],y[l+1],y[l],tint(0x4d4a42,.72))
      const profile=s=>{
        const h=at(s,0)[1]
        return [[-.13,-.85],[-.13,-.39],[-.11,-.366],[-.11,-.349],[-.13,-.323],
          [-.13,h-.11],[-depth,h-.089],[-depth,h+.058],[-depth+.033,h+.093],
          [.48,h+.093],[.515,h+.061],[.515,h-.065]].map(([u,v])=>at(s,u,v))
      }
      const p=profile(a+.009), q=profile(b-.009)
      const shades=[0x5b5c4d,0x777466,0x36362e,0x666459,0xa19d90,0x6b685e,
        0xbab5a6,0xd3cfc1,0xc1baab,0xd5cebd,0x898575]
      for(let m=0;m<shades.length;m++){
        quad(p[m],p[m+1],q[m+1],q[m],tint(shades[m],k))
      }
      for(const side of [p,q]){
        // Close the cap and face against the recessed backing.
        for(let l=0;l<8;l++){
          const heel=v=>at(side===p?a+.009:b-.009,.025,v[1])
          quad(side[l],side[l+1],heel(side[l+1]),heel(side[l]),tint(0x777366,k))
        }
        quad(side[8],side[9],side[10],side[7],tint(0x8b877c,k))
      }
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
  return {stone,colors,foliage,hues,roots,sections,distance}
}
export function installEdge(scene){
  const {stone,colors,foliage,hues}=buildEdge()
  for(const [positions,tones,rock] of [[stone,colors,true],[foliage,hues,false]]){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    geometry.computeVertexNormals()
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    if(rock)material.onBeforeCompile=s=>{
      bindBank(s)
      s.vertexShader='varying vec3 edgePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nedgePoint=position;')
      s.fragmentShader='varying vec3 edgePoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 face=vec2(.74*edgePoint.x-.67*edgePoint.z,edgePoint.y);
        vec3 top=mwStone(edgePoint.xz);
        vec3 wall=mwStone(face);
        float grain=dot(wall,vec3(.3,.5,.2))-.98;
        float damp=1.-smoothstep(-.59,-.32,edgePoint.y+grain*.26+.04*sin(face.x*4.));
        diffuseColor.rgb*=mix(wall,top,step(.65,abs(normalize(cross(dFdx(edgePoint),dFdy(edgePoint))).y)));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.49,.42),damp);
      `)
    }
    const mesh=new T.Mesh(geometry,material)
    mesh.name=rock?'Kupala granite and gravel':'Kupala edge sedges'
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
  }
}
