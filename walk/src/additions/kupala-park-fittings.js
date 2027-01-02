import * as T from 'three'
import {benchGround,benchWorld,benchYaw,lamps,piers} from '../kupalaParkLayout.js'

// All dimensions below are model estimates. Keep these static fittings in
// existing batches, including the glass driven by the park's dusk switch.
export function parkFittings({part,box,cylinder,oval,ground,iron,glass,stone,granite}){
 const tube=(points,radius,segments=20)=>{
  const spine=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  part(new T.TubeGeometry(spine,segments,radius,8),iron,0,0,0)
 }
 const collar=(x,y,z,profile,sides=20)=>{
  part(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),sides),iron,x,y,z)
 }
 for(const [i,[x,z]] of piers.entries()){
  const y=ground(x,z),s=i?-1:1
  box(stone,x,y+.25,z,1.04,.58,1.04)
  cylinder(0xbfb9a0,x,y+1.98,z,.33,.455,3.05,20)
  cylinder(0xbfb9a0,x,y+3.417,z,.40,.332,.16,20)
  box(0xddd1ad,x,y+3.59,z,.85,.20,.85)
  box(0xbfb9a0,x,y+3.505,z,.886,.045,.886)
  // The sole enters the cap by 20 mm. The socket runs continuously
  // through the upper arm and its lower scroll; studs flank the socket.
  box(iron,x,y+3.708,z,.358,.076,.33)
  for(const u of [-.129,.129])for(const v of [-.113,.113])
   cylinder(iron,x+u,y+3.754,z+v,.024,.024,.032,6)
  collar(x,y,z,[[.127,3.73],[.127,3.775],[.09,3.807],[.078,3.84],
   [.078,4.075],[.098,4.09],[.098,4.117],[.066,4.14],[.055,4.185],[0,4.25]])
  oval(iron,x,y+4.187,z,.066,.079,.066)
  const arm=(path,r)=>tube(path.map(([u,h])=>[x+s*u,y+h,z]),r)
  arm([[0,4.035],[.225,4.125],[.47,4.206],[.67,4.183],[.78,4.104],[.78,4.046]],.042)
  arm([[0,3.878],[.168,3.9],[.33,4.01],[.441,4.153],[.558,4.15],[.575,4.064],[.516,4.045],[.503,4.078]],.022)
  const a=x+s*.78
  cylinder(iron,a,y+4.064,z,.059,.098,.115,16)
  cylinder(iron,a,y+4.012,z,.098,.17,.064,20)
  cylinder(iron,a,y+3.977,z,.176,.176,.033,20)
  oval(glass,a,y+3.824,z,.186,.222,.186)
  cylinder(iron,a,y+3.637,z,.111,.061,.074,16)
  oval(iron,a,y+3.594,z,.042,.061,.042)
  for(let k=0;k<4;k++){
   const angle=(k+.5)*Math.PI/2
   tube([[.134,3.978],[.182,3.904],[.19,3.825],[.17,3.729],[.098,3.64]]
    .map(([r,h])=>[a+r*Math.cos(angle),y+h,z+r*Math.sin(angle)]),.009,9)
  }
 }
 for(const [x,z] of lamps){
  const y=ground(x,z)
  collar(x,y,z,[[.235,-.08],[.235,.081],[.197,.093],[.197,.154],[.143,.202],
   [.122,.45],[.14,.49],[.14,.525],[.102,.56],[.089,.64],[.061,3.174],
   [.089,3.197],[.089,3.232],[.068,3.25],[.105,3.35],[.17,3.391],[.17,3.442],[0,3.442]],12)
  oval(glass,x,y+3.64,z,.224,.245,.224)
 }
 // Raised cast edge follows the seat and rolls into both ends, in the
 // side plane of the actual bench. The outer bead and bosses catch light.
 const y=benchGround(ground)
 const profile=[[-.387,.91],[-.413,.883],[-.448,.9],[-.455,.954],[-.427,.99],
  [-.368,.999],[-.316,.979],[-.288,.907],[-.233,.665],[-.187,.565],[-.09,.521],
  [.103,.518],[.214,.524],[.274,.515],[.298,.477],[.293,.411],[.249,.374],
  [.196,.381],[.168,.426],[.191,.465],[.225,.459],[.225,.428]]
 for(const side of [-1,1]){
  const point=(u,[v,h])=>{const [x,z]=benchWorld(side*u,v);return [x,y+h,z]}
  for(const u of [.851,.9,.95])tube(profile.map(p=>point(u,p)),.032,58)
  tube([[-.384,.942],[-.31,.565],[-.263,.275],[-.257,.098]].map(p=>point(.938,p)),.033)
  tube([[-.234,.103],[-.15,.172],[-.08,.326],[.016,.338],[.098,.205],[.208,.102]]
   .map(p=>point(.945,p)),.024)
  for(const p of [[-.32,.97],[-.286,.877],[-.263,.778],[-.238,.682],[-.203,.596],
   [-.134,.53],[-.04,.52],[.064,.517],[.17,.521],[.257,.517],[.295,.441],[.231,.378]])
   oval(iron,...point(.975,p),.013,.014,.014)
 }
 // Short running-bond apron stops at the imported edge of the path.
 for(let j=0;j<10;j++)for(let i=0;i<10+j%2;i++){
  const left=Math.max(-1.275,(i-5-.5*(j%2))*.255)
  const right=Math.min(1.275,(i-4-.5*(j%2))*.255)
  const [x,z]=benchWorld((left+right)/2,-.49+(j+.5)*.112)
  box((i+3*j)%7===0?granite:0xa99e8e,x,ground(x,z)-.019,z,right-left-.005,.074,.107,benchYaw)
 }
}

// UVs on each timber face run with the grain. Eight distinct strips share
// a small mipmapped texture, with narrow edge highlights and darker seams.
export function varnishedWood(material){
 const w=512,h=256,texels=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const board=j>>5,t=j%32,f=i/w
  const line=j+1.18*Math.sin(f*7+board*2.1)+.47*Math.cos(f*16+j*.018)
  const grain=.038*Math.sin(line*3.7)+.024*Math.sin(1.43*line+f*7)
  const edge=t===0||t===31?.68:t===2?1.14:1
  const light=(.875+.043*Math.sin(board*2.7)+grain)*edge
  const idx=(j*w+i)*4
  texels[idx]=Math.min(255,light*255)
  texels[idx+1]=Math.min(255,light*249)
  texels[idx+2]=Math.min(255,light*230)
  texels[idx+3]=255
 }
 const map=new T.DataTexture(texels,w,h)
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.needsUpdate=true
 material.color.setHex(0xd88a40)
 material.roughness=.53
 material.map=map
}
