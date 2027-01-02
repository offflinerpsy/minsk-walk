import * as T from 'three'
import {ground} from '../geo.js'
import {detailMuseumFront,installMuseumForecourt} from './kupala-museum-forecourt.js'
import {museumContactFloor,museumContactPrism} from './kupala-museum-support.js'
import {frontBasement,frontBelt,frontWindowMouldings,frontReliefFrame} from './kupala-museum-front.js'
import {doorField, pierBorder, pierRelief, porchPortrait, stoneProfile, windowArch} from './kupala-museum-stone.js'
// Front = the southeast long side of way 25327481; local +X NE, +Z towards park.
import {world,way,cx,cz,yaw,riser,tread,total,front,stairWidth,landingBack,portalJambX,portalJambWidth,portalJambZ,portalJambDepth,museumEndLayout,museumEndPipePoints,museumFrontLayout} from '../kupalaThreshold.js'
const mats=new Map(),cube=new T.BoxGeometry()
const paint=(col)=>{if(!mats.has(col))mats.set(col,new T.MeshLambertMaterial({color:col}));return mats.get(col)}
function part(g,name,col,x,y,z,w,h,d,geo=cube){let m=new T.Mesh(geo,paint(col));m.name=name;m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;g.add(m);return m}
const wall=0xa5a58f,pil=0xb2b49e,ivory=0xd5d0b6,shale=0x676b62,frame=0x694533,gl=0x283533
// Plain bevelled brass plaques either side of the entrance (Gruszecki, June 2010).
// Leave lettering and sculpted portrait out of the mesh; the attributed photo supplies the detail.
function plaqueMesh(){
 const sh=new T.Shape(),ring=[[-.50,-.28],[-.34,-.38],[.34,-.38],[.50,-.23],[.50,.22],[.34,.38],[-.34,.38],[-.50,.22]];
 sh.moveTo(...ring[0]);for(const v of ring.slice(1))sh.lineTo(...v);sh.closePath();
 return new T.ExtrudeGeometry(sh,{depth:.065,bevelEnabled:false,curveSegments:1})
}
const plaque=plaqueMesh()
// Portal is the origin; the OSM envelope offset is not a shift of the window rhythm.
const wing=museumFrontLayout.axes
const plaqueAxis=2.65
// Photo 6 (Хомелка, 2013): model ONLY the documented NE elevation.
// All lengths are visual estimates in metres, not survey or accessibility data.
function endPlinth(g,w){
 const box=(name,c,x1,x2,y1,y2,z1,z2)=>part(g,name,c,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,x2-x1,y2-y1,z2-z1)
 const openings=[[-5.20,1.73],[-1.66,1.69],[1.66,1.69],[5.20,1.73]]
 const lo=.49,hi=1.13
 let left=-w/2
 for(const [x,span] of openings){
   const a=x-span/2,b=x+span/2
   box('end-plinth-pier',shale,left,a,-.35,1.44,-.49,.072)
   box('end-opening-sill',shale,a,b,-.35,lo,-.49,.072)
   box('end-opening-head',shale,a,b,hi,1.44,-.49,.072)
   box('end-opening-back',0x343936,a,b,lo,hi,-.49,-.38)
   left=b
 }
 box('end-plinth-pier',shale,left,w/2,-.35,1.44,-.49,.072)
 // The photographed plinth has two low sloped covers below the inner openings.
 // This group alone faces +X; its local +X runs towards the rear of the museum.
 const floorAt=(x,z)=>ground(...world(g.position.x+z,g.position.z-x))-ground(cx,cz)
 // Both meshes use one local plane at every overlapping point, including
 // the overhang. Independent endpoint interpolation previously left a wedge.
 function coverContact(x){
   const y=floorAt(x,.10)+.34
   const dx=(floorAt(x+.78,.10)-floorAt(x-.78,.10))/1.56
   const dz=(floorAt(x,.70)-floorAt(x,.10)-.25)/.60
   return (u,z)=>y+dx*(u-x)+dz*(z-.10)
 }
 function cover(x,name,col,span,z1,z2,hood,contact){
   const geo=new T.BoxGeometry(),p=geo.attributes.position
   for(let i=0;i<p.count;i++){
     const u=x+p.getX(i)*span,z=(z1+z2)/2+p.getZ(i)*(z2-z1)
     const h=contact(u,z),top=p.getY(i)>0
     p.setXYZ(i,u,hood?h+(top ? .054 : 0):top?h:floorAt(u,z),z)
   }
   geo.computeVertexNormals()
   const m=new T.Mesh(geo,paint(col));m.name=name;m.castShadow=m.receiveShadow=true;g.add(m)
 }
 for(const x of museumEndLayout.coverAxes){
   const contact=coverContact(x)
   cover(x,'end-low-cover',0x4f544f,1.56,.10,.70,false,contact)
   cover(x,'end-cover-hood',0x878a80,2*museumEndLayout.hoodHalf,museumEndLayout.hoodNear,museumEndLayout.hoodFar,true,contact)
 }
 // Open, pale metal outlets match the visible bend in photo 6. No buried drain.
 const {pipeRadius:radius,pipeSides}=museumEndLayout,pipeCylinder=new T.CylinderGeometry(radius,radius,1,pipeSides),up=new T.Vector3(0,1,0)
 const lipProfile=[[.073,-.5],[radius,-.5],[radius,.5],[.073,.5],[.073,-.5]].map(p=>new T.Vector2(...p))
 const terminalTube=new T.LatheGeometry(lipProfile,pipeSides)
 for(const side of [-1,1]){
   const pts=museumEndPipePoints(side,floorAt)
   for(let j=1;j<pts.length;j++){
     const from=new T.Vector3(...pts[j-1]),to=new T.Vector3(...pts[j]),delta=to.clone().sub(from)
     const m=new T.Mesh(j===pts.length-1?terminalTube:pipeCylinder,paint(0xc6c5ae))
     m.name='end-downpipe-'+(side<0?'front':'rear');m.position.copy(from).lerp(to,.5)
     m.scale.y=delta.length();m.quaternion.setFromUnitVectors(up,delta.normalize())
     m.castShadow=m.receiveShadow=true;g.add(m)
   }
 }
}
function face(g,bays,w,door=false,offset=0,endDetail=false){
  if(endDetail){g.name='museum-documented-northeast-end';endPlinth(g,w)}
  const ar=(n,col,x,y,z,ww,hh,dd)=>part(g,n,col,x,y,z,ww,hh,dd)
  // The glazing and door faces are physically recessed behind jambs. No transparent decals.
  const holes=bays.map(x=>[x-0.84,x+0.84]);if(door)holes.push([-1.04,1.04]);holes.sort((a,b)=>a[0]-b[0])
  let prev=-w/2+offset
  for(const [l,r] of [...holes,[w/2+offset,w/2+offset]]){
    if(l>prev){
      const bottom=endDetail?1.44:-.35
      ar('wall-bay',wall,(l+prev)/2,(bottom+10.35)/2,-.24,l-prev,10.35-bottom,.48)
    }
    prev=r
  }
  const corn=[[0,-.34],[0,.12],[.10,.12],[.17,.24],[.26,.24],[.31,.38],[.39,.39],[.44,.44],[.59,.44],[.61,-.34]]
  stoneProfile(g,'facade-cornice-profile',w+.23,offset,10.23,0,corn,shale)
  ar('cornice-stone-run',pil,offset,10.49,.242,w+.16,.033,.05)
  ar('cornice-lime-run',ivory,offset,10.64,.389,w+.24,.032,.045)
  for(const x of bays){
    const strips=door?[[-.3,museumFrontLayout.basementLow],[museumFrontLayout.basementHigh,1.62],[4.35,6.15],[8.87,10.4]]:[[endDetail?1.44:-.3,1.62],[4.35,6.15],[8.87,10.4]]
    for(const [low,high] of strips)ar('between-windows',wall,x,(low+high)/2,-.235,1.68,high-low,.47)
    if(door)frontBasement(g,x)
    for(const [y,h] of [[2.98,2.73],[7.51,2.73]]){
      ar('wooden-jamb',frame,x,y,-.255,1.68,h,.13)
      ar('recessed-window',gl,x,y,-.205,1.5,h-.22,.064).userData.avenueFinish=1
      ar('upper-light',frame,x,y+.69,-.134,1.62,.115,.10)
      // Seat the stile continuously between the bottom rail and transom.
      const foot=y-h/2+.11,head=y+.69-.115/2
      ar('window-bottom-rail',frame,x,foot-.0275,-.144,1.62,.055,.105)
      ar('mullion',frame,x,(head+foot)/2,-.149,.054,head-foot,.09)
      for(const side of [-1,1])ar('window-side-stile',frame,x+side*.7775,y,-.144,.065,h-.11,.105)
      ar('transom-bead',0xa66b43,x,y+.644,-.077,1.62,.026,.021)
      ar('sill',shale,x,y-h/2,.04,1.91,.11,.37)
      if(y>5)windowArch(g,x,8.61)
      if(door)frontWindowMouldings(g,x,y,h)
    }
  }
  const piers=endDetail?museumEndLayout.pilasterAxes:[-w/2+offset+.42,...bays.slice(1).map((v,i)=>(v+bays[i])/2).filter(v=>Math.abs(v)>1||!door),w/2+offset-.42]
  for(const x of piers){
    ar('pilaster',pil,x,5.72,.052,endDetail ? .97 : .6,8.99,.18)
    ar('frieze',ivory,x,9.96,.09,.78,.40,.23)
    ar('lower-relief-field',ivory,x,2.84,.10,1.01,1.56,.22)
    for(const yy of [2.0,3.7]){
      ar('relief-band',ivory,x,yy,.044,1.2,.14,.08)
      pierBorder(g,x,yy,1.14)
    }
    pierRelief(g,x,2.84)
    pierBorder(g,x,9.96,.68)
    ar('base-course',shale,x,.57,.03,endDetail?1.13:.70,1.30,.18)
    if(door)frontReliefFrame(g,x,2.84)
    if(endDetail)stoneProfile(g,'end-pilaster-capital',1.22,x,9.99,.12,[[0,-.13],[0,.03],[.07,.03],[.13,.13],[.19,.13],[.24,.22],[.34,.22],[.34,-.13]],ivory)
  }
  if(!door)return
  frontBelt(g)
  ar('lintel-wall',wall,0,7.01,-.24,2.08,6.8,.48)
  ar('door-recess',frame,0,2.3,-.35,2.06,3.04,.13)
  // Carry the landing into the closed recess, including the centre seam.
  ar('granite-threshold',0x898681,0,total*riser-.075,(landingBack-.30)/2,2.08,.15,landingBack+.30)
  ar('oak-meeting-stile',0x784623,0,2.34,-.195,.073,3.03,.098)
  ar('oak-door-head',0x6d482f,0,3.873,-.154,2.07,.106,.13)
  for(const xx of [-.51,.51]){
    ar('oak-leaf',0x995e33,xx,(total*riser+3.82)/2,-.24,.97,3.82-total*riser,.15)
    const pull=Math.sign(xx)*.108
    for(const y of [1.66,2.00])ar('door-pull-return',0xb58a53,pull,y,-.093,.046,.044,.153)
    ar('door-pull',0xc79a61,pull,1.83,-.024,.038,.36,.038)
    for(const s of [-1,1]){
      ar('toplight-side-bead',0x714429,xx+s*.384,3.25,-.130,.038,.65,.078)
      ar('toplight-rail',0x714429,xx,3.25+s*.309,-.130,.76,.045,.078)
    }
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
    const lamp=part(g,'lantern',0xc89455,xx,4.36,.41,1,1,1,new T.CylinderGeometry(.128,.072,.38,6))
    lamp.userData.avenueFinish=4
    for(const s of [-1,1]){
      const rib=ar('lantern-rib',0x43372b,xx+s*.083,4.36,.468,.019,.393,.041)
      rib.rotation.z=-s*.14
    }
    ar('lantern-foot',0x443b30,xx,4.16,.41,.18,.055,.18)
    part(g,'lantern-finial',0x43372b,xx,4.677,.41,1,1,1,new T.ConeGeometry(.154,.137,6))
    ar('lantern-cap',0x36372e,xx,4.58,.41,.23,.08,.22)
  }
}
export function createMuseum(){
  let g=new T.Group();g.position.set(cx,0,cz);g.rotation.y=yaw;g.name='Купалаўскі музей'
  const group=(x,z,a)=>{let h=new T.Group();h.position.set(x,0,z);h.rotation.y=a;g.add(h);return h}
  const w=34.72,d=15.30,offset=-1.32
  const southeast=group(0,0,0)
  face(southeast,wing,w,true,offset)
  detailMuseumFront(southeast)
  face(group(offset-w/2,-d/2,-Math.PI/2),[-1.66,1.66],d)
  face(group(offset+w/2,-d/2,Math.PI/2),[-1.66,1.66],d,false,0,true)
  // Rear/yard not documented sufficiently: blank mass rather than invented doors.
  part(g,'rear-volume',wall,offset,5.1,-d+.22,w,11.1,.44)
  part(g,'roof',shale,offset,10.83,-d/2,w+.65,.19,d+.62)
  // SE photographs 2, 7 and 10 show a light raised centre and thin open
  // railing. Keep the crown near the eaves so a pedestrian sees its face.
  part(g,'centre-attic',0xbabca7,0,11.49,-1.07,6.86,1.22,2.33)
  part(g,'attic-string',0xc9c9ba,0,11.17,.11,6.91,.09,.096)
  part(g,'attic-cap',shale,0,12.15,-1.05,7.13,.12,2.50)
  for(const [a,b] of [[museumFrontLayout.left,-3.43],[3.43,museumFrontLayout.right]]){
    const bays=Math.round((b-a)/2.1),width=(b-a)/bays
    for(const y of [10.98,11.62])part(g,'roof-rail',0xe0ded1,(a+b)/2,y,.065,b-a,.042,.046)
    for(let i=0;i<=bays*8;i++){
      const size=i%8===0?.056:.023
      part(g,'roof-picket',0xdedfd3,a+i*width/8,11.272,.065,size,.706,size)
    }
  }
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
  }
  // Photo 2/10: replace the four previous flat cuboids with low masonry
  // supports and pale metal covers sloping away from the facade. Preserve
  // their existing plan footprint; the depth and slope remain photo-based estimates.
  const {coverAxes,coverHalf,coverNear,coverFar}=museumFrontLayout,mid=(coverNear+coverFar)/2
  for(const u of coverAxes){
    const bounds=[u-coverHalf,coverNear,u+coverHalf,coverFar]
    const near=museumContactFloor(u,coverNear)+.31,far=museumContactFloor(u,coverFar)+.105
    const cap=(_,v)=>near+(far-near)*(v-coverNear)/(coverFar-coverNear)
    const foot=(u,v)=>museumContactFloor(u,v)-.0004
    const body=museumContactPrism(bounds,foot,cap).translate(-u,0,-mid)
    const lid=museumContactPrism(bounds,cap,(u,v)=>cap(u,v)+.041).translate(-u,0,-mid)
    part(g,'basement-lightwell',0x62665e,u,0,mid,1,1,1,body)
    part(g,'front-lightwell-hood',0x969b94,u,0,mid,1,1,1,lid)
  }
  // Photo 10 (29 July 2013): two slatted benches with the facade behind their backs.
  // The archive identifies orientation, not exact furniture locations today.
  const groundAt=(u,v)=>ground(...world(u,v))-ground(cx,cz)
  for(const side of [-1,1]){
    const u=side*4.74,v=19.6,baseY=groundAt(u,v)
    const h=new T.Group();h.name='museum-approach-bench';h.position.set(u,baseY,v);g.add(h)
    for(let i=-2;i<=2;i++){
      part(h,'bench-seat-slat',i%2?0x9b6137:0xb07443,0,.48,i*.113,1.84,.047,.097)
      const b=part(h,'bench-back-slat',i%2?0x9b6137:0xa56c3e,0,.78+i*.079,-.29-i*.017,1.84,.068,.046)
      b.rotation.x=-.19
    }
    for(const j of [-.74,.74]){
      part(h,'bench-back-iron',0x343a35,j,.69,-.29,.053,.62,.052)
      part(h,'bench-underframe',0x343a35,j,.424,0,.065,.068,.58)
      for(const k of [-.21,.21]){
        const x=u+j,z=v+k,bounds=[x-.032,z-.037,x+.032,z+.037]
        const floor=museumContactFloor(x,z)-.0004-baseY,middle=(floor+.426)/2
        const foot=museumContactPrism(bounds,(x,z)=>museumContactFloor(x,z)-.0004,()=>baseY+.426)
          .translate(-x,-baseY-middle,-z)
        part(h,'bench-foot',0x343a35,j,middle,k,1,1,1,foot)
      }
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
  installMuseumForecourt(g)
  return g
}
export const kupalaMuseum={id:'kupala-museum',skip:[way],make:createMuseum,view:[581,140,32,cx,cz,4.8,564.1,118.5,4.9]}
