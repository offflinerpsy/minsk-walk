import * as T from 'three'
import {ground,R} from '../../../src/geo.js'
import {bikeFeatures} from './bike11.js'
import {bindStreetLight} from './light12.js'

// The source is the exact centimetre boundary shared by street meshes.
// For both outer rings and holes the exterior is on the (-v,u) side.
export function boundary21(out,ring,type){
 if(type===1)return
 let a=ring.at(-1)
 for(const b of ring){
  if(!(a.x===b.x&&a.x%300===0||a.y===b.y&&a.y%300===0)&&a.distanceToSquared(b)>2.25)
   out.push(a.x,a.y,b.x,b.y,type)
  a=b
 }
}

const reach=26,limit=192
function collect(mesh,cx,cz,items){
 const lines=mesh.geometry.userData.boundary21
 const tile=mesh.userData.i+','+mesh.userData.j
 for(let i=0;i<lines.length;i+=5){
  const x=lines[i],z=lines[i+1],dx=lines[i+2]-x,dz=lines[i+3]-z
  if(cx<Math.min(x,x+dx)-reach||cx>Math.max(x,x+dx)+reach||
     cz<Math.min(z,z+dz)-reach||cz>Math.max(z,z+dz)+reach)continue
  const l=Math.hypot(dx,dz),u=dx/l,v=dz/l,at=(cx-x)*u+(cz-z)*v
  // Leave a gap for corners and tile cuts. Only adjacent accepted
  // sections of the same straight run share their end profiles.
  const edge=.52,n=Math.max(1,Math.round(l-2*edge)),pitch=(l-2*edge)/n
  const run=tile+'/'+i+'/'
  for(let k=Math.max(0,Math.floor((at-reach-edge)/pitch));k<n;k++){
   const d=edge+k*pitch
   if(d>at+reach)break
   const X=x+d*u,Z=z+d*v,d2=(X+.5*pitch*u-cx)**2+(Z+.5*pitch*v-cz)**2
   if(d2<reach*reach)items.push({id:run+k,run,k,X,Z,u,v,pitch,lawn:lines[i+4]===2,d2})
  }
 }
}

// Keep the whole usable ribbon clear, even on paths absent from the
// walking graph. The clearance includes the half diagonal of a stone.
export function bikeGuard21(features){
 const bins=new Map()
 for(const {points,width} of features)for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[a,b]=points[i],dx=a-x,dz=b-z,len=dx*dx+dz*dz
  if(len<.0001)continue
  const edge={x,z,dx,dz,len,r:width*.5}
  for(let j=Math.floor((Math.min(x,a)-4)/50);j<=Math.floor((Math.max(x,a)+4)/50);j++)
   for(let k=Math.floor((Math.min(z,b)-4)/50);k<=Math.floor((Math.max(z,b)+4)/50);k++){
    const key=j+','+k
    if(!bins.has(key))bins.set(key,[])
    bins.get(key).push(edge)
   }
 }
 return (x,z)=>bins.get(Math.floor(x/50)+','+Math.floor(z/50))?.some(e=>{
  const a=x-e.x,b=z-e.z,d=T.MathUtils.clamp((a*e.dx+b*e.dz)/e.len,0,1)
  return (a-e.dx*d)**2+(b-e.dz*d)**2<(e.r+1.08)**2
 })
}

function fits({X,Z,u,v,pitch,lawn},height,ramps,blocked){
 function match(d,t,h){
  return Math.abs(height(X+d*u-t*v,Z+d*v+t*u)-h)<.00025
 }
 if(blocked(X+pitch*.5*u,Z+pitch*.5*v))return false
 for(const r of ramps){
  const a=X+pitch*.5*u-r.x,b=Z+pitch*.5*v-r.z,d=r.u*a+r.v*b
  const lateral=Math.abs(r.u*v-r.v*u)*pitch*.5+Math.abs(r.u*u+r.v*v)*.49
  if(d> -5&&d<r.len+5&&Math.abs(r.u*b-r.v*a)<r.w+1.42+lateral)return false
 }
 // On a terrain knot the support is not planar. Never bridge that break.
 for(const [base,along,across] of [[X,u,-v],[Z,v,u]]){
  const a=base+pitch*along
  const lo=Math.min(base,a)-.5*Math.abs(across),hi=Math.max(base,a)+.5*Math.abs(across)
  if(Math.floor(Math.max(-R,lo)/12.5)<Math.floor(Math.min(R,hi)/12.5))return false
 }
 const n=Math.ceil(pitch*4)
 for(let j=0;j<=n;j++){
  const d=pitch*j/n
  if(lawn){
   if(!match(d,-.16,.125)||!match(d,-.012,.125)||!match(d,.015,0)||
      !match(d,.18,0)||!match(d,.37,0))return false
  }else if(!match(d,-.39,.009)||!match(d,-.012,.009)||!match(d,.012,.137)||
    !match(d,.16,.137)||!match(d,.195,.125)||!match(d,.49,.125))return false
 }
 return true
}

const colours=new Map()
function shape(row){
 const xyz=[],rgb=[],indices=[]
 const {X,Z,u,v,pitch,lawn,freeA,freeB}=row
 const seed=Math.imul(Math.round(X*100),1779033703)^Math.imul(Math.round(Z*100),3144134277)
 const noise=i=>((Math.imul(seed^(i*379),1597334677)>>>8)/16777216)
 const tone=.87+.21*noise(3)
 // On a free end the earth and drainage channel descend into the
 // supporting terrain. The stone faces retract into the original wall.
 const runout=Math.min(.62,.5*pitch)
 function taper(d){
  const q=Math.min(freeA?d:pitch,freeB?pitch-d:pitch)
  const t=T.MathUtils.clamp(q/runout,0,1)
  return t*t*(3-2*t)
 }
 function profile(d,points){
  const start=xyz.length/3
  for(const [t,y,c,s=1] of points){
   const x=X+d*u-t*v,z=Z+d*v+t*u
   xyz.push(x,ground(x,z)+y,z)
   if(!colours.has(c))colours.set(c,new T.Color(c))
   const color=colours.get(c)
   rgb.push(color.r*s,color.g*s,color.b*s)
  }
  return start
 }
 function join(a,b){
  for(let k=0;k<b-a-1;k++){
   const p=a+k,q=b+k
   indices.push(p,p+1,q+1,p,q+1,q)
  }
 }
 function band(steps,make){
  let prev
  for(let j=0;j<=steps;j++){
   const d=j*pitch/steps
   const start=profile(d,make(taper(d),j===0||j===steps?.5:noise(j+6)))
   if(j)join(prev,start)
   prev=start
  }
 }
 function block(a,b,make){
  const positions=[a,a+.014,b-.014,b]
  if(freeA&&a<runout||freeB&&b>pitch-runout){
   for(let i=1;i<=3;i++)positions.push(a+(b-a)*i/4)
   positions.sort((x,y)=>x-y)
  }
  let prev
  for(const d of positions){
   const start=profile(d,make(d!==a&&d!==b,taper(d)))
   if(prev!==undefined)join(prev,start)
   prev=start
  }
 }
 if(lawn){
  for(const d of [0,pitch/2])block(d,d+pitch/2,(top,r)=>{
   const h=.124+(top?.008:.002)*r,f=top?tone:.36
   return [[-.157,.124,0x504237],[-.141,h,0xb1a691,f],[-.016,h,0xc5bdad,f],
    [-.003+.01*r,.124+.002*r,0xa69d88,f],[-.003+.01*r,.042*r-.001,0x484039]]
  })
  band(freeA||freeB?8:4,(r,j)=>[
   [-.004,-.003+r*.078,0x352f20],[.023,-.003+r*(.086+.015*j),0x574333],
   [.046+.023*j,-.003+r*(.088+.012*j),0x7a6041],[.094+.039*j,-.003+r*(.077+.015*j),0x786743],
   [.173+.061*j,-.003+r*(.044+.01*j),0x89804c],[.241+.087*j,-.003+r*.019,0x879456],
   [.282+.081*j,-.003,0x778744]])
 }else{
  // Jagged asphalt cut, darker seam, shallow gutter, contact shadow.
  band(freeA||freeB?6:4,(r,j)=>{
   const a=-.315-.066*j
   return [[a,.008,0x433b34],[a+.015,.008+.003*r,0x35302f],[a+.039,.008+.004*r,0x282525],
    [a+.053,.008+.01*r,0x827d74,tone],[a+.076,.008+.011*r,0xa19b90,tone],
    [-.109,.008+.006*r,0x7e786f,tone],[-.072,.008+.004*r,0x48433b],
    [-.04,.008+.003*r,0x302d28],[-.001,.008+.003*r,0x221f1d]]
  })
  block(0,pitch,(top,r)=>{
   const h=.136+(top?.007+.003*noise(13):.002)*r,f=top?tone:.32,t=.004-(top?.032:.024)*r
   return [[t,.007,0x393735,f],[t,.034,0x756e64,f],[t,.111,0xb1aa9d,f],
    [t+.006,.132,0xc7c2b8,f],[.015,h,0xe0ddcf,f],[.154,h,0xd1cabd,f],[.168,.136,0x6c655b]]
  })
  for(const d of [0,pitch/2])block(d,d+pitch/2,(top,r)=>{
   const h=.124+(top?.008:.002)*r,f=top?tone:.38
   return [[.195,.124,0x51483f],[.209,h,0xc4bdac,f],[.462,h,0xb1a897,f],[.477,.124,0x6f655c]]
  })
 }
 return {xyz:new Float32Array(xyz),rgb:new Float32Array(rgb),indices:new Uint16Array(indices)}
}

function geometry(rows){
 let points=0,count=0
 for(const row of rows){
  row.start=points/3;points+=row.data.xyz.length;row.end=points/3
  count+=row.data.indices.length
 }
 const xyz=new Float32Array(points),rgb=new Float32Array(points),indices=new Uint16Array(count)
 let p=0
 for(const {start,data} of rows){
  xyz.set(data.xyz,3*start);rgb.set(data.rgb,3*start)
  for(let n=0;n<data.indices.length;n++)indices[p++]=data.indices[n]+start
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 g.setAttribute('color',new T.BufferAttribute(rgb,3))
 g.setIndex(new T.BufferAttribute(indices,1));g.computeVertexNormals();g.userData.rows=rows
 return g
}

function granite(scene){
 const m=new T.MeshLambertMaterial({vertexColors:true})
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 metres;\n'+s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n metres=position.xz;')
  s.fragmentShader='varying vec2 metres;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p21=floor(metres*154.);
   vec3 q21=fract(p21.xyx*vec3(.1031,.11369,.13787));
   q21+=dot(q21,q21.yzx+19.19);
   float grain21=fract((q21.x+q21.y)*q21.z);
   float fleck21=.24*(grain21-.5)+.22*step(.92,grain21)-.26*step(grain21,.11);
   diffuseColor.rgb*=1.+fleck21*(1.-smoothstep(.005,.048,length(fwidth(metres))));
  `)
  bindStreetLight(s,scene,true)
 }
 return m
}

export function verges21(scene,ramps,marked){
 let lastX=Infinity,lastZ=Infinity,current,blocked,cache=new Map()
 const material=granite(scene)
 function clear(){
  if(current){current.removeFromParent();current.geometry.dispose();current=null}
 }
 function update(x,z,streets,height){
  if(Math.hypot(x-lastX,z-lastZ)<12)return
  lastX=x;lastZ=z
  clear()
  if(Math.max(Math.abs(x),Math.abs(z))<R-reach){cache.clear();return}
  const candidates=[],refs=new Set()
  let owner
  for(let i=Math.floor((x-reach)/300);i<=Math.floor((x+reach)/300);i++)
   for(let j=Math.floor((z-reach)/300);j<=Math.floor((z+reach)/300);j++){
    const id=i+','+j,m=streets.get(id)
    if(!m)continue
    owner??=m
    collect(m,x,z,candidates)
    for(const r of ramps.get(id)??[])refs.add(r)
   }
  if(!candidates.length){cache.clear();return}
  blocked??=bikeGuard21(bikeFeatures(marked))
  const rows=[],next=new Map()
  candidates.sort((a,b)=>a.d2-b.d2)
  for(const row of candidates){
   const data=cache.has(row.id)?cache.get(row.id):fits(row,height,refs,blocked)?{}:null
   next.set(row.id,data)
   if(data)rows.push(row)
   if(rows.length>=limit)break
  }
  for(const row of rows){
   row.freeA=!next.get(row.run+(row.k-1));row.freeB=!next.get(row.run+(row.k+1))
   const entry=next.get(row.id)
   if(!entry.shape||entry.a!==row.freeA||entry.b!==row.freeB){
    entry.a=row.freeA;entry.b=row.freeB
    entry.shape=shape(row)
   }
   row.data=entry.shape
  }
  cache=next
  if(!rows.length)return
  current=new T.Mesh(geometry(rows),material)
  current.name='Minsk verges';current.receiveShadow=true
  owner.add(current)
 }
 update.dispose=()=>{clear();cache.clear();blocked=null;material.dispose();lastX=Infinity}
 return update
}
