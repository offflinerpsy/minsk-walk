import * as T from 'three'
import { finishCasting } from './kupala-casting.js'

// Estimated from the approaches in docs/fountain20.md. X runs along the
// ledge. Positive Z points from the pool centre towards the near rim.
export const wreathSite = { yaw:-52*Math.PI/180, offset:6.31 }
const tau=Math.PI*2
export const sectorCentre=Math.PI/2-wreathSite.yaw
export const halfGap=.244
// Two small vertical jets are distinguishable beyond the central plume in
// Semenova's frame. Their relative depth is not recoverable from one view.
export const smallJets=[[-2.34,-3.66,.98],[2.39,-3.41,.57]]
const bronze=0x626259, dark=0x41493f, edge=0x827c67
const vec=(x,y,z)=>new T.Vector3(x,y,z)

// A single indexed casting. Transport an elliptical cross section along
// each arm, lock of hair or fold, including the flattened tips of the hands.
function foundry(){
  const positions=[], colors=[], index=[]
  function vertex(v,c,level){
    positions.push(v.x,v.y,v.z)
    const shade=level*(.69+.31*T.MathUtils.smoothstep(v.y,0,1.45))
    colors.push(c.r*shade,c.g*shade,c.b*shade)
  }
  function sweep(rows,paint=bronze,n=12,ridges=0){
    const points=rows.map(([x,y,z])=>vec(x,y,z)),color=new T.Color(paint)
    let u=vec(1,0,0)
    for(let i=0;i<rows.length;i++){
      const p=points[i],t=points[Math.min(i+1,rows.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      if(Math.abs(t.dot(u))>.98)u=Math.abs(t.z)<.85?vec(0,0,1):vec(0,1,0)
      u.addScaledVector(t,-u.dot(t)).normalize()
      const v=t.clone().cross(u),base=positions.length/3
      const [,,,w,d=w]=rows[i]
      for(let j=0;j<n;j++){
        const a=tau*j/n, groove=ridges?Math.cos(ridges*a+i*.19):0
        const h=1+.056*groove
        vertex(p.clone().addScaledVector(u,Math.cos(a)*w*h).addScaledVector(v,Math.sin(a)*d*h),color,1+.19*groove)
        const a0=base+j,b0=base+(j+1)%n
        if(i)index.push(a0-n,b0-n,a0,b0-n,b0,a0)
      }
      if(i===0||i===rows.length-1){
        vertex(p,color,1)
        for(let j=0;j<n;j++){
          const a=base+j,b=base+(j+1)%n
          if(i)index.push(a,b,base+n)
          else index.push(b,a,base+n)
        }
      }
    }
  }
  function wreath(x,y,z,r,tilt){
    const base=positions.length/3, c=new T.Color(edge),n=64,k=8
    for(let i=0;i<n;i++)for(let j=0;j<k;j++){
      const a=tau*i/n,b=tau*j/k,leaf=Math.sin(15*a+2*b)
      const d=r*(.151+.033*leaf),arm=r+d*Math.cos(b),h=d*Math.sin(b)
      const u=arm*Math.cos(a),v=arm*Math.sin(a)
      vertex(vec(x+u,y+h*Math.cos(tilt)-v*Math.sin(tilt),z+v*Math.cos(tilt)+h*Math.sin(tilt)),c,.78+.28*leaf)
      const a0=base+k*i,b0=base+k*((i+1)%n),l=(j+1)%k
      index.push(a0+j,a0+l,b0+j,a0+l,b0+l,b0+j)
    }
  }
  function finish(name,roughness,metalness){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(index)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}))
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
  return {sweep,wreath,finish}
}

function head({sweep},x,y,z,angle,pitch){
  // A broad brow, tapered jaw and parting. No portrait texture.
  const turn=new T.Euler(pitch,angle,0,'YXZ')
  function form(rows,c,n,ridges){
    sweep(rows.map(([a,b,d,...s])=>[...vec(a,b,d).applyEuler(turn).add(vec(x,y,z)).toArray(),...s]),c,n,ridges)
  }
  form([[0,-.199,-.065,.046,.061],[0,-.16,-.043,.102,.104],[0,-.08,-.016,.145,.146],
    [0,.012,-.003,.155,.16],[0,.093,.008,.151,.158],[0,.163,.018,.12,.13],[0,.204,.022,.055,.075]],bronze,20)
  form([[0,-.078,-.162,.028,.025],[0,-.055,-.18,.031,.036],[0,.042,-.154,.017,.014]],edge,8)
  for(const s of [-1,1]){
    form([[s*.027,.001,-.166,.009],[s*.067,.005,-.152,.014],[s*.11,-.005,-.118,.007]],dark,8)
    form([[s*.012,.034,-.158,.012],[s*.069,.037,-.15,.018],[s*.121,.019,-.11,.009]],edge,8)
    form([[s*.015,.171,-.102,.026],[s*.081,.146,-.092,.048],[s*.14,.074,-.024,.038],
      [s*.143,-.008,.062,.055],[s*.07,-.082,.154,.055],[0,-.1,.177,.033]],dark,12,5)
  }
  form([[-.044,-.112,-.149,.005],[0,-.115,-.16,.012],[.044,-.112,-.149,.005]],dark,8)
  form([[0,-.12,.118,.098,.078],[0,.017,.103,.168,.114],[0,.117,.067,.172,.141],
    [0,.177,.024,.141,.141],[0,.205,.015,.105,.109],[0,.223,.015,.04,.04]],dark,24,9)
}

function lifted(f){
  const {sweep,wreath}=f
  sweep([[.48,.508,.11,.25,.23],[.49,.7,.11,.326,.29],[.48,.94,.065,.285,.232],
    [.47,1.24,.038,.194,.163],[.47,1.56,.018,.226,.177],[.46,1.77,-.021,.286,.205],
    [.46,1.95,-.005,.334,.158],[.46,2.025,-.002,.22,.14],[.46,2.08,-.021,.111,.112]],bronze,24,8)
  sweep([[.46,1.99,-.016,.136],[.46,2.14,-.031,.102],[.444,2.25,-.052,.114]])
  head(f,.441,2.302,-.076,.54,-.095)
  sweep([[.52,2.29,.076,.084],[.593,2.16,.174,.106],[.684,2.04,.228,.107],[.76,1.91,.247,.014]],dark,16,7)
  // Bent knees point across the stone. Feet return behind the seated figure.
  sweep([[.42,.714,.066,.223],[.69,.796,-.17,.199],[1.035,.938,-.29,.156],
    [1.133,.941,-.25,.135],[1.084,.849,-.09,.134],[.933,.689,.242,.111],[.82,.59,.502,.074],
    [.82,.546,.652,.071],[.813,.466,.716,.068],[.754,.402,.757,.042],[.708,.393,.757,.022]],bronze,16,5)
  sweep([[.399,.733,.157,.216],[.721,.776,.224,.19],[1.078,.764,.132,.153],[1.12,.72,.197,.126],
    [.92,.671,.383,.124],[.708,.63,.504,.099],[.475,.64,.565,.068],[.364,.636,.609,.061],[.288,.583,.726,.045],[.252,.554,.778,.026]],bronze,16,5)
  for(const s of [-1,1]){
    sweep([[.46+s*.21,1.94,-.026,.104],[.46+s*.325,2.009,-.089,.112],
      [.46+s*.447,2.201,-.268,.085],[.46+s*.462,2.254,-.295,.083],[.46+s*.452,2.31,-.302,.078],
      [.46+s*.419,2.455,-.287,.083],[.46+s*.326,2.749,-.287,.055],
      [.46+s*.29,2.837,-.264,.068,.061],[.46+s*.257,2.90,-.25,.045,.066],
      [.46+s*.219,2.917,-.224,.021,.04]],bronze)
    for(let digit=0;digit<4;digit++){
      const z=-.287+digit*.024
      sweep([[.46+s*.293,2.873,z,.018],[.46+s*.262,2.912,z,.017],[.46+s*.225,2.919,z,.013],[.46+s*.209,2.891,z,.009]],edge,6)
    }
  }
  wreath(.46,2.868,-.257,.278,.43)
}

function leaning(f){
  const {sweep,wreath}=f
  sweep([[-.34,.632,.172,.207,.205],[-.361,.781,.037,.306,.269],[-.395,.947,-.211,.239,.211],
    [-.429,1.101,-.52,.202,.181],[-.47,1.368,-.842,.239,.18],[-.491,1.474,-1.008,.29,.217],
    [-.491,1.556,-1.164,.336,.146],[-.49,1.603,-1.259,.167,.124]],bronze,24,8)
  sweep([[-.48,1.54,-1.12,.147],[-.49,1.658,-1.287,.109],[-.49,1.78,-1.348,.124]])
  head(f,-.49,1.855,-1.399,-.25,-.52)
  // Broad, folded locks stream towards the raised wreath.
  for(const s of [-1,1])sweep([[-.491+s*.08,1.91,-1.27,.091],[-.47+s*.136,1.806,-1.102,.123,.087],
    [-.423+s*.179,1.801,-.88,.131,.067],[-.405+s*.211,1.869,-.666,.12,.064],
    [-.442+s*.236,1.888,-.487,.112,.053],[-.48+s*.252,1.848,-.29,.035,.024]],dark,18,7)
  sweep([[-.397,.827,-.03,.204],[-.536,.845,.265,.169],[-.647,.804,.62,.13],[-.696,.747,.805,.129],
    [-.748,.682,1.02,.118],[-.77,.574,1.231,.094],[-.778,.496,1.356,.061],[-.781,.461,1.408,.072,.059],[-.785,.427,1.464,.083,.069],[-.784,.344,1.558,.073,.055],[-.786,.317,1.625,.039,.024]],bronze,16,4)
  sweep([[-.264,.754,.027,.18],[-.134,.743,.302,.163],[-.038,.703,.498,.147],[-.141,.643,.559,.117],
    [-.313,.616,.497,.096],[-.52,.585,.389,.061]],bronze,12,4)
  for(const s of [-1,1]){
    sweep([[-.49+s*.242,1.535,-1.115,.121],[-.49+s*.332,1.488,-1.196,.112],
      [-.49+s*.38,1.278,-1.243,.09],[-.49+s*.384,1.043,-1.326,.074],
      [-.49+s*.374,.928,-1.395,.073],[-.49+s*.306,.691,-1.588,.048],
      [-.49+s*.279,.593,-1.656,.057,.062],[-.49+s*.245,.55,-1.687,.051,.044],
      [-.49+s*.202,.576,-1.715,.019,.037]])
    for(let digit=0;digit<4;digit++){
      const z=-1.727+digit*.023
      sweep([[-.49+s*.259,.558,z,.017],[-.49+s*.223,.551,z,.016],[-.49+s*.195,.58,z,.011]],edge,6)
    }
  }
  wreath(-.49,.603,-1.689,.26,-.22)
}

export function fountain20(){
  const group=new T.Group()
  group.name='kupala-wreath'
  group.rotation.y=wreathSite.yaw
  group.position.set(0,0,wreathSite.offset).applyAxisAngle(vec(0,1,0),wreathSite.yaw)
  const f=foundry()
  lifted(f)
  leaning(f)
  // Low leaf rings on the surface, as seen from the side of the pool.
  for(const [x,z] of [[-1.68,-.1],[-.82,-2.366],[.07,-2.315],[1.607,-.425]]){
    f.sweep([[x,-.093,z,.035],[x,-.017,z,.036],[x+.225,.031,z,.032]],dark,8)
    f.wreath(x,.061,z,.239,0)
  }
  for(const [x,z] of smallJets){
    const v=z-wreathSite.offset
    f.sweep([[x,-.054,v,.043],[x,.045,v,.037]],dark,8)
    f.wreath(x,.035,v,.225,0)
  }
  const metal=f.finish('kupala-wreath-bronze',.42,.32)
  finishCasting(metal.material,false)
  metal.material.roughness=.413
  group.add(plinth(),metal)
  return group
}

// Two stepped granite blocks. A chipped perimeter and hard facets retain
// a distinct stone profile where the waterline cuts the base.
function plinth(){
  const pos=[],color=[]
  const outline=[[-1,-.86],[-.92,-1],[-.52,-.989],[-.14,-1],[.45,-.955],[.92,-1],[1,-.81],
    [.979,-.345],[1,.025],[.96,.765],[.89,.936],[.433,.983],[-.16,1],[-.829,.977],[-.973,.906],[-1,.215],[-.963,-.383]]
  function tri(a,b,c,shade){
    for(const p of [a,b,c]){
      pos.push(...p)
      const tone=new T.Color(0x79675c).multiplyScalar(shade*(.44+.56*T.MathUtils.smoothstep(p[1],0,.221)))
      color.push(tone.r,tone.g,tone.b)
    }
  }
  function block(cx,cz,w,d,top){
    const levels=[[-.17,1.04],[.11,1],[top-.074,.981],[top,.916]]
    let prev
    for(const [y,k] of levels){
      const ring=outline.map(([x,z])=>[cx+x*w*k,y,cz+z*d*k])
      for(let j=0;j<ring.length;j++){
        const i=(j+1)%ring.length
        if(prev){
          tri(prev[j],ring[j],ring[i],.82+.165*Math.sin(j*18.6))
          tri(prev[j],ring[i],prev[i],.8+.178*Math.sin(j*15.6))
        }
        if(y===top)tri([cx,top,cz],ring[i],ring[j],.846)
      }
      prev=ring
    }
  }
  block(-.499,.002,.644,.682,.57)
  block(.727,.021,.58,.61,.574)
  block(-.567,-.761,.55,.219,.134)
  block(.536,-.69,.441,.183,.109)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.79}))
  finishCasting(mesh.material,true)
  mesh.material.color.setHex(0xeee2d9)
  mesh.name='kupala-wreath-stone'
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
