// SPDX-License-Identifier: MIT
// Root-zone foliage anchored to the masked green11 atlas, no new tree locations.
import * as T from 'three'
import atlas from '../../data/green11.json' with {type:'json'}
import {woodlandFade16} from './parkLife16.js'
import {groundPlane} from './planting13.js'
const {sin,cos,imul}=Math
const limit=192,cell=atlas.cell
export function grove(x,z){
  const i=Math.floor(x/cell),j=Math.floor(z/cell),rows=[]
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    const bytes=atob(atlas.tiles[a+','+b]||'')
    for(let k=0;k<bytes.length;k+=3){
      const kind=bytes.charCodeAt(k+2)
      if(kind!==2&&kind!==4)continue
      const u=a*cell+bytes.charCodeAt(k)/2,v=b*cell+bytes.charCodeAt(k+1)/2
      const d=(u-x)**2+(v-z)**2
      if(d>78*78)continue
      let n=imul(u*2,73856093)^imul(v*2,19349663)
      n=imul(n^(n>>>16),0x45d9f3b)>>>0
      // Woodland has taller, denser growth. Leave some park trees mown.
      if(kind===4&&n%5===0)continue
      const width=.69+.41*((n>>>8)&255)/255
      const height=(kind===2?1.24:.76)*(.53+((n>>>16)&255)/255)
      rows.push({u,v,d,width,height,yaw:n%6283*.001,sapling:kind===2?n%3!==0:n%8===1})
    }
  }
  return rows.sort((a,b)=>a.d-b.d||a.u-b.u||a.v-b.v).slice(0,limit)
}

// The dark bases, folded leaves and sunlit tips remain distinct in shade.
function layer(sapling){
  const p=[],c=[],idx=[],color=new T.Color()
  let seed=sapling?417:133
  const rand=()=>((seed=imul(seed,1664525)+1013904223>>>0)/4294967296)
  function point(x,y,z,shade){
    c.push(color.r*shade,color.g*shade,color.b*shade)
    return p.push(x,y,z)/3-1
  }
  function leaf(x,y,z,a,len,rise,w){
    const s=sin(a),t=cos(a)
    const at=(f,h,b,g)=>point(x+t*f*len-s*b*w,y+h*rise,z+s*f*len+t*b*w,g)
    const root=at(0,0,0,.23),left=at(.42,.74,-1,.67),mid=at(.43,.82,0,.99)
    const right=at(.42,.74,1,.53),tip=at(1,1,0,1.29)
    idx.push(root,right,mid,root,mid,left,left,mid,tip,mid,right,tip)
  }
  for(let j=0;j<(sapling?7:29);j++){
    const a=j*2.39996,r=.24+.57*rand(),x=cos(a)*r,z=sin(a)*r
    if(sapling){
      const h=.39+.66*rand(),dx=.19*cos(3*a),dz=.19*sin(3*a)
      color.set(0x68512d)
      const base=point(x,-.025,z,.44),end=point(x+dx,h,z+dz,.96)
      for(const t of [0,2.094,4.188])idx.push(base,end,point(x+.024*sin(t),-.025,z+.024*cos(t),.67))
      for(let i=0;i<14;i++){
        const f=.24+.054*i
        color.set([0x629637,0x789e39,0x95b344,0x568736][(i+j)%4])
        leaf(x+dx*f,h*f,z+dz*f,a+i*2.39996,.12+.16*rand(),.055+.13*rand(),.036+.038*rand())
      }
    }else{
      for(let i=0;i<6;i++){
        color.set([0x789733,0x879d43,0x597931,0xb6ae5f,0x618242][(i+j)%5])
        leaf(x,-.022,z,a+i*2.4,.06+.19*rand(),.09+rand()*.23,.012+rand()*.025)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.computeVertexNormals()
  return g
}

// Broken leaf litter on a feathered patch. Mipmaps suppress distant sparkle.
function litter(){
  const n=128,pixels=new Uint8Array(4*n*n)
  let seed=145
  const rand=()=>((seed=imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/64-1,z=j/64-1,t=Math.atan2(z,x),k=4*(i+n*j)
    const r=Math.hypot(x,z)+.057*sin(t*7)+.06*cos(9*x+7*z)+.08*rand()
    const l=rand()<.052?2.2:.49+.74*rand()
    pixels.set([99*l,77*l,40*l,238*(1-T.MathUtils.smoothstep(r,.19,.98))],k)
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.colorSpace=T.SRGBColorSpace
  tex.generateMipmaps=tex.needsUpdate=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  return tex
}
export function createUnderstory(scene){
  const green=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const soil=new T.MeshLambertMaterial({map:litter(),transparent:true,depthWrite:false})
  const fade=woodlandFade16()
  const herbs=fade.bind(green.clone(),true)
  const depth=fade.bind(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}))
  fade.bind(soil)
  fade.bind(green)
  const matrix=new T.Matrix4()
  const batches=[new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),layer(false),layer(true)].map((g,i)=>{
    const m=new T.InstancedMesh(g,[soil,herbs,green][i],limit)
    if(i===2)m.customDepthMaterial=depth
    m.name='Minsk '+['litter','herbs','saplings'][i]
    m.count=0;m.visible=false;m.receiveShadow=true;m.castShadow=i===2
    scene.add(m)
    return m
  })
  let lastX=Infinity,lastZ=Infinity,disposed=false
  function update(x,z){
    if(disposed)return 0
    const step=Math.hypot(x-lastX,z-lastZ)
    if(step<4){
      fade.move(x,z,step)
      return batches[0].count
    }
    const selected=grove(x,z)
    fade.move(x,z,step,selected)
    lastX=x;lastZ=z
    for(const m of batches)m.count=0
    for(const {u,v,d,width,height,yaw,sapling} of selected){
      // A single fitted plane cannot bridge a sharp break in grade.
      if(!groundPlane(matrix,u,v,yaw,width,width,height,.008))continue
      for(let i=0;i<3;i++){
        if(i===2&&!sapling)continue
        if(i===1&&d>46*46)continue
        const m=batches[i]
        m.setMatrixAt(m.count++,matrix)
      }
    }
    for(const m of batches){
      m.visible=m.count>0
      if(m.visible){m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere()}
    }
    return batches[0].count
  }
  update.dispose=()=>{
    if(disposed)return
    disposed=true
    for(const m of batches){scene.remove(m);m.geometry.dispose();m.dispose()}
    herbs.dispose();depth.dispose();green.dispose();soil.map.dispose();soil.dispose()
  }
  return update
}
