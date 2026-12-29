import * as T from 'three'
import {ground} from '../geo.js'
import {doorField, pierBorder, pierRelief, porchPortrait, stoneProfile, windowArch} from './kupala-museum-stone.js'
// Front = the southeast long side of way 25327481; local +X NE, +Z towards park.
import {world,way,cx,cz,yaw,riser,tread,total,front,stairWidth,landingBack,portalJambX,portalJambWidth,portalJambZ,portalJambDepth} from '../kupalaThreshold.js'
const mats=new Map(),cube=new T.BoxGeometry()
const paint=(col)=>{if(!mats.has(col))mats.set(col,new T.MeshLambertMaterial({color:col}));return mats.get(col)}
function part(g,name,col,x,y,z,w,h,d,geo=cube){let m=new T.Mesh(geo,paint(col));m.name=name;m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;g.add(m);return m}
const wall=0x8a8c75,pil=0x939680,ivory=0xd5d0b6,shale=0x676b62,frame=0x56412f,gl=0x38505a
// Plain bevelled brass plaques either side of the entrance (Gruszecki, June 2010).
// Leave lettering and sculpted portrait out of the mesh; the attributed photo supplies the detail.
function plaqueMesh(){
 const sh=new T.Shape(),ring=[[-.50,-.28],[-.34,-.38],[.34,-.38],[.50,-.23],[.50,.22],[.34,.38],[-.34,.38],[-.50,.22]];
 sh.moveTo(...ring[0]);for(const v of ring.slice(1))sh.lineTo(...v);sh.closePath();
 return new T.ExtrudeGeometry(sh,{depth:.065,bevelEnabled:false,curveSegments:1})
}
const plaque=plaqueMesh()
// Portal is the origin; the OSM envelope offset is not a shift of the window rhythm.
const wing=[-16.35,-12.55,-8.72,-4.98,4.98,8.23,11.39,14.35]
const plaqueAxis=2.65
function face(g,bays,w,door=false,offset=0){
  const ar=(n,col,x,y,z,ww,hh,dd)=>part(g,n,col,x,y,z,ww,hh,dd)
  // The glazing and door faces are physically recessed behind jambs. No transparent decals.
  const holes=bays.map(x=>[x-0.84,x+0.84]);if(door)holes.push([-1.04,1.04]);holes.sort((a,b)=>a[0]-b[0])
  let prev=-w/2+offset
  for(const [l,r] of [...holes,[w/2+offset,w/2+offset]]){
    if(l>prev)ar('wall-bay',wall,(l+prev)/2,5,-.24,l-prev,10.7,.48)
    prev=r
  }
  const corn=[[0,-.34],[0,.12],[.10,.12],[.17,.24],[.26,.24],[.31,.38],[.39,.39],[.44,.44],[.59,.44],[.61,-.34]]
  stoneProfile(g,'facade-cornice-profile',w+.23,offset,10.23,0,corn,shale)
  ar('cornice-stone-run',pil,offset,10.49,.242,w+.16,.033,.05)
  ar('cornice-lime-run',ivory,offset,10.64,.389,w+.24,.032,.045)
  for(const x of bays){
    for(const [low,high] of [[-.3,1.62],[4.35,6.15],[8.87,10.4]])ar('between-windows',wall,x,(low+high)/2,-.235,1.68,high-low,.47)
    for(const [y,h] of [[2.98,2.73],[7.51,2.73]]){
      ar('wooden-jamb',frame,x,y,-.255,1.68,h,.13)
      ar('recessed-window',gl,x,y,-.205,1.5,h-.22,.064).userData.avenueFinish=1
      ar('upper-light',frame,x,y+.69,-.134,1.62,.115,.10)
      ar('mullion',frame,x,y-.18,-.149,.054,h-.82,.09)
      ar('sill',shale,x,y-h/2,.04,1.91,.11,.37)
      if(y>5)windowArch(g,x,8.61)
    }
  }
  for(const x of [-w/2+offset+.42,...bays.slice(1).map((v,i)=>(v+bays[i])/2).filter(v=>Math.abs(v)>1||!door),w/2+offset-.42]){
    ar('pilaster',pil,x,5.72,.052,.6,8.99,.18)
    ar('frieze',ivory,x,9.96,.09,.78,.40,.23)
    ar('lower-relief-field',ivory,x,2.84,.10,1.01,1.56,.22)
    for(const yy of [2.0,3.7]){
      ar('relief-band',ivory,x,yy,.044,1.2,.14,.08)
      pierBorder(g,x,yy,1.14)
    }
    pierRelief(g,x,2.84)
    pierBorder(g,x,9.96,.68)
    ar('base-course',shale,x,.57,.03,.70,1.30,.18)
  }
  if(!door)return
  ar('lintel-wall',wall,0,7.01,-.24,2.08,6.8,.48)
  ar('door-recess',frame,0,2.3,-.35,2.06,3.04,.13)
  for(const xx of [-.51,.51]){
    ar('oak-leaf',0x87542f,xx,2.28,-.24,.97,2.9,.15)
    ar('door-toplight',gl,xx,3.25,-.148,.76,.60,.045).userData.avenueFinish=1
    for(const yy of [1.24,1.82,2.43])doorField(g,xx,yy)
    ar('upright-jamb',shale,Math.sign(xx)*portalJambX,2.31,portalJambZ,portalJambWidth,3.28,portalJambDepth)
    ar('portal-reveal-rebate',pil,Math.sign(xx)*1.035,2.312,-.052,.04,3.07,.39)
    ar('portal-reveal-stop',0x444740,Math.sign(xx)*.983,2.312,-.164,.045,3.07,.15)
  }
  ar('portal-lintel',pil,0,4.15,.13,2.9,.5,.64)
  ar('portal-upper',pil,0,4.89,.14,2.72,1.08,.52)
  stoneProfile(g,'portal-hood-profile',3.46,0,5.38,0,[[0,-.23],[0,.54],[.069,.62],[.152,.63],[.207,.749],[.28,.765],[.28,-.23]],shale)
  ar('portal-hood-edger',pil,0,5.575,.702,3.49,.026,.09)
  ar('portrait-panel-unlettered',ivory,0,7.72,.04,2.28,3.03,.18)
  for(const x of [-1.11,1.11])ar('portrait-frame',0xbabdab,x,7.72,.15,.095,3.02,.1)
  for(const y of [6.24,9.2])ar('portrait-frame',0xbabdab,0,y,.15,2.3,.08,.1)
  porchPortrait(g)
  // Structural leaf mouldings and cornice brackets are visible on the CC0 photograph.
  for(const x of [-1.22,1.22]){
    ar('corbel',shale,x,5.06,.35,.22,.54,.50)
    ar('door-post-flute',pil,x-.065,2.28,.472,.033,2.86,.027)
    ar('door-post-flute',pil,x+.065,2.28,.472,.033,2.86,.027)
  }
  for(const xx of [-plaqueAxis,plaqueAxis]){
    part(g,'octagonal-sign-field',0x443d31,xx,2.86,0,1,1,1,plaque).userData.avenueFinish=0
    for(const y of [2.0,3.72]){
      ar('portal-pier-band',ivory,xx,y,.031,1.57,.12,.075)
      pierBorder(g,xx,y,1.50)
    }
    ar('lamp-arm',0x464138,xx,4.13,.20,.08,.14,.5)
    ar('lantern',0x966b3f,xx,4.36,.41,.18,.38,.18)
    ar('lantern-cap',0x36372e,xx,4.58,.41,.23,.08,.22)
  }
}
export function createMuseum(){
  let g=new T.Group();g.position.set(cx,0,cz);g.rotation.y=yaw;g.name='Купалаўскі музей'
  const group=(x,z,a)=>{let h=new T.Group();h.position.set(x,0,z);h.rotation.y=a;g.add(h);return h}
  const w=34.72,d=15.30,offset=-1.32
  face(group(0,0,0),wing,w,true,offset)
  face(group(offset-w/2,-d/2,-Math.PI/2),[-1.66,1.66],d)
  face(group(offset+w/2,-d/2,Math.PI/2),[-1.66,1.66],d)
  // Rear/yard not documented sufficiently: blank mass rather than invented doors.
  part(g,'rear-volume',wall,offset,5.1,-d+.22,w,11.1,.44)
  part(g,'roof',shale,offset,10.83,-d/2,w+.65,.19,d+.62)
  part(g,'centre-attic',pil,0,11.16,-2.7,6.86,.79,2.33)
  part(g,'attic-cap',shale,0,11.59,-2.7,7.13,.12,2.5)
  for(let k=1;k<=total;k++){
    const end=front-(k-1)*tread,start=landingBack,top=k*riser,granite=0x5e5d60
    part(g,'stair-'+k,granite,0,(top-.65)/2,(end+start)/2,stairWidth,top+.65,end-start)
    // Chamfer catchlight & dark granite joints are meshes. The treads stay at the exact walked elevations.
    part(g,'granite-bevel-edge',0x7d7b7a,0,top-.026,end+.003,stairWidth-.008,.026,.014)
    for(let j=0;j<6;j++){
      const u=(j-2.5)*1.055+(k%2?.135:-.135)
      part(g,'granite-riser-joint',0x4a494b,u,top-.096,end+.002,.013,.106,.012)
      part(g,'granite-tread-joint',0x515150,u,top+.0005,end-.183,.014,.001,.347)
    }
  }
  for(const sign of [-1,1]){
    const u=sign*3.79
    part(g,'cheek',0x68665f,u,.35,1.60,.52,1.35,2.94)
    const cap=part(g,'cheek-cap',0x98918a,u,1.07,1.59,.59,.13,2.96);cap.rotation.x=.11
    for(let k=0;k<2;k++){
      const x=sign*(5.35+k*5.4)
      part(g,'basement-lightwell',shale,x,.10,.48,1.16,.3,.66)
    }
  }
  // Fit the paved apron to the same DEM used by the walk. Never float one end of a flat slab.
  const base = ground(cx,cz), pp=[],nn=[]
  const side=2.63, slabCols=[0x928b81,0x938981,0x8b8379,0x9b9288,0x969085], tilePos=slabCols.map(()=>[]),tileNormals=slabCols.map(()=>[])
  const addPatch=(P,N,x,z,x1,z1,extra)=>{
    for(const [a,b] of [[x,z],[x,z1],[x1,z1],[x,z],[x1,z1],[x1,z]]){
      const [X,Z]=world(a,b);P.push(a,ground(X,Z)-base+extra,b);N.push(0,1,0)
    }
  }
  const install=(label,P,N,col)=>{
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('normal',new T.Float32BufferAttribute(N,3))
    const o=new T.Mesh(geo,paint(col));o.name=label;o.castShadow=o.receiveShadow=true;g.add(o)
  }
  let row=0
  for(let z=front;z<22.91;z+=.74,row++) {
    const z1=Math.min(22.91,z+.74)
    for(let j=0;j<6;j++) {
      const x=-side+(2*side/6)*j,x1=x+2*side/6
      addPatch(pp,nn,x,z,x1,z1,.017)
      const k=(j*3+row*7+(row>>2))%slabCols.length
      if(z1-z>.022)addPatch(tilePos[k],tileNormals[k],x+.009,z+.009,x1-.009,z1-.009,.029)
    }
  }
  install('park-grout-base',pp,nn,0x655f58)
  slabCols.forEach((col,i)=>install('park-paving-slab-fields',tilePos[i],tileNormals[i],col))
  return g
}
export const kupalaMuseum={id:'kupala-museum',skip:[way],make:createMuseum,view:[581,140,32,cx,cz,4.8,564.1,118.5,4.9]}
