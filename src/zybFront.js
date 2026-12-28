// The two-storey stone base and the two tiers cut into its sheet-metal attic
// are different materials, not four equivalent storeys. Field basis: Homoatrox
// p05, p07, p08, August 2019. Everything behind opaque shop glazing is omitted.
import * as T from 'three'
const cube = new T.BoxGeometry(), mats = new Map()
import {zybShopId,canopies,postXs,postWidth,postDepth,isShopFace} from './zybLayout.js'
export {zybShopId}
export const shopBayCenters=[-24,-20.2,-16.4,-12.6,-8.8,-5,-1.2,2.6,6.4,10.2,14,17.8,21.6,25]
export const doorBay=2.6
export function zybStreetElevation(id,L,u,v,surface) {
  if(id===78411554 && Math.abs(L-93.614)<0.5 && u>.90 && v>.395) return market(L,surface)
  if(!isShopFace(id,L,u,v)) return null
  const group=new T.Group(), wall=0xcac6bb, shade=0x8e8780,white=0xe6e4da, metal=0x3f3639,
    roof=0x806b70, glass=0x34424a, timber=0x655b52, led=0xf8d52e
  group.name='zybitskaya-2-5-south'
  const box=(c,x,y,z,w,h,d,name)=>{
    if(!mats.has(c)) mats.set(c,new T.MeshLambertMaterial({color:c}))
    const m=new T.Mesh(cube,mats.get(c)); m.position.set(x,y,z); m.scale.set(w,h,d)
    if(name)m.name=name;group.add(m);return m
  }
  const span=(c,x,l,r,bot,top,near,far,name)=>box(c,x+(l+r)/2,(bot+top)/2,(near+far)/2,r-l,top-bot,far-near,name)
  const pair=(x,w,h,y,z)=>{for(const sign of [-1,1])box(timber,x+sign*w/2,y,z,.075,h,.075)}
  // Paved lips are a continuous ruled surface, sampled on BOTH sides. A flat
  // slab would leave a visible slit on this slope. Width is the physical bay.
  function sill(x,w,z0,z1,level) {
    const pts=[],indices=[]
    for(let i=0;i<=12;i++){const a=x-w/2+w*i/12
      for(const d of [z0,z1])pts.push(a,d===z0?level:surface(a,d)+.018,d)
      if(i){const j=i*2;indices.push(j-2,j-1,j,j,j-1,j+1)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(indices);g.computeVertexNormals()
    const m=new T.Mesh(g,new T.MeshLambertMaterial({color:0xaaa49d,side:T.DoubleSide}));m.name='worn-sill';group.add(m)
    // Close the lip down to the ground, including both sideways ends. The
    // 18 mm wearing surface is a thickness, not an air gap above the road.
    const flank=[],edge=(ia,ib)=>{
      const a=pts.slice(3*ia,3*ia+3), b=pts.slice(3*ib,3*ib+3)
      const A=[a[0],Math.min(a[1]-.01,surface(a[0],a[2])-.025),a[2]]
      const B=[b[0],Math.min(b[1]-.01,surface(b[0],b[2])-.025),b[2]]
      flank.push(...a,...b,...A,...b,...B,...A)
    }
    for(let i=1;i<25;i+=2){edge(i,i+2);edge(i+1,i-1)}edge(0,1);edge(25,24)
    const sides=new T.BufferGeometry();sides.setAttribute('position',new T.Float32BufferAttribute(flank,3));sides.computeVertexNormals()
    const toe=new T.Mesh(sides,new T.MeshLambertMaterial({color:0x88827e,side:T.DoubleSide}));toe.name='sill-fascia';group.add(toe)
  }
  // Heavy facade piers, and truly recessed shop windows cut between them.
  const centers=shopBayCenters
  const left=(i)=>i===0?-L/2:(centers[i-1]+centers[i])/2
  const right=(i)=>i===centers.length-1?L/2:(centers[i+1]+centers[i])/2
  for(const [i,x] of centers.entries()){
    const door=x===doorBay, end=i===0||i===centers.length-1
    const w=end?1.22:door?1.86:2.64, z0= -.34
    const foot=surface(x,z0)+.018, bottom=door?foot:foot+.50, head=3.05
    span(wall,0,left(i),x-w/2,-3.2,3.55,-.5,.03)
    span(wall,0,x+w/2,right(i),-3.2,3.55,-.5,.03)
    span(wall,x,-w/2,w/2,head,3.55,-.5,.03)
    if(!door)span(shade,x,-w/2,w/2,-3.2,bottom,-.45,.04)
    const leaf=span(glass,x,-w/2,w/2,bottom,head,z0-.045,z0,door?'glass-door':'display-window')
    leaf.userData.threshold=foot
    pair(x,w-.08,head-bottom,(bottom+head)/2,z0+.03)
    box(timber,x,(head+bottom)/2,z0+.041,.079,head-bottom,.055)
    box(timber,x,head-.53,z0+.046,w,.08,.05)
    if(door){sill(x,w+.15,z0,.9,foot);box(0xaca190,x+.22,foot+1.1,z0+.10,.038,.33,.06)}
    box(shade,x,3.69,.11,right(i)-left(i),.16,.22)
    const ux=x, ww=(i===4||i===9)?2:1.55
    span(wall,0,left(i),right(i),3.55,7.05,-.57,-.01)
    box(white,ux,5.35,.04,ww+.22,2.10,.14)
    box(glass,ux,5.35,.12,ww,1.89,.12)
    pair(ux,ww*.98,1.89,5.35,.206)
    box(timber,ux,5.35,.215,.065,1.89,.046);box(timber,ux,5.57,.222,ww,.045,.04)
    box(white,ux,4.29,.19,ww+.24,.13,.34)
  }
  // Shallow balcony-gallery set over the shop windows.
  for (const [a,b] of [[-25,-16.6],[-8,2],[4.9,25.4]]) {
    box(shade,(a+b)/2,3.64,.53,b-a,.19,1.14)
    for(const h of [3.76,4.64])box(metal,(a+b)/2,h,1.08,b-a,.047,.042)
    for(let x=a+.06;x<=b;x+=.18)box(metal,x,4.2,1.07,.023,.86,.024)
  }
  // Steep zinc apron with two stacked rows of dark windows set in frames.
  const slope=box(roof,0,9.88,-.66,L,5.96,.28);slope.rotation.x=-.20
  for(const y of [8.55,11.12]){
    const d= -.66-(y-9.88)*.2
    for(const [i,x] of centers.entries()){
      if(i===4)continue
      const w=i===0||i===13?1.0:2.15
      box(shade,x,y,d+.24,w+.24,1.69,.33)
      box(glass,x,y,d+.43,w,1.44,.05)
      box(metal,x,y,d+.47,.078,1.44,.047)
      box(metal,x,y+.38,d+.47,w,.052,.047)
    }
  }
  for(let a=-L/2+.3;a<L/2;a+=1.45){const seam=box(0x65575b,a,9.88,-.49,.028,5.94,.04);seam.rotation.x=-.20}
  box(white,0,7.06,.11,L,.18,.33)
  const g=-8.8
  box(wall,g,9.64,.06,3.55,5.36,.57)
  for(const y of [8.55,11.08]){box(white,g,y,.38,2.17,1.9,.18);box(glass,g,y,.48,1.89,1.62,.035);box(metal,g,y,.51,.071,1.6,.03)}
  // Rounded head visible inside the pale gable; masonry behind the glass is opaque.
  const crown=new T.Shape();crown.moveTo(-.92,0);crown.absarc(0,0,.92,Math.PI,0,true);crown.lineTo(-.92,0)
  const arched=new T.Mesh(new T.ExtrudeGeometry(crown,{depth:.045,bevelEnabled:false}),mats.get(glass))
  arched.position.set(g,11.88,.47);group.add(arched)
  box(metal,g,12.30,.54,.072,.84,.045)
  // Downpipes follow solid masonry between bays, never either pane of a shop.
  for(const i of [0,3,6,9,12])box(metal,right(i),3.70,.095,.076,6.80,.09,'pier-downpipe')
  const arch=new T.Shape();arch.moveTo(-1.91,12.3);arch.lineTo(0,13.69);arch.lineTo(1.91,12.3);arch.closePath()
  if(!mats.has(white))mats.set(white,new T.MeshLambertMaterial({color:white}))
  const cap=new T.Mesh(new T.ExtrudeGeometry(arch,{depth:.42,bevelEnabled:false}),mats.get(white));cap.position.set(g,0,-.15);group.add(cap)
  for(const [a,b,c] of canopies){
    const x=(a+b)/2,w=b-a;const canopy=box(c,x,3.24,1.64,w,.10,3.04);canopy.rotation.x=.14
    box(c,x,3.02,3.1,w,.18,.10)
    for(const p of postXs([a,b])){const floor=surface(p,postDepth);box(metal,p,(floor+3.03)/2,postDepth,postWidth,3.03-floor,postWidth,'awning-post')}
  }
  for(const x of [-18.1,4.4,24.5]){
    box(metal,x,2.90,.17,.07,.44,.27);box(metal,x,3.06,.34,.07,.07,.36)
    box(0xf9c772,x,2.83,.47,.19,.27,.17);for(const y of [2.65,2.99])box(metal,x,y,.47,.23,.051,.21)
  }
  return group
}

// Opposite, low market range. Ordinary upper-storey bays would erase the
// contrast seen in the westward winter photo. This is not a shop inventory.
function market(L,surface) {
  const group=new T.Group(), wall=0xd1c4a1, stone=0xe7deca, iron=0x383c39, roof=0x635654
  const box=(c,x,y,z,w,h,d)=>{
    if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c}))
    const m=new T.Mesh(cube,mats.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m
  }
  const N=24, step=L/N;
  box(wall,0,.43,-.25,L,5.55,.44);box(stone,0,3.13,.055,L,.14,.25)
  for(let i=0;i<N;i++){const x=-L/2+step*(i+.5), y=surface(x,0)
    const bottom=y+.4; const top=2.78
    if(top>bottom+.3){
      box(stone,x,(bottom+top)/2,.05,2.68,top-bottom+.16,.18)
      box(0x34424a,x,(bottom+top)/2,.16,2.44,top-bottom,.10)
      for(const k of [-1,0,1])box(iron,x+k*1.18,(bottom+top)/2,.228,.065,top-bottom,.04)
    }
    if(i%4===0){box(iron,x+1.7,2.42,.23,.05,.55,.43);box(0xf9c772,x+1.7,2.23,.40,.13,.23,.13)}
  }
  for(const [at,col] of [[-.30,0xe1c78f],[-.10,0xc2c6bc],[.22,0xe1d2b1]]){
    const x=at*L,w=5.7,h=2.0, tri=new T.Shape()
    tri.moveTo(-w/2,0);tri.lineTo(0,h);tri.lineTo(w/2,0);tri.closePath()
    if(!mats.has(col))mats.set(col,new T.MeshLambertMaterial({color:col}))
    const m=new T.Mesh(new T.ExtrudeGeometry(tri,{depth:1.24,bevelEnabled:false}),mats.get(col));m.position.set(x,3.9,-1.07);group.add(m)
    box(col,x,3.77,-.48,w,.55,1.26)
    box(0x34424a,x,4.25,.19,1.25,.80,.09)
    for(const sign of [-1,1]){const a=box(roof,x+sign*w/4,3.92+h/2,-.46,Math.hypot(w/2,h)+.29,.15,1.60);a.rotation.z=-sign*Math.atan2(h,w/2)}
  }
  return group
}
