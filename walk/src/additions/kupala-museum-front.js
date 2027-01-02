// Southeast façade only: Gruszecki, June 2010 (CC0), and
// Вікэнцыкляпэдыст, 29 July 2013 (CC BY-SA 3.0).
// Approximate profiles from photos; no claims about concealed rooms or engravings.
import * as T from 'three'
import {stoneProfile} from './kupala-museum-stone.js'
import {museumFrontLayout as L} from '../kupalaThreshold.js'

const cube=new T.BoxGeometry(),mats=new Map()
function mesh(g,n,c,x,y,z,geo){
 if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}))
 const m=new T.Mesh(geo,mats.get(c));m.name=n;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m
}
function block(g,n,c,x,y,z,w,h,d){const m=mesh(g,n,c,x,y,z,cube);m.scale.set(w,h,d);return m}
const shadow=0x555b50,edge=0x919487,light=0xbebdaf,wood=0x4d3c30

// The caller removes only the original solid bottom strip of each front
// window bay. Two separate panes sit inside a real framed recess.
// A closed ring on each side of the glass makes the continuous rebate:
// the rear ledge bears against its back, the exact-width web touches the
// four edges, and the retaining stop bears against the front. None of
// these three solid layers fills an opening with a painted rectangle.
const casingRings=new Map()
function basementRing(g,name,side,xc,yc,z0,z1,outer,inner){
 const key=JSON.stringify([side,name,outer,inner,z1-z0])
 if(!casingRings.has(key)){
   const [a,b,c,d]=outer,[p,q,r,s]=inner,sh=new T.Shape(),hole=new T.Path()
   sh.moveTo(a,b);sh.lineTo(c,b);sh.lineTo(c,d);sh.lineTo(a,d);sh.closePath()
   hole.moveTo(p,q);hole.lineTo(p,s);hole.lineTo(r,s);hole.lineTo(r,q);hole.closePath()
   sh.holes.push(hole)
   casingRings.set(key,new T.ExtrudeGeometry(sh,{depth:z1-z0,bevelEnabled:false,curveSegments:1}))
 }
 mesh(g,name,wood,xc,yc,z0,casingRings.get(key)).userData.avenueFinish=0
}
export function frontBasement(g,x){
 const low=L.basementLow,high=L.basementHigh,y=(low+high)/2,h=high-low
 const backing=-.35,depth=.035,paneZ=-.30,paneRear=paneZ-depth/2,paneFront=paneZ+depth/2
 const glassHalf=.33,glassHalfY=(h-.17)/2,lip=.012,stopFront=-.255
 const sillTop=low+.075,headBottom=high-.08,mullionHalf=.0375
 const install=(n,c,u,v,z,w,h,d,finish=0)=>{
   const m=block(g,n,c,u,v,z,w,h,d);m.userData.avenueFinish=finish;return m
 }
 const between=(n,c,u,v,z0,z1,w,h)=>install(n,c,u,v,(z0+z1)/2,w,h,z1-z0)
 install('front-basement-recess',0x343b36,x,y,-.40,1.68,h,.10)
 for(const side of [-1,1]){
   const xc=x+side*.39,outer=side<0?[-.38,sillTop-y,.39-mullionHalf,headBottom-y]
                                        :[-.39+mullionHalf,sillTop-y,.38,headBottom-y]
   const clear=[-glassHalf,-glassHalfY,glassHalf,glassHalfY]
   const overlap=[clear[0]+lip,clear[1]+lip,clear[2]-lip,clear[3]-lip]
   basementRing(g,'front-basement-rear-seat',side,xc,y,backing,paneRear,outer,overlap)
   basementRing(g,'front-basement-edge-quarter',side,xc,y,paneRear,paneFront,outer,clear)
   basementRing(g,'front-basement-front-stop',side,xc,y,paneFront,stopFront,outer,overlap)
   // Explicit finish tags survive the final landmark mesh batch: dark
   // glazing is glass, not generic stone; the opaque rebate stays wood.
   install('front-basement-pane',0x2f3935,xc,y,paneZ,2*glassHalf,2*glassHalfY,depth,1)
   between('front-basement-side',shadow,x+side*.805,y,backing,.065,.07,h)
   install('front-basement-side-edge',edge,x+side*.83,y,.045,.07,h+.02,.07)
 }
 // Preserve the three original exposed planes, but run their solid
 // returns into the recess. The mullion seats exactly on sill/head and
 // the common backing; its exposed face remains 85 mm behind the wall.
 between('front-basement-mullion',wood,x,(sillTop+headBottom)/2,backing,-.085,2*mullionHalf,headBottom-sillTop)
 between('front-basement-head',shadow,x,high-.04,backing,.110,1.68,.08)
 between('front-basement-sill',edge,x,low+.025,backing,.155,1.85,.10)
}
// The sill belt stops beside the two entrance cheeks, never across the
// five steps or threshold. One solid swept section per wing.
export function frontBelt(g){
 const section=[[0,-.09],[0,.035],[.025,.08],[.06,.08],[.082,.16],[.115,.16],[.14,.12],[.14,-.09]]
 for(const [a,b] of [[L.left,-L.portalGap],[L.portalGap,L.right]]){
   stoneProfile(g,'front-basement-belt',b-a,(a+b)/2,1.42,0,section,shadow)
   block(g,'front-belt-catchlight',edge,(a+b)/2,1.545,.138,b-a,.025,.022)
 }
}
const archShape=new T.Shape()
for(let i=0;i<=18;i++){const u=-.96+1.92*i/18,v=.10+.25*(1-(u/.96)**2);if(i===0)archShape.moveTo(u,v);else archShape.lineTo(u,v)}
for(let i=18;i>=0;i--){const u=-.84+1.68*i/18,v=.235*(1-(u/.84)**2);archShape.lineTo(u,v)}
archShape.closePath()
const arch=new T.ExtrudeGeometry(archShape,{depth:.095,bevelEnabled:false,curveSegments:1})
export function frontWindowMouldings(g,x,y,h){
 for(const side of [-1,1]){
   block(g,'front-window-reveal-edge',edge,x+side*.855,y,.025,.08,h,.11)
   block(g,'front-window-shadow-rebate',shadow,x+side*.800,y,-.026,.032,h-.14,.065)
 }
 if(y<5){
   stoneProfile(g,'front-lower-window-lintel',1.93,x,y+h/2+.005,0,
     [[0,-.07],[0,.09],[.06,.09],[.10,.16],[.15,.12],[.15,-.07]],shadow)
   block(g,'front-lower-window-lintel-edge',edge,x,y+h/2+.119,.133,1.94,.028,.043)
 }else mesh(g,'front-upper-arch-moulding',shadow,x,8.62,.035,arch)
}
export function frontReliefFrame(g,x,y){
 // A slim contrasting edge catches the light around the existing relief.
 // The existing source-based central motif is not replaced by an invented one.
 for(const side of [-1,1]){
   block(g,'front-relief-rebate',0x85877a,x+side*.512,y,.203,.035,1.52,.035)
   block(g,'front-relief-edge',light,x+side*.552,y,.215,.045,1.60,.05)
 }
}
