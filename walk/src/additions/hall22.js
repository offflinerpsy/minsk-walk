import * as T from 'three'

// Garden wing, in metres. Local +Z points out of each wall. Dimensions
// of the mouldings are estimates from Gruszecki, DBatura and Vedenei.
const sides=[-1,1]
const plane=new T.PlaneGeometry()

function panels(rows){
  const pos=[],indices=[]
  for(const row of rows){
    const start=pos.length/3
    for(const vertex of row)pos.push(...vertex)
    for(let i=2;i<row.length;i++)indices.push(start,start+i-1,start+i)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function shell(...faces){
  const g=new T.BoxGeometry()
  const original=g.index.array
  g.setIndex(faces.flatMap(i=>Array.from(original.slice(g.groups[i].start,g.groups[i].start+6))))
  g.clearGroups()
  return g
}
const post=shell(0,1,4),shelf=shell(0,1,2,4),overhang=shell(0,1,3,4)
const ledge=shell(0,1,2,3,4)
const cream=0xf3efe4,grey=0xb4ab9a

function halfProfile(rows){
  const arcs=rows.map(([r,y])=>Array.from({length:6},(_,i)=>{
    const a=Math.PI*i/5
    return [Math.cos(a)*r,y,Math.sin(a)*r*.69]
  }))
  const pieces=[],bead=[]
  for(let i=1;i<arcs.length;i++)for(let j=0;j<5;j++){
    const a=arcs[i-1],b=arcs[i]
    const target=(i===5||i===10)?bead:pieces
    target.push([a[j],b[j],b[j+1],a[j+1]])
  }
  pieces.push(arcs.at(-1).slice().reverse())
  return [panels(pieces),panels(bead)]
}

const [bowl,rings]=halfProfile([
  [.308,1.124],[.307,1.188],[.217,1.237],[.193,1.322],
  [.167,1.459],[.24,1.478],[.223,1.547],[.299,1.629],
  [.36,1.85],[.377,1.905],[.377,1.955]
])

function crown(garden){
  const path=garden?
    [[-.427,2.227],[-.36,2.382],[-.212,2.473],[0,2.504],[.212,2.473],[.36,2.382],[.427,2.227]]:
    [[-.427,2.227],[-.285,2.35],[-.091,2.564],[0,2.624],[.091,2.564],[.285,2.35],[.427,2.227]]
  const rim=[],bands=[],top=[]
  for(let i=0;i<path.length;i++){
    const [x,y]=path[i],l=2.212-.087*(1-Math.abs(x)/.427)
    rim.push([x,Math.max(y,l+.078),-.165])
    bands.push([x,l,.034])
    top.push([x,l+.072,.024])
  }
  const faces=[]
  for(let i=1;i<path.length;i++){
    faces.push([top[i-1],top[i],rim[i],rim[i-1]])
    faces.push([bands[i-1],bands[i],top[i],top[i-1]])
    faces.push([bands[i],bands[i-1],[bands[i-1][0],bands[i-1][1],-.165],[bands[i][0],bands[i][1],-.165]])
  }
  for(const i of [0,path.length-1]){
    const side=[bands[i],top[i],rim[i],[bands[i][0],bands[i][1],-.165]]
    faces.push(i?side.reverse():side)
  }
  return panels(faces)
}
const round=crown(true),pointed=crown(false)
export function hall22({mesh,mark,chalk}){
  function vase(g,scale,garden){
    mesh(g,post,0xd5cebf,0,.997,-.053,.78*scale,.195,.224).name='urn-block'
    mesh(g,shelf,chalk,0,1.101,-.033,.857*scale,.062,.263).name='urn-ledge'
    mesh(g,bowl,chalk,0,0,-.164,scale,1,1).name='hall-urn-relief'
    mesh(g,garden?round:pointed,cream,0,0,0,scale).name=garden?'garden-lid':'return-lid'
    mesh(g,rings,0xd5cec0,0,0,-.164,scale).name='urn-rings'
  }
  function arch(g,outline,w,y,h,name,depth){
    const oak=name==='hall-portal'||name==='hall-arched-light'
    const step=oak ? .039 : .024
    const joint=oak?depth-.046:.018
    const a=[],b=[],c=[]
    const centre=y+h-w/2
    for(const [i,p] of outline.entries()){
      const factor=1-2*step/w
      a.push([p.x,p.y,0])
      b.push([p.x*factor,i<2?p.y:centre+(p.y-centre)*factor,-joint])
      c.push([p.x*factor,i<2?p.y:centre+(p.y-centre)*factor,-depth])
    }
    const outer=[],inner=[]
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length
      outer.push([a[j],a[k],b[k],b[j]])
      inner.push([b[j],b[k],c[k],c[j]])
    }
    mesh(g,panels(outer),oak?0xe6dfd1:chalk,0,0,0).name='hall-arch-return'
    mesh(g,panels(inner),oak?0x48291d:0xddd7cc,0,0,0).name=oak?'oak-lining':'niche-lining'
    if(w<1.1 && !oak){
      for(const s of sides)for(let i=0;i<4;i++){
        mark(g,0xbab4a7,s*(w/2+.079),1.07+.35*i,.003,.157,.012)
      }
    }
    if(name==='hall-portal'){
      for(const s of sides)mesh(g,plane,grey,s*(w/2+.045),centre+.164,.004,.132,.031).name='door-impost'
    }
  }
  function darkFrame(g){
    for(const s of sides)mesh(g,plane,0x4b4842,s*.443,1.634,-.157,.032,1.411).name='insert-side'
    mesh(g,plane,0xaaa699,0,2.36,-.155,.948,.043).name='insert-head'
    mesh(g,plane,0x4c4742,0,.933,-.157,.915,.043).name='insert-sill'
  }
  function steps(parent,x){
    for(let j=0;j<3;j++){
      const w=2.08-.112*j,d=1.088-.249*j,h=.156*j
      const bottom=j?h-.014:-.042,top=h+.126
      mesh(parent,post,0x8e877d,x,(bottom+top)/2,d/2-.08,w,top-bottom,d+.16).name='stair-riser'
      mesh(parent,ledge,0xb5afa4,x,h+.136,d/2-.078,w+.051,.04,d+.221).name='stair-tread'
      mesh(parent,plane,0x675e54,x,h+.104,d+.002,w,.024).name='stair-drip'
      mesh(parent,plane,0xd3cabd,x,h+.148,d+.034,w+.051,.012).name='stair-edge'
    }
  }
  function plinth(g,x,w){
    mesh(g,post,0x9d968b,x,.2845,.026,w,.653,.154).name='granite-plinth'
    mesh(g,ledge,0xdfd7c8,x,.657,.055,w+(w>20 ? .089 : 0),.096,.185).name='plinth-cap'
    mesh(g,plane,0x645b50,x,.596,.105,w,.026).name='plinth-drip'
    for(let i=1,n=Math.round(w/1.54);i<n;i++){
      mesh(g,plane,0x716a60,x+w*(i/n-.5),.2725,.106,.009,.629).name='plinth-joint'
    }
  }
  function pilaster(g,x,w,bone){
    mesh(g,post,bone,x,2.018,.055,w,2.518,.12).name='pilaster'
    mesh(g,shelf,chalk,x,.76,.084,w+.065,.116,.18).name='pilaster-base'
    mesh(g,overhang,chalk,x,3.28,.084,w+.065,.116,.18).name='pilaster-cap'
    mark(g,0xb1aa9c,x,3.212,.12,w+.045,.019)
  }
  return {arch,vase,darkFrame,steps,plinth,pilaster}
}

export function wingRoof22(rear,{mesh,box}){
  const z0=-.14,z1=6.7,hood=5.94,rim=10.545,ridge=9.785
  const low=4.225,high=4.543
  const skin=[],ribs=[]
  function pitch(a,b,c,d,n){
    skin.push([a,b,c,d])
    for(let j=1;j<n;j++){
      const f=j/n,half=.015/Math.hypot(b[0]-a[0],b[2]-a[2])
      const join=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+.008,p[2]+(q[2]-p[2])*t]
      ribs.push([join(a,b,f-half),join(a,b,f+half),join(d,c,f+half),join(d,c,f-half)])
    }
  }
  pitch([-rim,low,z1],[rim,low,z1],[ridge,high,hood],[-ridge,high,hood],27)
  for(const s of sides){
    const edge=[[rim*s,low,z1],[rim*s,low,z0],[ridge*s,high,z0],[ridge*s,high,hood]]
    pitch(...(s>0?edge:edge.reverse()),9)
    const hip=[[s*(rim-.024),low+.008,z1],[s*rim,low+.008,z1-.024],
      [s*ridge,high+.008,hood-.024],[s*(ridge-.024),high+.008,hood]]
    ribs.push(s>0?hip:hip.reverse())
  }
  skin.push([[-ridge,high,hood],[ridge,high,hood],[ridge,high,z0],[-ridge,high,z0]])
  mesh(rear,panels(skin),0x445f4f,0,0,0).name='annex-hip'
  mesh(rear,panels(ribs),0x273b33,0,0,0).name='annex-seams'
  box(rear,0x2e3c35,0,4.204,3.272,21.09,.046,6.86).name='annex-eave'
  const rows=[]
  for(let i=-13;i<=13;i++){
    const x=i*.771
    rows.push([[x-.046,3.742,6.54],[x+.046,3.742,6.54],[x+.046,3.986,6.54],[x-.046,3.986,6.54]])
  }
  for(const s of sides)for(let i=0;i<9;i++){
    const z=.201+i*.768,x=s*10.346
    const row=[[x,3.742,z+.046],[x,3.742,z-.046],[x,3.986,z-.046],[x,3.986,z+.046]]
    rows.push(s>0?row:row.reverse())
  }
  mesh(rear,panels(rows),0xc3bdae,0,0,0).name='annex-frieze'
}

// Only after placement is the ground slope known. The freestanding
// architectural model keeps its original datum. Extend just the buried
// lower edges; door thresholds, coping and visible tread heights stay put.
export function seatHall22(model,ground){
  const p=new T.Vector3()
  model.updateMatrixWorld(true)
  const datum=model.getWorldPosition(p).y
  model.getObjectByName('hall-rear').traverse(m=>{
    if(m.name!=='granite-plinth'&&m.name!=='plinth-joint'&&
      !(m.name==='stair-riser'&&m.position.y<.12))return
    let bottom=-.042
    const n=Math.ceil(m.scale.x/1.5)
    for(let i=0;i<=n;i++){
      p.set(i/n-.5,0,.5).applyMatrix4(m.matrixWorld)
      bottom=Math.min(bottom,ground(p.x,p.z)-datum-.035)
    }
    const top=m.position.y+m.scale.y/2
    m.scale.y=top-bottom
    m.position.y=(top+bottom)/2
    m.updateMatrixWorld()
  })
}
