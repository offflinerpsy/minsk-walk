import {verges21} from './verges21.js'
import {radial20,signs20} from './crossing20.js'
import * as T from 'three'
import {ground} from '../../../src/geo.js'
import {bindStreetLight} from './light12.js'
import faces from '../../data/kerbs13.json' with {type:'json'}

// The decoded road/kerb/footway polygons are measured offline. At run time
// keep the actual inclined triangles of edges11 as the supporting surface.
// One indexed mesh per crossing, including both banks of a refuge island.
function blocks({u,v,w},banks,pad,ped,height){
  const xyz=[],rgb=[],index=[]
  const color=new T.Color()
  let slabs=0,tiles=0,studs=0
  for(const [x,z,k,sign,depth,inset] of banks){
    const slope=Math.hypot(1,k)
    // d measures displacement across the crossing, t is perpendicular
    // distance from the asphalt. On oblique banks the blocks are skewed.
    function point(d,t,h,tone){
      const a=k*d+sign*t*slope
      const X=x+u*a-v*d,Z=z+v*a+u*d
      const base=Math.abs(d)<w-.10?.012:height(X,Z)
      xyz.push(X,ground(X,Z)+base+h,Z)
      rgb.push(color.r*tone,color.g*tone,color.b*tone)
    }
    function tri(a,b,c){
      if(sign===1)index.push(a,b,c)
      else index.push(a,c,b)
    }
    function band(start,n){
      for(let i=0;i<n;i++){
        const a=start+i,b=start+(i+1)%n
        tri(a,b,b+n);tri(a,b+n,a+n)
      }
      for(let i=1;i<n-1;i++)tri(start+n,start+n+i,start+n+i+1)
    }
    function slab(a,b,c,d,hex,rise=.007,bevel=.019){
      color.set(hex)
      const base=xyz.length/3
      const variation=.92+.026*((slabs++*13)%7)
      for(const s of [0,bevel]){
        const y=s?rise:.001,tone=s?variation:.19
        point(a+s,c+s,y,tone);point(b-s,c+s,y,tone)
        point(b-s,d-s,y,tone);point(a+s,d-s,y,tone)
      }
      band(base,4)
    }
    // Shoulder blocks span the whole drop from 137 to 12 mm. Leave the
    // cycle strip entirely open, including the clearance at either side.
    for(const side of [-1,1]){
      for(const [a,b] of [[w,w+.5],[w+.5,w+1],[w+1,w+1.35]]){
        const lo=side<0?-b:a,hi=side<0?-a:b
        slab(lo,hi,inset,.18-inset,0xe1ded1,.009)
        const n=Math.round((depth-.24)/.42)
        const start=.2+inset
        for(let j=0;j<n;j++){
          const t=start+(depth-start)*j/n
          slab(lo,hi,t,start+(depth-start)*(j+1)/n,
            a===w?0xd4ccba:a>w+.5?0xa29b90:0xbeb5a7)
        }
      }
    }
    if(!ped)continue
    const n=Math.ceil(w*2)
    for(let i=0;i<n;i++)slab(w*(2*i/n-1),w*(2*(i+1)/n-1),inset,.18-inset,0xd3cdbf,.003,.014)
    if(!pad)continue
    const count=Math.floor((w*2-.32)/.30)
    for(let j=0;j<2;j++)for(let i=0;i<count;i++){
      const a=(i-count*.5)*.30,c=.51+j*.30
      slab(a,a+.30,c,c+.30,0xe2ad45,.004,.011)
      tiles++
      color.set(0xf4c463)
      for(let r=0;r<4;r++)for(let s=0;s<4;s++){
        const base=xyz.length/3
        for(const h of [0,1])for(let q=0;q<6;q++){
          const angle=q*Math.PI/3,radius=h?.012:.019
          point(a+(r+.5)*.075+radius*Math.cos(angle),c+(s+.5)*.075+radius*Math.sin(angle),
            h?.008:.004,h?1.08:.40)
        }
        band(base,6);studs++
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(index);g.computeVertexNormals()
  g.userData={slabs,tiles,studs,banks:banks.length}
  return g
}

export function createKerbs(scene,ramps,marked){
  const active=new Map()
  const material=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-1})
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 metres;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n metres=position.xz;')
    s.fragmentShader='varying vec2 metres;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=floor(metres*97.);
      vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      float grain=fract((q.x+q.y)*q.z)-.5;
      diffuseColor.rgb*=1.+.27*grain*(1.-smoothstep(.007,.055,length(fwidth(metres))));
    `)
    bindStreetLight(s,scene,true)
  }
  const verges=verges21(scene,ramps,marked)
  let lastX=Infinity,lastZ=Infinity
  function update(x,z,streets,height){
    verges(x,z,streets,height)
    if(Math.hypot(x-lastX,z-lastZ)<20)return
    lastX=x;lastZ=z
    for(const [id,m] of active){
      if(m.parent.parent&&Math.hypot(m.userData.x-x,m.userData.z-z)<135)continue
      m.removeFromParent();m.geometry.dispose();active.delete(id)
    }
    for(let i=Math.floor((x-110)/300);i<=Math.floor((x+110)/300);i++)
      for(let j=Math.floor((z-110)/300);j<=Math.floor((z+110)/300);j++){
        const key=i+','+j,owner=streets.get(key)
        if(!owner)continue
        for(const [id,pad,banks] of faces[key]??[]){
          const ramp=ramps.get(key)?.find(r=>r.id===id)
          if(!ramp||active.has(id)||Math.hypot(x-ramp.x,z-ramp.z)>110)continue
          const m=new T.Mesh(blocks(ramp,banks,pad,ramp.ped,height),material)
          m.name='Minsk kerb '+id;m.receiveShadow=true
          m.userData={x:ramp.x,z:ramp.z}
          if(id===radial20.id){
            const boards=signs20(banks,height)
            m.add(boards)
            m.geometry.addEventListener('dispose',()=>boards.geometry.dispose())
          }
          owner.add(m);active.set(id,m)
        }
      }
  }
  update.dispose=()=>{
    verges.dispose()
    for(const m of active.values()){m.removeFromParent();m.geometry.dispose()}
    active.clear();material.dispose();lastX=Infinity
  }
  return update
}
