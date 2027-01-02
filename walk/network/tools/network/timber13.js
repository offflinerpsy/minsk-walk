// SPDX-License-Identifier: MIT
import * as T from 'three'
const {sin,cos,PI}=Math

export function timberMaterial(){
  const w=512,h=256,data=new Uint8Array(w*h*4)
  let seed=398
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w,y=j/h,k=4*(j*w+i)
    const u=x-.27-.17*sin(19*y),v=y-.43
    const knot=Math.exp(-170*u*u-780*v*v)
    const f=j+.8*sin(12*x+13*y)+2*sin(4*x+16*y)+18*knot
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const shade=205+(seed/4294967296-.5)*28+23*sin(f*.51)+13*cos(f*.18)-53*Math.max(0,sin(f*1.35))**6-106*knot
    // Blank corner reserved for ironwork.
    data[k]=data[k+1]=data[k+2]=i<48&&j<48?255:Math.min(255,Math.max(50,shade))
    data[k+3]=255
  }
  const map=new T.DataTexture(data,w,h)
  map.generateMipmaps=map.needsUpdate=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  const material=new T.MeshPhongMaterial({vertexColors:true,map,shininess:24,specular:0x252525})
  material.addEventListener('dispose',()=>map.dispose())
  return material
}

function plank(){
  const p=[],uv=[],index=[]
  const ring=[[-40,-23],[40,-23],[46,-17],[46,17],[40,23],[-40,23],[-46,17],[-46,-17]]
  function vertex(x,i){
    const [y,z]=ring[i%8]
    p.push(x,y*.001,z*.001)
    uv.push(x,y*.001+z*.0003)
  }
  for(let i=0;i<8;i++){
    const n=p.length/3
    for(const x of [-.945,.945]){vertex(x,i);vertex(x,i+1)}
    index.push(n,n+1,n+2,n+2,n+1,n+3)
  }
  for(const s of [-1,1]){
    const n=p.length/3
    for(let i=0;i<8;i++)vertex(s*.945,s>0?i:7-i)
    for(let i=1;i<7;i++)index.push(n,n+i,n+i+1)
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

export function joinery(kind,add){
  const iron=0x404749,edge=0x606765
  const box=(color,x,y,z,w,h,d,pitch=0)=>add(new T.BoxGeometry(w,h,d),color,x,y,z,pitch)
  function wood(shape,i,vertical=false){
    const {position:p,uv}=shape.attributes
    const start=.23+.64*((i*7)%17)/17
    for(let k=0;k<p.count;k++){
      const u=vertical?p.getY(k):p.getX(k)
      const v=vertical?p.getX(k):uv.getY(k)
      uv.setXY(k,.5+u*.48,start+v*1.9)
    }
    shape.userData.wood=true
    return shape
  }
  if(kind==='bench'){
    for(let i=0;i<9;i++){
      const back=i>=5,j=back?i-5:i-2
      const y=back?.6+j*.109:.464+.003*j*j,z=back?-.236-j*.022:j*.103
      const pitch=back?-.2:PI/2-.058*j
      add(wood(plank(),i),[0xbf7544,0xd18b51,0xc58049,0xb76d3e][i%4],0,y,z,pitch)
      for(const x of [-.71,.71]){
        const a=back?pitch+PI/2:pitch-PI/2
        add(new T.ConeGeometry(.012,.006,6,1,true),edge,x,y+.022*cos(a),z+.022*sin(a),a)
      }
    }
    for(const x of [-.71,.71]){
      box(iron,x,.417,0,.058,.076,.53)
      box(iron,x,.667,-.3,.052,.61,.054,-.2)
      const path=new T.CatmullRomCurve3([[.04,.217],[.42,.182],[.58,.204],[.659,.174],
        [.679,.109],[.68,-.17],[.65,-.292]].map(([y,z])=>new T.Vector3(0,y,z)))
      add(new T.TubeGeometry(path,8,.029,5,false),iron,x,0,0)
      box(iron,x,.218,-.192,.059,.396,.06,.14)
      for(const s of [-1,1]){
        box(iron,x,.024,.205*s,.107,.048,.12)
        box(edge,x,.061,.215*s,.078,.026,.082)
        box(iron,x,.31,.126*s,.038,.195,.036,-s*.77)
      }
    }
    box(iron,0,.341,0,1.44,.05,.05)
  }else{
    function spin(color,profile){
      add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),14),color,0,0,0)
    }
    spin(0x282d30,[[.193,0],[.204,.03],[.204,.084],[.184,.106],[.184,.66],[.154,.66],[.154,.52],[0,.52]])
    for(let i=0;i<16;i++){
      const a=i*PI/8
      add(wood(new T.BoxGeometry(.067,.554,.024),i,true),i%3?0xb67043:0xcf8952,
        .189*sin(a),.37,.189*cos(a),0,a)
    }
    for(const y of [.126,.596,.662])
      spin(iron,[[.18,y-.022],[.211,y-.014],[.211,y+.014],[.18,y+.022]])
    spin(edge,[[.192,.676],[.186,.686],[.151,.686],[.151,.65]])
    for(const s of [-1,1])box(iron,s*.183,.761,0,.026,.202,.041)
    spin(iron,[[0,.837],[.244,.837],[.244,.852],[.199,.89],[.104,.917],[0,.917]])
  }
}
