import {hall22,wingRoof22} from './additions/hall22.js'
import * as T from 'three'

// Garden wing of Minsk City Hall. Local +X of the rear wall points towards
// the Gruszecki corner. The opposite return faces the carriage (DBatura).
export function gardenWing18(rear,{part,box,mesh,mark,cornice,bone,chalk,pane}){
  const detail=hall22({mesh,mark,chalk})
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
      for(let j=0;j<=10;j++){
        const a=pi*j/10
        outline.push(new T.Vector2(w*.5*Math.cos(a),y+h-w*.5*(1-Math.sin(a))))
      }
      plaster.holes.push(new T.Path(outline.map(p=>new T.Vector2(p.x+x,p.y)).reverse()))
      const back=new T.ShapeGeometry(new T.Shape(outline))
      mesh(g,back,tint,0,0,-depth).name='hall-arch-back'
      detail.arch(g,outline,w,y,h,name,depth)
      return g
    }
    function close(){
      mesh(parent,new T.ShapeGeometry(plaster),bone,0,0,0).name='wall-bay'
    }
    return {opening,close}
  }

  function urn(wall,x,scale=1,inner=false){
    // Four corner reliefs. A fifth, between the doors, appears only at the east end.
    const g=wall.opening(x,.89,1.15*scale,2.03,.165,0xece8dd,inner?'hall-inner-urn':'hall-urn')
    detail.vase(g,scale,scale===1)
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
    detail.steps(parent,x)

    const narrow=wall.opening(s*2.432,.102,1.01,2.447,.162,pane,'hall-arched-light')
    for(const a of [-.46,0,.46])
      face(narrow,0x533321,a,1.065,-.124,.077,1.926,'mullion-oak')
    for(let j=0;j<=4;j++)
      face(narrow,0x673b29,0,.147+j*.469,-.118,.977,.112,'oak-light-rail')
    face(narrow,0x542f20,0,.386,-.115,.968,.467,'oak-kick')
    face(narrow,0x77472b,0,.386,-.11,.824,.32,'oak-kick-panel')
    for(let j=1;j<6;j++){
      const a=j*pi/6
      mark(narrow,0x332720,.239*Math.cos(a),2.043+.239*Math.sin(a),-.119,.49,.026,a)
    }
    // Round projections above the two arches. Their function is uncertain.
    const boss=new T.SphereGeometry(.147,7,3,0,pi)
    for(const [u,y] of [[x,3.128],[s*2.432,2.827]])
      mesh(parent,boss,chalk,u,y,.008,1,1,.69).name='hall-roundel'
  }

  box(rear,bone,0,1.99,3.044,19.782,3.98,6.204)
  cornice(rear,0,4.11,3.15,20.42,6.51)
  box(rear,chalk,0,3.51,3.15,20.64,.14,6.79)
  wingRoof22(rear,{mesh,box})
  const garden=part(rear,0,6.385)
  const rearWall=skin(garden,20.24)
  detail.plinth(garden,0,20.446)
  for(const s of [-1,1]){
    urn(rearWall,s*8.58)
    for(const x of [2.3,6.42,7.26,9.83])detail.pilaster(garden,s*x,.42,bone)
    const annex=part(rear,s*10.12,3.1925,s*pi/2)
    annex.name=s>0?'hall-east-return':'hall-carriage-return'
    const wall=skin(annex,6.385)
    // From the garden towards the main block, both ends have a corner urn,
    // a high arched door, an inset bay and the narrow glazed opening.
    urn(wall,-s*2.363,.855)
    if(s>0)urn(wall,s*1.027,.842,true)
    else{
      const recess=wall.opening(-1.027,.872,1.014,2.045,.169,0xece8dd,'hall-dark-recess')
      face(recess,0x282a2a,0,1.634,-.161,.945,1.48,'hall-dark-insert')
      detail.darkFrame(recess)
    }
    doors(wall,annex,s)
    for(const x of [-3.057,-1.64,.233,1.728,3.061])detail.pilaster(annex,s*x,.234,bone)
    // Interrupt the plinth at both doors. The risers meet the threshold.
    for(const [a,b] of [[-3.19,-1.47],[.04,1.91],[2.944,3.19]])
      detail.plinth(annex,s*(a+b)/2,b-a)
    wall.close()
  }
  rearWall.close()
}
