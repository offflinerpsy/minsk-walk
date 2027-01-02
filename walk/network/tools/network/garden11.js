import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {roadHeight} from '../../../src/curbs.js'

// Scenic placements only. Keep this small list independent of route topology.
// Coordinates are metres in world X/Z, yaw about +Y, optional scale.
const courtyard={
  center:[5740,-2892],
  bench:[[5742.15,-2891.12,.439],[5738.4,-2897.58,3.581],[5724,-2893.8,.439]],
  bin:[[5740.66,-2890.44,.439],[5739.83,-2898.24,.439],[5722.6,-2893.15,.439]],
  bed:[[5744.48,-2892.77,.1],[5738.48,-2890.1,2,.91],[5742.92,-2895.02,3,.8],
    [5734.8,-2890.46,1.3,1.14],[5744.12,-2887.5,1,.85],[5733.73,-2899.83,.6]],
  birds:[[5743.4,-2889.56],[5744.06,-2889.7],[5743.78,-2889.06],
    [5744.68,-2890.53],[5742.63,-2889.1],[5739.15,-2893.49],[5738.36,-2893.88]]
}
const square={
  center:[-58.54,382.75],
  bench:[[-40.92,394.9,3.601]],
  bin:[[-39.55,394.22,3.601]],
  bed:[[-36.39,391.96,.8,.84],[-80.79,395.24,2,.86]],
  birds:[[-75.02,377.2],[-75.68,377.81],[-75.05,378.24],[-76.21,378.87],[-75.39,379.51],
    [-78.96,391.09],[-78.26,390.49],[-78.56,391.92],[-79.12,392.6],
    [-39.98,390.68],[-40.25,391.39],[-39.36,391.24],[-39.07,390.54]]
}
export const gardenSites=[courtyard,square]
const {sin,cos,PI,hypot}=Math

// Bake the component colours into a single indexed prototype per fixture.
export function fixture(kind){
  const parts=[],tint=new T.Color()
  function add(geo,color,x,y,z,pitch=0,yaw=0){
    geo.rotateX(pitch).rotateY(yaw).translate(x,y,z)
    const count=geo.attributes.position.count,rgb=new Float32Array(3*count)
    tint.set(color)
    for(let i=0;i<count;i++)tint.toArray(rgb,3*i)
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(geo)
  }
  const box=(color,x,y,z,w,h,d,pitch,yaw)=>add(new T.BoxGeometry(w,h,d),color,x,y,z,pitch,yaw)
  const drum=(color,y,r,h,base=r)=>add(new T.CylinderGeometry(r,base,h,20),color,0,y,0)
  const iron=0x34373a,oak=0xb6723f
  if(kind==='bench'){
    for(let i=-2;i<=2;i++)box(i%2?oak:0x9b5534,0,.464,i*.103,1.89,.046,.091)
    for(let i=0;i<4;i++)
      box(i%2?0xc98149:oak,0,.6+i*.109,-.236-i*.022,1.89,.094,.047,-.2)
    for(const s of [-1,1]){
      const x=s*.71
      box(iron,x,.41,0,.054,.071,.532)
      box(iron,x,.663,-.3,.052,.618,.054,-.2)
      box(iron,x,.047,0,.088,.094,.529)
      box(iron,x,.553,.184,.044,.245,.044)
      box(iron,x,.675,-.018,.067,.039,.452)
      for(const j of [-1,1])box(iron,x,.205,.2*j,.057,.446,.062,-.094*j)
      for(let i=0;i<4;i++)box(iron,x,.603+i*.109,-.21-i*.022,.018,.018,.012)
    }
    box(iron,0,.317,0,1.44,.042,.048)
  }else if(kind==='bin'){
    drum(iron,.05,.199,.128)
    drum(0x242829,.376,.19,.6)
    for(let i=0;i<16;i++){
      const a=i*PI/8
      box(i%3?0x915234:oak,.189*sin(a),.373,.189*cos(a),.061,.538,.024,0,a)
    }
    for(const y of [.144,.6,.676])drum(iron,y,.209,.034)
    drum(0x14181c,.696,.167,.012)
    for(const s of [-1,1])box(iron,s*.195,.758,0,.022,.2,.037)
    drum(iron,.877,.148,.079,.244)
  }else{
    drum(0x8f8579,.083,.752,.246,.72)
    drum(0xc6b7a3,.217,.779,.059)
    drum(0x50372d,.251,.698,.025)
    for(let i=0;i<22;i++){
      const a=i*PI/11
      box(0x756b64,.751*sin(a),.125,.751*cos(a),.009,.153,.008,0,a)
    }
    const flower=[0xe3395f,0xffbe35,0xfff5d7,0xaa4485,0xf76637]
    for(let i=0;i<58;i++){
      const a=i*2.39996,r=.619*Math.sqrt(i/57),x=r*sin(a),z=r*cos(a)
      const y=.493-.182*r+.035*sin(i*31)
      add(new T.SphereGeometry(1,4,3).scale(.139,.114,.143),i%2?0x4d752d:0x739540,x,y-.087,z)
      const k=(i<9?1:i<26?0:i%3?2:3)
      for(let j=0;j<2;j++){
        const b=a+j*PI
        add(new T.SphereGeometry(1,4,3).scale(.077,.056,.067),j&&i%5===0?flower[4]:flower[k],
          x+.049*sin(b),y+.023*j,z+.049*cos(b),.21,b)
      }
    }
  }
  const geometry=mergeGeometries(parts)
  for(const g of parts)g.dispose()
  return geometry
}

// Share the original articulated birds across independent streaming layers.
// Optional seed keeps a bird's gait stable when nearby flocks enter or leave.
export function createForagers(floor){
  const dummy=new T.Object3D(),color=new T.Color(),origin=new T.Object3D(),matrix=new T.Matrix4()
  let pigeons
  let count=0
  function feather(tint,x,y,z,w,h,l,pitch=0,yaw=0){
    dummy.position.set(x,y,z)
    dummy.scale.set(w,h,l)
    dummy.rotation.set(pitch,yaw,0)
    dummy.updateMatrix()
    pigeons.setMatrixAt(count,matrix.multiplyMatrices(origin.matrix,dummy.matrix))
    pigeons.setColorAt(count++,color.set(tint))
  }
  return (mesh,birds,x,z,t)=>{
    pigeons=mesh
    count=0
    let i=0
    for(const [u,v,seed] of birds){
      i++
      const f=(seed??i)*2.39996
      if((u-x)**2+(v-z)**2>42*42)continue
      const a=t*(.68+.12*sin(f))+f
      // Small foraging loops. A passing eye steers each bird away from the walker.
      const near=T.MathUtils.smoothstep(hypot(u-x,v-z),.24,1.78)
      const away=Math.atan2(u-x,v-z)
      const dx=u+.23*sin(a)+(.9-.9*near)*sin(away)
      const dz=v+.16*sin(2*a)+(.9-.9*near)*cos(away)
      const gait=sin(9*t+f),peck=Math.max(0,cos(t*3.47+f))**5
      origin.position.set(dx,floor(dx,dz)+.006,dz)
      origin.rotation.y=Math.atan2(.23*cos(a),.32*cos(2*a))
      origin.scale.setScalar(1.06+.09*sin(f))
      origin.updateMatrix()
      feather((seed??i)%3?0x949eae:0xc8c9cb,0,.128,-.004,.081,.079,.139,-.14)
      feather(0x394453,0,.115,-.15,.061,.014,.081,-.14)
      feather(0x55516f,0,.159,.07,.061,.066,.063,.36*peck)
      feather(0x33675f,0,.191-.054*peck,.086+.044*peck,.047,.067,.045,.68*peck)
      const h=.243+.01*gait-.136*peck,b=.097+.078*peck+.009*gait
      feather(0x505b6b,0,h,b,.046,.048,.053)
      feather(0x292831,0,h-.013-.038*peck,b+.058,.014,.012,.032,.21+peck)
      for(const s of [-1,1]){
        feather(0xfcaa44,s*.044,h+.004,b+.014,.005,.009,.009)
        feather((seed??i)%3?0x788695:0xacb4bc,s*.06,.132,-.033,.035,.061,.124,-.19)
        for(const j of [0,1])
          feather(0x343949,s*(.089-.006*j),.14,-.067-.03*j,.006,.047,.012,-.48)
        feather(0xb35950,s*.028,.046,.007*gait*s,.007,.049,.008,.34*gait*s)
      }
    }
    pigeons.count=count
    pigeons.visible=count>0
    if(count){
      pigeons.instanceMatrix.needsUpdate=true
      pigeons.instanceColor.needsUpdate=true
    }
    return count/16
  }
}

export function createGarden(scene,map,graphData,edges){
  // The graph is checked offline against these fixed sites, never decoded per frame.
  const floor=(x,z)=>roadHeight(x,z)+(edges?.height?.(x,z)??0)
  const dummy=new T.Object3D(),animate=createForagers(floor)
  const fixtures=new T.MeshLambertMaterial({vertexColors:true}),feathers=new T.MeshLambertMaterial()
  const geometry={}
  let active=null,meshes=[],pigeons,disposed=false
  function batch(name,count,material){
    geometry[name]??=name==='pigeons'?new T.SphereGeometry(1,7,5):fixture(name)
    const mesh=new T.InstancedMesh(geometry[name],material,count)
    mesh.name='Minsk garden '+name
    mesh.castShadow=mesh.receiveShadow=true
    scene.add(mesh)
    meshes.push(mesh)
    return mesh
  }
  function change(site){
    for(const m of meshes){scene.remove(m);m.dispose()}
    meshes=[];active=site
    if(!site)return
    for(const key of ['bench','bin','bed']){
      const rows=site[key],m=batch(key,rows.length,fixtures)
      rows.forEach(([x,z,angle,size=1],i)=>{
        dummy.position.set(x,floor(x,z),z)
        dummy.rotation.set(0,angle,0)
        dummy.scale.setScalar(size)
        dummy.updateMatrix()
        m.setMatrixAt(i,dummy.matrix)
      })
      m.computeBoundingSphere()
    }
    pigeons=batch('pigeons',site.birds.length*16,feathers)
    pigeons.instanceMatrix.setUsage(T.DynamicDrawUsage)
    pigeons.frustumCulled=false
  }

  function update(x,z,t=0){
    if(disposed)return 0
    const site=hypot(x-courtyard.center[0],z-courtyard.center[1])<105?courtyard:
      hypot(x-square.center[0],z-square.center[1])<121?square:null
    if(site!==active)change(site)
    if(!site)return 0
    animate(pigeons,site.birds,x,z,t)
    return meshes.length
  }
  update.dispose=()=>{
    if(disposed)return
    change(null);disposed=true
    for(const g of Object.values(geometry))g.dispose()
    fixtures.dispose();feathers.dispose()
  }
  return update
}
