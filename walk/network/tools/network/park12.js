import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {roadHeight} from '../../../src/curbs.js'
import {fixture,createForagers,gardenSites} from './garden11.js'
import inventory from '../../data/park12.json' with {type:'json'}

const {sin,cos,PI}=Math
const names=['bench','bin','bed','pigeons','paving']
const limits=[32,24,10,3,128]
const radii=[78,58,64,37]

// Low planted borders, rather than a duplicate of the round R11 flowerpots.
// Staggered brick courses, drifts of greenery and lobed trumpet flowers.
function border(){
  const parts=[],tint=new T.Color()
  function add(shape,color,x,y,z,tilt=0,yaw=0){
    shape.rotateX(tilt).rotateY(yaw).translate(x,y,z)
    const rgb=new Float32Array(shape.attributes.position.count*3)
    tint.set(color)
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i)
    shape.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(shape)
  }
  add(new T.BoxGeometry(1.57,.18,.82),0x52392b,0,.02,0)
  for(const s of [-1,1]){
    for(let i=0;i<7;i++)
      add(new T.BoxGeometry(.232,.183,.108),i%2?0x948e80:0xbcb4a4,.238*(i-3),.043,s*.449)
    for(let i=0;i<4;i++)
      add(new T.BoxGeometry(.108,.183,.193),i%2?0x948e80:0xbcb4a4,s*.777,.043,.198*(i-1.5))
  }
  for(let i=0;i<42;i++){
    const a=i*2.39996,x=(i%10-4.5)*.143+.024*sin(a),z=(Math.floor(i/10)-1.5)*.173
    const X=i<40?x:(i===40?-.27:.27),Z=i<40?z:0
    const y=.42+.124*cos(5*Z)+.072*cos(23*a)
    add(new T.SphereGeometry(1,5,3).scale(.168,.199,.153),i%3?0x52782d:0x8da83d,X,.239,Z,.15,a)
    add(new T.CylinderGeometry(.006,.009,y-.24,4,1,true),0x47742e,X,(y+.24)/2,Z)
    const petals=new T.CylinderGeometry(.105,.044,.091,10,1,false)
    const p=petals.attributes.position
    for(let j=0;j<p.count;j++){
      if(p.getY(j)<0||Math.hypot(p.getX(j),p.getZ(j))<.001)continue
      const lobe=cos(5*Math.atan2(p.getX(j),p.getZ(j)))
      p.setXYZ(j,p.getX(j)*(1+.19*lobe),p.getY(j)+.014*lobe,p.getZ(j)*(1+.19*lobe))
    }
    petals.computeVertexNormals()
    add(petals,Math.abs(Z)<.15?(X<0?0xff3f71:0xf31952):i%3?0xffdb37:0xffffec,
      X,y,Z,.51,a)
    add(new T.CylinderGeometry(.022,.032,.017,5),i%3?0xffe886:0xf19027,
      X+.024*sin(a),y+.047,Z+.024*cos(a))
  }
  const geometry=mergeGeometries(parts)
  for(const part of parts)part.dispose()
  return geometry
}

// One indexed module of sixteen pavers. Reuse for both halves of the seat
// apron and for one or two runs between the apron and the path.
function paving(){
  const blocks=[]
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const geo=new T.BoxGeometry(.241,.043,.241).translate((i-1.5)/4,-.0215,(j-1.5)/4)
    const color=new T.Color([0xb1a697,0xbeb2a1,0xb9ab9b,0xc2b7aa][(i*7+j*3+i*j)%4])
    const rgb=new Float32Array(3*geo.attributes.position.count)
    for(let k=0;k<rgb.length;k+=3)color.toArray(rgb,k)
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    blocks.push(geo)
  }
  const geometry=mergeGeometries(blocks)
  for(const g of blocks)g.dispose()
  return geometry
}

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
  const paint=new T.MeshLambertMaterial({vertexColors:true}),plumage=new T.MeshLambertMaterial()
  const batches=[],birds=[]
  let lastX=Infinity,lastZ=Infinity,statics=0,disposed=false
  function batch(k){
    if(batches[k])return batches[k]
    const shape=k===4?paving():k===3?new T.SphereGeometry(1,6,4):k===2?border():fixture(names[k])
    const m=new T.InstancedMesh(shape,k===3?plumage:paint,limits[k]*(k===3?5*16:1))
    m.name='Minsk park '+names[k]
    m.castShadow=k!==4;m.receiveShadow=true
    m.count=0
    if(k===3){
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      m.frustumCulled=false
    }
    scene.add(m)
    return batches[k]=m
  }
  const matrix=new T.Matrix4()
  function apron(x,y,z,yaw,length){
    const slope=incline(x,z,yaw,length)
    if(!slope)return null
    const {da,db}=slope,c=cos(yaw),s=sin(yaw),mesh=batch(4)
    function module(a,b,width,depth){
      matrix.set(c*width,0,s*depth,x+c*a+s*b,
        da*width,1,db*depth,y+.019+da*a+db*b,
        -s*width,0,c*depth,z-s*a+c*b,
        0,0,0,1)
      mesh.setMatrixAt(mesh.count++,matrix)
    }
    module(-.56,.045,1.12,1.15)
    module(.56,.045,1.12,1.15)
    const n=length>2.15?2:1,step=(length-.62)/n
    for(let i=0;i<n;i++)module(0,.62+step*(i+.5),1.32,step)
    return slope
  }
  function refresh(x,z){
    if(batches[4])batches[4].count=0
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
    for(let k=0;k<4;k++){
      const list=nearest[k]
      if(!list.length){
        if(batches[k])batches[k].visible=false
        continue
      }
      if(list.length>limits[k])list.sort((a,b)=>a.d-b.d)
      const mesh=batch(k)
      mesh.visible=true
      mesh.count=Math.min(list.length,limits[k])
      for(let p=0;p<mesh.count;p++){
        const [,u,v,yaw]=list[p].row
        const seed=seedFor(u,v)
        if(k===3){
          for(let q=0;q<3+seed%3;q++){
            const along=(q-1.5)*.58,across=.38*cos(2.4*q+seed)
            birds.push([u+along*sin(yaw)+across*cos(yaw),v+along*cos(yaw)-across*sin(yaw),seed+q])
          }
          continue
        }
        const height=floor(u,v),length=list[p].row[6]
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
        const finish=k===2?[0xffffff,0xffcfff,0xffe0ac]:[0xffffff,0xe7dcd3,0xd9d2cb]
        mesh.setColorAt(p,tint.set(finish[seed%3]))
      }
      if(k!==3){
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
        mesh.computeBoundingSphere()
        statics+=mesh.count
      }
    }
    const pads=batches[4]
    if(pads){
      pads.visible=pads.count>0
      if(pads.visible){
        pads.instanceMatrix.needsUpdate=true
        pads.computeBoundingSphere()
      }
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
    paint.dispose();plumage.dispose()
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
