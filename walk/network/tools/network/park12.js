import {parkBorder16,footfall16,wornSlabs16} from './parkLife16.js'
import {timberMaterial} from './timber13.js'
import * as T from 'three'
import {border,paving,aggregate,shrub,tuft,shade,groundPlane} from './planting13.js'
import {roadHeight} from '../../../src/curbs.js'
import {fixture,createForagers,gardenSites} from './garden11.js'
import inventory from '../../data/park12.json' with {type:'json'}

const {sin,cos}=Math
const names=['bench','bin','bed','pigeons','paving','poppy','salvia','shrub','tuft','shade']
const limits=[32,24,10,3,128,10,10,18,76,128]
const radii=[78,58,64,37]

// Use the same local ground plane for furniture and pavers. Skip the paving
// across a DEM break where a planar module could cut through the grass.
function incline(x,z,yaw,length){
  const c=cos(yaw),s=sin(yaw),base=roadHeight(x,z)
  const height=(a,b)=>roadHeight(x+c*a+s*b,z-s*a+c*b)-base
  const da=(height(1,0)-height(-1,0))/2,db=height(0,1)
  for(const b of [-.53,.62,length/2,length])
    for(const a of [-1.12,0,1.12])
      if(Math.abs(height(a,b)-da*a-db*b)>.009)return null
  return {da,db}
}

// Only the 3 x 3 neighbourhood of the current 100 m tile can enter view.
// Re-select at 4 m steps. Matrix buffers survive both teleports and empty tiles.
export function createPark(scene,edges){
  const floor=(x,z)=>roadHeight(x,z)+(edges?.height?.(x,z)??0)
  const animate=createForagers(floor),dummy=new T.Object3D(),tint=new T.Color()
  const paint=timberMaterial(),plumage=new T.MeshLambertMaterial()
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const stone=new T.MeshLambertMaterial({vertexColors:true,map:aggregate()})
  const ambient=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,fog:false})
  const batches=[],birds=[]
  const make=[()=>fixture('bench'),()=>fixture('bin'),()=>border(0),()=>new T.SphereGeometry(1,6,4),
    paving,()=>border(1),()=>border(2),shrub,tuft,shade]
  const materials=[paint,paint,leaves,plumage,stone,leaves,leaves,leaves,leaves,ambient]
  let lastX=Infinity,lastZ=Infinity,statics=0,disposed=false
  function batch(k){
    if(batches[k])return batches[k]
    const shape=make[k]()
    const m=new T.InstancedMesh(shape,materials[k],limits[k]*(k===3?5*16:1))
    if(k===4)wornSlabs16(m)
    m.name='Minsk park '+names[k]
    m.castShadow=k!==4&&k<8;m.receiveShadow=k!==9
    m.count=0
    if(k===3){
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.frustumCulled=false
    }
    scene.add(m)
    return batches[k]=m
  }
  const matrix=new T.Matrix4(),turnSeat=new T.Matrix4().makeRotationY(Math.PI/2)
  function contact(x,z,yaw,w,d,offset=.007,color=0x191709){
    const m=batch(9)
    if(m.count<limits[9]&&groundPlane(matrix,x,z,yaw,w,d,1,offset)){
      m.setColorAt(m.count,tint.set(color))
      m.setMatrixAt(m.count++,matrix)
    }
  }
  function plant(type,x,z,yaw,w,d,h,seed){
    const k=type==='tuft'?8:7,m=batch(k)
    if(m.count>=limits[k]||edges?.height?.(x,z)>0)return
    groundPlane(matrix,x,z,yaw,w,d,h)
    m.setMatrixAt(m.count,matrix)
    const palette=k===7?[0xf5ffd6,0xc9edd2,0xd5de9b,0xffe5b0]:[0xfbdd95,0xf1ffd6,0xcee8d2,0xf4eec4]
    m.setColorAt(m.count++,tint.set(palette[seed&3]))
    if(k===7)contact(x,z,yaw,w*1.19,d*1.2)
    else contact(x,z,yaw,w*1.47,d*1.27,.007,seed%3?0x2c411b:0x796130)
  }
  function apron(x,y,z,yaw,length){
    const slope=incline(x,z,yaw,length)
    if(!slope)return null
    const {da,db}=slope,c=cos(yaw),s=sin(yaw),mesh=batch(4)
    function module(a,b,width,depth,across=false){
      matrix.set(c*width,0,s*depth,x+c*a+s*b,
        da*width,1,db*depth,y+.019+da*a+db*b,
        -s*width,0,c*depth,z-s*a+c*b,
        0,0,0,1)
      if(across)matrix.multiply(turnSeat)
      mesh.geometry.attributes.apron16.setXYZW(mesh.count,a,b,across?-width:width,depth)
      mesh.geometry.attributes.walk16.setXY(mesh.count,length,(seedFor(x,z)%628)*.01)
      mesh.setMatrixAt(mesh.count++,matrix)
    }
    module(-.56,.045,1.12,1.15,true)
    module(.56,.045,1.12,1.15,true)
    const n=length>2.15?2:1,step=(length-.62)/n
    for(let i=0;i<n;i++)module(0,.62+step*(i+.5),1.32,step)
    return slope
  }
  function refresh(x,z){
    for(const m of batches)if(m)m.count=0
    lastX=x;lastZ=z;statics=birds.length=0
    const nearest=[[],[],[],[]]
    const i=Math.floor(x/inventory.cell),j=Math.floor(z/inventory.cell)
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const rows=inventory.tiles[a+','+b]
      if(!rows)continue
      for(const row of rows){
        const [k,u,v]=row,d=(x-u)**2+(z-v)**2
        if(d<radii[k]**2)nearest[k].push({row,d})
      }
    }
    const nearby=nearest.slice(0,3).flat().map(({row})=>row)
    const garden=[]
    for(let k=0;k<4;k++){
      const list=nearest[k]
      if(list.length>limits[k])list.sort((a,b)=>a.d-b.d)
      for(const {row,d} of list.slice(0,limits[k])){
        const [,u,v,yaw,,,length]=row
        const seed=seedFor(u,v)
        if(k===3){
          for(let q=0;q<3+seed%3;q++){
            const along=(q-1.5)*.58,across=.38*cos(2.4*q+seed)
            birds.push([u+along*sin(yaw)+across*cos(yaw),v+along*cos(yaw)-across*sin(yaw),seed+q])
          }
          continue
        }
        const version=k===2?Math.floor(seed/7)%3:0
        const mesh=batch(version?version+4:k),p=mesh.count++
        const height=floor(u,v)
        const slope=length?apron(u,height,v,yaw,length):null
        dummy.position.set(u,height+(slope?.019:0),v)
        dummy.rotation.set(0,yaw,0)
        dummy.scale.setScalar(k===2?bedScale(u,v):1)
        dummy.updateMatrix()
        if(slope){
          dummy.matrix.elements[1]=slope.da
          dummy.matrix.elements[9]=slope.db
        }
        mesh.setMatrixAt(p,dummy.matrix)
        const finish=k===2?[0xffffff,0xffefd6,0xf3efff]:[0xffffff,0xe7dcd3,0xd9d2cb]
        mesh.setColorAt(p,tint.set(finish[seed%3]))
        statics++
        if(d<32**2){
          if(k===0)contact(u,v,yaw,1.16,.49,slope?.026:.007)
          if(k===1)contact(u,v,yaw,.385,.385)
          if(k===2)contact(u,v,yaw,1.052*bedScale(u,v),.656*bedScale(u,v))
          if(k!==1)garden.push({row,d,seed})
        }
      }
    }
    if(birds.length)batch(3)
    garden.sort((a,b)=>a.d-b.d)
    for(const {row,seed,d} of garden){
      const [k,u,v,yaw,,,length]=row
      if(k===0&&!length&&d<21**2)footfall16(u,v,yaw,seed,edges,contact)
      parkBorder16(row,nearby,seed,plant)
    }
    for(const mesh of batches)if(mesh){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      if(mesh===batches[4]){
        mesh.geometry.attributes.apron16.needsUpdate=true
        mesh.geometry.attributes.walk16.needsUpdate=true
      }
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      mesh.computeBoundingSphere()
    }
  }
  function update(x,z,t=0){
    if(disposed)return 0
    if((x-lastX)**2+(z-lastZ)**2>=16)refresh(x,z)
    return statics+(birds.length?animate(batches[3],birds,x,z,t):0)
  }
  update.dispose=()=>{
    if(disposed)return
    disposed=true
    for(const mesh of batches)if(mesh){
      scene.remove(mesh);mesh.geometry.dispose();mesh.dispose()
    }
    paint.dispose();plumage.dispose();stone.map.dispose();stone.dispose();leaves.dispose();ambient.dispose()
  }
  return update
}

const seedFor=(u,v)=>Math.abs(Math.round(99*u+21*v))
const bedScale=(u,v)=>.82+.06*(seedFor(u,v)%4)
const margin=.2

// Test the whole step, not just its destination. A spawn inside a fixture
// must be able to leave it. Other fixtures still block that step.
function hits(x,z,X,Z,k,u,v,yaw,size,roundBed=false){
  if(k===3||u<Math.min(x,X)-1.4||u>Math.max(x,X)+1.4||
      v<Math.min(z,Z)-1.4||v>Math.max(z,Z)+1.4)return false
  if(k===1||roundBed){
    const r=(roundBed?.779:.244)*size+margin,dx=X-x,dz=Z-z
    if((x-u)**2+(z-v)**2<r*r)return false
    const t=T.MathUtils.clamp(((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz||1),0,1)
    return (x+t*dx-u)**2+(z+t*dz-v)**2<r*r
  }
  // Inverse of the mesh's Y rotation. Back rail extends behind the seat.
  const c=cos(yaw),s=sin(yaw)
  const a=c*(x-u)-s*(z-v),b=s*(x-u)+c*(z-v)
  const da=c*(X-x)-s*(Z-z),db=s*(X-x)+c*(Z-z)
  const w=(k===0?.945:.831)*size+margin
  const rear=(k===0?.39:.503)*size+margin,front=(k===0?.266:.503)*size+margin
  if(Math.abs(a)<w&&b>-rear&&b<front)return false
  let enter=0,exit=1
  for(const [start,delta,lo,hi] of [[a,da,-w,w],[b,db,-rear,front]]){
    if(Math.abs(delta)<1e-10){
      if(start<=lo||start>=hi)return false
    }else{
      const t=(lo-start)/delta,r=(hi-start)/delta
      enter=Math.max(enter,Math.min(t,r))
      exit=Math.min(exit,Math.max(t,r))
      if(enter>=exit)return false
    }
  }
  return true
}

export function blocksPark(x,z,X,Z){
  const tile=t=>Math.floor(t/inventory.cell)
  for(let i=tile(Math.min(x,X)-1.4);i<=tile(Math.max(x,X)+1.4);i++)
    for(let j=tile(Math.min(z,Z)-1.4);j<=tile(Math.max(z,Z)+1.4);j++){
      const rows=inventory.tiles[i+','+j]
      if(!rows)continue
      for(const [k,u,v,yaw] of rows)
        if(hits(x,z,X,Z,k,u,v,yaw,k===2?bedScale(u,v):1))return true
    }
  for(const site of gardenSites){
    const [a,b]=site.center
    if(a<Math.min(x,X)-32||a>Math.max(x,X)+32||b<Math.min(z,Z)-32||b>Math.max(z,Z)+32)continue
    for(let k=0;k<3;k++)for(const [u,v,yaw,size=1] of site[names[k]])
      if(hits(x,z,X,Z,k,u,v,yaw,size,k===2))return true
  }
  return false
}
