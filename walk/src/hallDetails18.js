import * as T from 'three'

// Garden wing of Minsk City Hall. Local +X of the rear wall points towards
// the Gruszecki corner. The opposite return faces the carriage (DBatura).
export function gardenWing18(rear,{part,box,mesh,mark,cornice,bone,chalk,stone,pane}){
  const pi=Math.PI
  const plane=new T.PlaneGeometry()
  const face=(g,c,x,y,z,w,h,name)=>{
    const m=mesh(g,plane,c,x,y,z,w,h)
    if(name)m.name=name
    return m
  }
  const rect=(x,y,w,h)=>[[x-w/2,y],[x+w/2,y],[x+w/2,y+h],[x-w/2,y+h]].map(p=>new T.Vector2(...p))
  // Recesses are holes in the outer plaster. Each reveal is a strip facing
  // inwards, with a solid arched back to catch daylight and shadow.
  function skin(parent,width){
    const plaster=new T.Shape(rect(0,0,width,3.98))
    function opening(x,y,w,h,depth,tint,name){
      const g=part(parent,x)
      g.name=name
      const outline=rect(0,y,w,h)
      outline.length=2
      for(let j=0;j<=12;j++){
        const a=pi*j/12
        outline.push(new T.Vector2(w*.5*Math.cos(a),y+h-w*.5*(1-Math.sin(a))))
      }
      plaster.holes.push(new T.Path(outline.map(p=>new T.Vector2(p.x+x,p.y)).reverse()))
      const back=new T.ShapeGeometry(new T.Shape(outline))
      mesh(g,back,tint,0,0,-depth).name='hall-arch-back'
      const pos=[],indices=[]
      for(let i=0;i<outline.length;i++){
        const a=outline[i],b=outline[(i+1)%outline.length],k=pos.length/3
        pos.push(a.x,a.y,0,b.x,b.y,0,b.x,b.y,-depth,a.x,a.y,-depth)
        indices.push(k,k+1,k+2,k,k+2,k+3)
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setIndex(indices);geo.computeVertexNormals()
      mesh(g,geo,0xc5beaf,0,0,0).name='hall-arch-return'
      return g
    }
    function close(){
      mesh(parent,new T.ShapeGeometry(plaster),bone,0,0,0).name='wall-bay'
    }
    return {opening,close}
  }

  const profile=[
    [.325,0],[.325,.084],[.165,.138],[.156,.249],[.269,.33],[.353,.594],
    [.394,.638],[.394,.701],[.316,.738],[.28,.888],[.363,.93],[.352,.985],
    [.166,1.071],[.072,1.104],[.054,1.19],[0,1.217]
  ].map(([r,h])=>new T.Vector2(r,h))
  const urnBody=new T.LatheGeometry(profile,6,-pi/2,pi)
  function urn(wall,x,scale=1,inner=false){
    // Four corner reliefs. A fifth, between the doors, appears only at the east end.
    const g=wall.opening(x,.89,1.15*scale,2.03,.165,0xd3cbbb,inner?'hall-inner-urn':'hall-urn')
    box(g,0xc6bcab,0,1.036,-.053,.83*scale,.183,.224)
    box(g,chalk,0,1.153,-.027,.884*scale,.056,.283)
    mesh(g,urnBody,chalk,0,1.18,-.163,scale,1.18,.836).name='hall-urn-relief'
  }

  // Discard the buried back of these engaged pilasters. The shaft ends
  // inside the base and capital so it needs only front and cheek faces.
  const shaft=new T.BoxGeometry(),trim=new T.BoxGeometry()
  for(const [shape,hide] of [[shaft,[2,3,5]],[trim,[5]]]){
    const keep=shape.groups.filter((_,i)=>!hide.includes(i))
    shape.setIndex(keep.flatMap(({start,count})=>Array.from(shape.index.array.slice(start,start+count))))
    shape.clearGroups()
  }
  function pilaster(parent,x,w){
    mesh(parent,shaft,bone,x,2.018,.055,w,2.518,.12).name='pilaster'
    for(const y of [.76,3.28]){
      mesh(parent,trim,chalk,x,y,.084,w+.065,.116,.18)
      mark(parent,0xb1aa9c,x,y-.068,.12,w+.045,.019)
    }
  }

  // The double oak door is a continuous arch, without the projecting
  // horizontal surround of the main portico. Both leaves follow its curve.
  function doors(wall,parent,s){
    const x=-s*.715
    const main=wall.opening(x,.464,1.492,2.46,.159,0x573121,'hall-portal')
    face(main,0x38211c,0,1.69,-.146,.04,2.444,'oak-joint')
    for(const sign of [-1,1]){
      const mid=sign*.365
      face(main,0x71402a,mid,1.33,-.149,.673,1.695,'oak-leaf')
      for(const [h,span] of [[.721,.266],[1.195,.446],[1.795,.61]]){
        face(main,0x381f17,mid,h,-.14,.547,span,'door-recess')
        face(main,0x77462e,mid,h,-.131,.477,span-.059,'door-field-panel')
        mark(main,0xb08a62,mid,h-span/2+.024,-.127,.481,.022)
      }
      box(main,0x4b3520,sign*.079,1.423,-.107,.038,.204,.084)
      const arc=[new T.Vector2(sign*.068,2.24)]
      for(let j=0;j<7;j++){
        const a=.107+j*.226
        arc.push(new T.Vector2(sign*.644*Math.cos(a),2.178+.644*Math.sin(a)))
      }
      mesh(main,new T.ShapeGeometry(new T.Shape(arc)),0x75432b,0,0,-.143).name='oak-arch-panel'
    }
    mark(main,0x3a2119,0,2.153,-.132,1.47,.052)
    for(let j=0;j<3;j++){
      const w=2.08-.112*j,d=1.088-.249*j,h=.156*j
      box(parent,0x857e76,x,h+.055,d/2-.08,w,.173,d+.16).name='stair-riser'
      box(parent,0xaeaaa0,x,h+.139,d/2-.078,w+.035,.034,d+.207).name='stair-tread'
    }

    const narrow=wall.opening(s*2.432,.102,1.01,2.447,.162,pane,'hall-arched-light')
    for(const a of [-.46,0,.46])
      face(narrow,0x533321,a,1.065,-.124,.077,1.926,'mullion-oak')
    for(let j=0;j<=4;j++)
      face(narrow,0x673b29,0,.147+j*.469,-.118,.977,.112,'oak-light-rail')
    for(let j=1;j<6;j++){
      const a=j*pi/6
      mark(narrow,0x332720,.239*Math.cos(a),2.043+.239*Math.sin(a),-.119,.49,.026,a)
    }
    // Round projections above the two arches. Their function is uncertain.
    const boss=new T.SphereGeometry(.147,8,4,0,pi)
    for(const [u,y] of [[x,3.128],[s*2.432,2.827]])
      mesh(parent,boss,chalk,u,y,.008,1,1,.69).name='hall-roundel'
  }

  box(rear,bone,0,1.99,3.044,19.782,3.98,6.204)
  cornice(rear,0,4.11,3.15,20.42,6.51)
  box(rear,chalk,0,3.51,3.15,20.64,.14,6.79)
  box(rear,0x3c5346,0,4.33,3.24,21.09,.14,6.92).rotation.x=.05
  const garden=part(rear,0,6.385)
  const rearWall=skin(garden,20.24)
  box(garden,stone,0,.312,.025,20.35,.697,.154).name='base-course'
  for(const s of [-1,1]){
    urn(rearWall,s*8.58)
    for(const x of [2.3,6.42,7.26,9.83])pilaster(garden,s*x,.42)
    const annex=part(rear,s*10.12,3.1925,s*pi/2)
    annex.name=s>0?'hall-east-return':'hall-carriage-return'
    const wall=skin(annex,6.385)
    // From the garden towards the main block, both ends have a corner urn,
    // a high arched door, an inset bay and the narrow glazed opening.
    urn(wall,-s*2.363,.855)
    if(s>0)urn(wall,s*1.027,.842,true)
    else{
      const recess=wall.opening(-1.027,.872,1.014,2.045,.169,0xd5cfc4,'hall-dark-recess')
      face(recess,0x282a2a,0,1.634,-.161,.982,1.48,'hall-dark-insert')
    }
    doors(wall,annex,s)
    for(const x of [-3.057,-1.64,.233,1.728,3.061])pilaster(annex,s*x,.234)
    // Interrupt the plinth at both doors. The risers meet the threshold.
    for(const [a,b] of [[-3.19,-1.47],[.04,1.91],[2.944,3.19]])
      box(annex,stone,s*(a+b)/2,.312,.026,b-a,.697,.15).name='base-course'
    wall.close()
  }
  rearWall.close()
}
