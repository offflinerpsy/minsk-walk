import * as T from 'three'
import {roadHeight} from '../../../src/curbs.js'

const {sin,cos,PI}=Math
const turn=2*PI,spiral=2.39996323

// Small indexed prototypes. Plants carry a darker root colour independent
// of shadow-map resolution. Coordinate order around the rim is X towards -Z.
function prototype(alpha=false){
  const xyz=[],rgb=[],index=[],tint=new T.Color()
  function point(x,y,z,color,gain=1){
    tint.set(color)
    if(!alpha)tint.multiplyScalar(gain)
    rgb.push(tint.r,tint.g,tint.b)
    if(alpha)rgb.push(gain)
    return xyz.push(x,y,z)/3-1
  }
  function quad(a,b,c,d){index.push(a,b,c,a,c,d)}
  function ring(a,b){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      quad(a[i],a[j],b[j],b[i])
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setIndex(index)
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,alpha?4:3))
    if(!alpha)g.computeVertexNormals()
    return g
  }
  return {point,quad,ring,index,finish}
}

// Two darker runs of stretcher blocks enclose staggered rows. The apron
// and its connector use the same mould, turned through 90° under the seat.
export function paving(){
  const g=prototype()
  function slab(x,z,w,d,color,i){
    const y=-.0015*(1+sin(17*i)),r=.007+.013*(.5+.5*cos(3*i))
    const corners=[[-1,-1],[-1,1],[1-r*2/w,1],[1,1-r*2/d],[1,-1]]
    const loop=(h,inset,gain)=>corners.map(([a,b],j)=>
      g.point(x+a*(w/2-inset),h,z+b*(d/2-inset),color,gain*(.92+.08*sin(i*7+j))))
    const edge=loop(-.009,.002,.47),top=loop(y,.009,1)
    g.ring(edge,top)
    for(let k=1;k<4;k++)g.index.push(top[0],top[k],top[k+1])
  }
  // One shared mortar bed closes the sides and darkens the recessed joints.
  const layer=(y,gain)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>
    g.point(x*.499,y,z*.499,0x645946,gain))
  const base=layer(-.009,1)
  g.ring(layer(-.043,.49),base)
  g.quad(...base)
  let id=0
  for(const side of [-1,1])for(let j=0;j<4;j++)
    slab(side*.444,(j-1.5)/4,.112,.25,j%3?0x84796b:0x968675,id++)
  for(let i=0;i<3;i++)for(let j=0;j<(i===1?5:4);j++){
    const lo=Math.max(0,j-(i===1?.5:0)),hi=Math.min(4,lo+1-(i===1&&j===0?.5:0))
    slab((i-1)*.258,(lo+hi)/8-.5,.258,(hi-lo)/4,
      [0xb5a795,0x9e9386,0xb8ab99,0xaa9d8f,0xbeb3a6][(i*3+j*2)%5],id++)
  }
  const geo=g.finish(),p=geo.attributes.position,uv=[]
  for(let i=0;i<p.count;i++)uv.push(p.getX(i)+.5,p.getZ(i)+.5)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return geo
}

// Bent, tapered leaves with a shaded base and a bright tip.
function leaf(g,x,y,z,a,w,h,lean,color){
  const c=cos(a),s=sin(a)
  const at=(r,t,b,gain)=>g.point(x+c*r-s*b,y+h*t,z+s*r+c*b,color,gain)
  g.quad(at(0,0,0,.29),at(lean*.43,.74,w,.87),at(lean,1,0,1.31),at(lean*.43,.74,-w,.74))
}

export function tuft(){
  const g=prototype()
  for(let i=0;i<12;i++){
    const a=i*spiral,r=.64*Math.sqrt(i/12),x=r*cos(a),z=r*sin(a)
    for(let j=0;j<6;j++)
      leaf(g,x,-.036,z,a+j*spiral,.024+.018*cos(i*j),.16+.068*sin(7*i+j*3),
        .215+.115*sin(i+j*5),[0x8f9b44,0x759447,0xb2b065,0x547430][(j+i)%4])
  }
  return g.finish()
}

// Dense inner crowns with separate leaves breaking the silhouette.
export function shrub(){
  const g=prototype()
  for(let i=0;i<9;i++){
    const a=i*spiral,r=.56*Math.sqrt(i/8),x=r*cos(a),z=r*sin(a)
    const y=.29+.12*cos(a*3)+.16*(1-r),color=[0x608e32,0x487c31,0x88a840][i%3]
    let prev
    for(let k=0;k<4;k++){
      const row=[]
      for(let j=0;j<7;j++){
        const t=turn*j/7+k*.29,b=[.19,.36,.33,.094][k]*(.94+.06*sin(i+j))
        row.push(g.point(x+b*cos(t),[-.04,.42*y,.88*y,y][k],z-b*sin(t),color,
          [.19,.45,.84,1.18][k]*(1+.18*cos(j*4+i))))
      }
      if(prev)g.ring(prev,row)
      prev=row
    }
    for(let j=1;j<6;j++)g.index.push(prev[0],prev[j],prev[j+1])
    for(let j=0;j<19;j++){
      const t=j*spiral+a,h=.39+.53*((j*7)%19)/19,d=.29-.16*h*h
      leaf(g,x+d*cos(t),y*h,z+d*sin(t),t,.049,.095+.055*sin(j*4),.15,color)
    }
  }
  return g.finish()
}

export function shade(){
  const g=prototype(true),mid=g.point(0,0,0,0xffffff,.58)
  let prev
  for(const [r,opacity] of [[.48,.47],[1,0]]){
    const row=[]
    for(let j=0;j<14;j++){
      const t=turn*j/14,d=r*(.96+.04*cos(t*5))
      row.push(g.point(d*cos(t),0,-d*sin(t),0xffffff,opacity))
    }
    if(prev)g.ring(prev,row)
    else for(let j=0;j<14;j++)g.index.push(mid,row[j],row[(j+1)%14])
    prev=row
  }
  return g.finish()
}

// Ovoid granite rim, rounded terracotta and squarer pale kerbstones.
// Heights, spacing and flower profiles change along with the species.
export function border(kind){
  const g=prototype(),steps=24,base=[0x958878,0xb06d4c,0xc3b8a1][kind]
  const curve=v=>Math.sign(v)*Math.abs(v)**[1,.54,.29][kind]
  const rim=(a,r,h,color,gain)=>g.point(.83*r*curve(cos(a)),h,-.5*r*curve(sin(a)),color,gain)
  const center=g.point(0,.084,0,0x473020)
  for(let i=0;i<steps;i++){
    const a=i*turn/steps,b=(i+1)*turn/steps
    const h=[.143,.179,.126][kind]+.006*sin(i*7),gain=.87+.13*cos(i*4)
    const face=t=>[rim(t,1,-.064,base,.41),rim(t,1,h-.012,base,gain*.8),
      rim(t,.98,h,base,gain*1.16),rim(t,.87,h,base,gain),rim(t,.87,.074,base,.48)]
    const left=face(a+.004),right=face(b-.004)
    g.ring(left,right)
    for(let j=1;j<4;j++){
      g.index.push(left[0],left[j+1],left[j],right[0],right[j],right[j+1])
    }
    g.index.push(center,rim(a,.96,.084,0x523925,1),rim(b,.96,.084,0x523925,1))
  }
  const count=[39,44,48][kind]
  for(let i=0;i<count;i++){
    const a=i*spiral,r=.94*Math.sqrt(i/count),x=.665*r*curve(cos(a)),z=.398*r*curve(sin(a))
    const y=[.444,.392,.532][kind]-.079*r+.064*sin(i*17)
    for(let j=0;j<9;j++)leaf(g,x,.087,z,a+spiral*j,.032+.018*cos(j),
      .186+.068*sin(j*2+i*4),.135+.052*cos(i+j*3),[0x548732,0x86a643,0x397443][(j+i)%3])
    g.quad(g.point(x-.012,.121,z,0x426327),g.point(x+.012,.121,z,0x426327),
      g.point(x+.006,y,z+.005,0x78a33a),g.point(x-.006,y,z-.005,0x78a33a))
    const color=[[0xfff6dd,0xffc62a,0xfffdf0],[0xf54943,0xff9681,0xd5183c],
      [0x9275ea,0xe5cdff,0x7155ce]][kind][(i+12+Math.floor(9*x))%3]
    if(kind===2){
      for(let j=0;j<10;j++){
        const t=j*spiral+a
        leaf(g,x,y-.105+j*.017,z,t,.036,.057,.065-j*.004,color)
      }
    }else{
      const n=kind===0?10:6,reach=kind===0?.086:.094
      for(let j=0;j<n;j++){
        const t=turn*j/n+a
        const petal=(b,r,h,gain)=>g.point(x+r*cos(b),y+h+r*.31*cos(t+a),z-r*sin(b),color,gain)
        g.quad(petal(t,.001,0,.59),petal(t-.42*turn/n,reach*.86,.027+.037*kind,.97),
          petal(t,reach,.024+.052*kind,1.12),petal(t+.42*turn/n,reach*.86,.027+.037*kind,.88))
      }
      const heart=g.point(x,y+.043,z,kind?0x4b322c:0xffae1c)
      const dot=t=>g.point(x+.028*cos(t),y+.006,z-.028*sin(t),kind?0x7a331a:0xffcd22)
      for(let j=0;j<6;j++)g.index.push(heart,dot(j*turn/6),dot((j+1)*turn/6))
    }
  }
  return g.finish()
}

// Keep foliage inside the original furniture clearance to the graph.
// A separate check is needed for other furniture and access aprons.
export function plantAround(row,nearby,seed,put){
  const [kind,x,z,yaw]=row,c=cos(yaw),s=sin(yaw)
  function place(type,a,b,w,d,h,angle=0){
    const X=x+c*a+s*b,Z=z-s*a+c*b,r=Math.max(w,d)
    for(const other of nearby){
      if(row===other)continue
      const [k,u,v,t,,,length]=other,dx=X-u,dz=Z-v
      if(dx*dx+dz*dz>(r+Math.max(1.4,(length||0)+.2))**2)continue
      const A=Math.abs(dx*cos(t)-dz*sin(t)),B=dx*sin(t)+dz*cos(t)
      if(k===1?dx*dx+dz*dz<(r+.26)**2:
          k===2?A<r+.84&&Math.abs(B)<r+.52:
          (A<r+1.12&&B>-.53-r&&B<.62+r)||(length&&A<r+.66&&B>0&&B<length+r))return
    }
    put(type,X,Z,yaw+angle,w,d,h,seed+Math.round(a*71+b*11))
  }
  const side=seed%2?1:-1
  if(kind===0){
    place('shrub',-.19*side,-.936,.64,.355,.77+.11*(seed%4))
    place('shrub',.783*side,-.839,.286,.236,.51+.082*(seed%3))
  }else if(seed%3!==0){
    place('shrub',.34*side,-.922,.408,.303,.56+.087*(seed%3))
  }
  // Short isolated tussocks flank the narrow connector and leave its centre free.
  const offsets=kind===0?
    [[1.263,-.258,.14],[1.246,.39,.121],[.932,.82,.176],[.62,-.78,.205],[.803,1.062,.12]]:
    [[1.11,.056,.258],[.903,.773,.245],[.276,.824,.26],[.819,-.796,.263]]
  for(const sign of [-1,1])for(let j=0;j<offsets.length;j++){
    const [a,b,r]=offsets[j],angle=seed+sign*(j+1)
    if(j>0&&cos(angle)<-.67)continue
    const radius=r*(.93+.07*sin(angle))
    place('tuft',sign*a,b,radius,radius,.48+.44*(1+cos(3*angle)),angle)
  }
}

// Ground-hugging contact shade with vertex alpha. Use a local plane and
// reject steep breaks so a dark patch cannot hang over a terrain seam.
export function groundPlane(matrix,x,z,yaw,w,d,h,offset=0){
  const c=cos(yaw),s=sin(yaw),y=roadHeight(x,z)
  const rise=(a,b)=>roadHeight(x+c*a+s*b,z-s*a+c*b)-y
  const da=rise(w,0),db=rise(0,d)
  if(offset&&Math.max(Math.abs(da+rise(-w,0)),Math.abs(db+rise(0,-d)),
    Math.abs(da+db-rise(w,d)),Math.abs(da-db-rise(w,-d)))>.006)return false
  matrix.set(c*w,0,s*d,x,da,h,db,y+offset,-s*w,0,c*d,z,0,0,0,1)
  return true
}

// Mipmapped fine aggregate and occasional dark inclusions on the blocks.
// No image request, canvas or onBeforeCompile hook.
export function aggregate(){
  const n=128,bytes=new Uint8Array(n*n*4)
  let state=352
  function noise(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  for(let i=0;i<n*n;i++){
    const x=i%n,z=i>>7
    const v=191+52*noise()+9*cos(.21*x+.17*z)+8*sin(.34*z-.13*x)-(noise()<.041?74:0)
    bytes.fill(Math.min(255,v),4*i,4*i+3)
    bytes[4*i+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
