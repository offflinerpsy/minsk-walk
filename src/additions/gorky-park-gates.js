import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  gorky, gateAt, gateLocal, stair, thresholdFloor,
  parkBridgeAt, bridgeDeckHalf, parkBridgeLength, bridgeTop, fixedIronBays,
} from '../gorkyGround.js'

const tan = 0xb3aa96, stone = 0xd4c9b1, bright = 0xe6d9bf, worn = 0xa59881,
  recess = 0x756858, paving = 0xa19b91, zinc = 0x87949b, zincSeam = 0x5e6b6e,
  iron = 0x3b3b37, plinth = 0x837b6b, plaster = 0xc5baa5, lampShade = 0xffeac7
export const gorkyUrns = [-15.6,-12.48,-10.86,-6.23,-1.73,2.88,7.39,11.78,13.46,16.32]
const point = (u,y,v) => { const [x,z] = gateAt(u,v); return new T.Vector3(x,y,z) }
const gY = (ground, u, v) => ground(...gateAt(u,v))
const segments = 24
const panelWidth = 20.9
// Body sections have conspicuous rims and a lobed belly, not round balls.
const vase = [[0,.22],[.10,.25],[.15,.17],[.28,.16],[.36,.27],[.45,.36],
  [.6,.48],[.74,.51],[.86,.44],[.94,.39],[1.03,.49],[1.1,.41],[1.14,.40]]

function surfaces(group) {
  const stack = new Map()
  const R = Math.atan2(-gorky.axis[1], gorky.axis[0])
  function keep(c,g) {
    // Geometry builders share one attribute layout before the material batches are joined.
    g.deleteAttribute('uv')
    const v = g.index ? g.toNonIndexed() : g
    if (v !== g) g.dispose()
    if (!stack.has(c)) stack.set(c,[])
    stack.get(c).push(v)
  }
  function placed(c,g,u,y,v,yaw=0) {
    g.rotateY(R+yaw)
    const p=point(u,y,v)
    g.translate(p.x,p.y,p.z)
    keep(c,g)
  }
  const box = (c,u,y,v,w,h,d,yaw) => {
    if (Math.min(w,h,d)>.0001) placed(c,new T.BoxGeometry(w,h,d),u,y,v,yaw)
  }
  const ring = (c,u,v,base,rows,n=segments) => placed(c,new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),n),u,base,v)
  function cyl(c,u,v,lo,hi,r1,r2=r1,n=segments) {
    if (hi>lo) placed(c,new T.CylinderGeometry(r2,r1,hi-lo,n),u,(lo+hi)/2,v)
  }
  function rod(c,p,q,r,n=8,r2=r) {
    const a=new T.Vector3(...p), b=new T.Vector3(...q), d=b.clone().sub(a), len=d.length()
    if (len<1e-5)return
    const g=new T.CylinderGeometry(r2,r,len,n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
    g.translate(...a.add(b).multiplyScalar(.5))
    keep(c,g)
  }
  function link(c,u,y,v,A,Y,V,r,n,r2=r) {
    rod(c,point(u,y,v).toArray(),point(A,Y,V).toArray(),r,n,r2)
  }
  function poly(c,coords) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(coords.flat(),3))
    g.computeVertexNormals()
    keep(c,g)
  }
  function done() {
    for(const [c,gs] of stack) {
      const out=mergeGeometries(gs,false)
      const material=new T.MeshLambertMaterial({color:c,side:T.DoubleSide,
        ...(c===lampShade?{emissive:0xffe5b5,emissiveIntensity:.19}:{})})
      const m=new T.Mesh(out,material)
      m.castShadow=c!==paving
      m.receiveShadow=true
      group.add(m)
      for(const g of gs) g.dispose()
    }
  }
  return {placed,box,ring,cyl,rod,link,poly,done}
}
// Common relief pattern visible in dated street photos. Count the photographed
// swags instead of fitting the old generic triplets; keep the unreadable motifs coarse.
function deco(m, u, y, v, width, face) {
  const z=(t)=>v+face*t
  const band=(c,h,d)=>m.box(c,u,y+h,z(d),width-.08,.112,.10)
  band(bright,.65,.07);band(worn,.46,.06);band(stone,-.51,.065)
  const arc=(cx,span,baseline,sag,r,n,first,last)=>{
    let prev=null
    for(let i=0;i<=n;i++){
      const t=i/n, xx=cx+(t-.5)*span,h=y+baseline-Math.sin(Math.PI*t)*sag
      if(prev)m.link(i%2?first:last,prev[0],prev[1],z(.125),xx,h,z(.125),r,7)
      if(i%2&&r>.047)m.box(bright,xx,h-.027,z(.165),.058,.104,.070)
      prev=[xx,h]
    }
  }
  for(let s=-2;s<=2;s++){
    const x=u+s*width*.178
    arc(x,width*.168,.41,.16,.038,9,bright,stone)
    m.box(stone,x,y+.385,z(.149),.15,.105,.076)
  }
  for(const s of [-1,1]){
    const x=u+s*width*.221
    arc(x,width*.42,.025,.46,.061,22,bright,stone)
    // Axis of this shallow disk is horizontal, perpendicular to the pylon face.
    const medallion=new T.CylinderGeometry(.139,.139,.045,14).rotateX(Math.PI/2)
    m.placed(bright,medallion,x,y+.065,z(.147))
    const rim=new T.TorusGeometry(.142,.024,5,12)
    m.placed(stone,rim,x,y+.065,z(.165))
  }
  for(const x of [u-width*.44,u,u+width*.44]){
    m.link(bright,x,y+.11,z(.14),x,y-.359,z(.152),.043,7,.060)
  }
}
function streetPylonBand(m,u,y,v,width) {
  // Vent-like insets are sculpted as blind pockets; no walkable opening is inferred.
  const h=1.50, span=width*.116, offset=width*.131, max=width*.5+.095
  for(const [left,right] of [[-max,-offset-span/2],[-offset+span/2,offset-span/2],[offset+span/2,max]])
    m.box(bright,u+(left+right)/2,y+h,v+.052,right-left,.69,.174)
  m.box(bright,u,y+h+.356,v+.075,width+.24,.148,.206)
  m.box(stone,u,y+h-.371,v+.079,width+.26,.151,.218)
  for(const d of [-offset,offset]){
    m.box(recess,u+d,y+h,v+.024,span,.54,.056)
    for(const s of [-1,1])
      m.box(plaster,u+d+s*span*.437,y+h,v+.094,.068,.563,.090)
  }
  for(let i=0;i<18;i++){
    const a=-max+.14+(width+.095)*i/17
    if(Math.abs(Math.abs(a)-offset)<span/2+.02)continue
    m.box(stone,u+a,y+h-.19,v+.154,.091,.057,.033,0)
  }
}
function ion(m,u,v,base,head,pavilion=false) {
  const r = pavilion ? .345 : .719
  const w = pavilion ? 1.10 : gorky.columnBaseWidth
  const baseH=base+(pavilion?.36:.59)
  m.box(plinth,u,base-.04,v,w,.19,w)
  m.box(stone,u,base+.109,v,w*.91,.111,w*.91)
  m.ring(stone,u,v,base,[[0,w*.459],[.12,w*.459],[.18,r*.90],
    [.23,r*.89],[.29,r*1.19],[.36,r*1.22],[.42,r],[.50,r]].map(([y,r])=>[y*(pavilion?.69:1),r]))
  m.ring(tan,u,v,baseH,[[0,r],[head-baseH-.68,r*.83],[head-baseH-.53,r*.85]])
  m.ring(stone,u,v,head-.62,[[0,r*.87],[.13,r*.87],[.21,r*.97],[.30,r*1.09],[.37,r*1.10]])
  m.box(bright,u,head-.12,v,w*1.08,.240,w*1.11)
  for(const face of [-1,1]){
    for(const side of [-1,1]){
      // Spiral capital facing both street and park. A fast 3D relief, not a flat decal.
      const y0=head-.36,v0=v+face*r*.96,uu=u+side*r*.84
      for(let i=0;i<15;i++){
        const a=i*.38,b=a+.38,r0=r*(.33-.014*i),r1=r*(.316-.014*i)
        m.link(bright,uu+r0*Math.cos(a),y0+r0*Math.sin(a),v0,uu+r1*Math.cos(b),y0+r1*Math.sin(b),v0,
          pavilion?.021:.044,6)
      }
    }
  }
}
function rail(m,ground) {
  const dark=0x333b36
  for(const side of [...gorky.fences,...fixedIronBays])for(let i=1;i<side.length;i++){
    const [u,v]=side[i-1], [p,q]=side[i], L=Math.hypot(p-u,q-v)
    if(L<.15)continue
    const y=(u,v)=>thresholdFloor(u,v,ground)+.06
    const a=y(u,v), b=y(p,q)
    for(const h of [.17,1.37])m.link(dark,u,a+h,v,p,b+h,q,.034,6)
    for(let k=0;k<=Math.ceil(L/.17);k++){
      const t=k/Math.ceil(L/.17), x=u+t*(p-u), z=v+t*(q-v), floor=y(x,z)
      m.link(dark,x,floor+.178,z,x,floor+1.59,z,.015,5)
      m.link(dark,x,floor+1.50,z,x,floor+1.61,z,.046,4,.001)
    }
    for(let k=0;k<=Math.ceil(L/3.1);k++){
      const t=k/Math.ceil(L/3.1), x=u+t*(p-u), z=v+t*(q-v), floor=y(x,z)
      m.box(dark,x,floor+.82,z,.096,1.6,.104)
      m.box(stone,x,floor+1.65,z,.158,.075,.153)
    }
  }
}
function mainGate(m,ground) {
  const base=gY(ground,0,stair.lower)+stair.rise
  const y=(x)=>base+x
  const roof=gorky.modelHeights
  for(const c of gorky.columns){const [u,v]=c.center;ion(m,u,v,thresholdFloor(u,v,ground),y(roof.columnTop))}
  for(const p of gorky.pylons) {
    const [u0,u1]=p.u,[v0,v1]=p.v
    const u=(u0+u1)/2,v=(v0+v1)/2,w=u1-u0,d=v1-v0
    const foot=Math.min(...[u0,u1].flatMap(a=>[v0,v1].map(b=>gY(ground,a,b))))-.16
    const beam=y(roof.columnTop)
    m.box(plaster,u,(foot+beam)/2,v,w,beam-foot,d)
    m.box(plinth,u,foot+.52,v,w+.20,1.12,d+.20)
    m.box(worn,u,foot+1.12,v,w+.28,.16,d+.28)
    m.box(stone,u,foot+1.28,v,w+.35,.17,d+.35)
    for(const [top,h,out,c] of [[6.32,.17,.12,worn],[7.61,.15,.18,bright],[8.10,.17,.23,bright],[8.45,.33,.32,stone]]) m.box(c,u,y(top),v,w+out,h,d+out)
    deco(m,u,y(7.05),v0,w,-1);deco(m,u,y(7.05),v1,w,1)
    streetPylonBand(m,u,foot,v1,w)
    // The two flank faces are closed; relief and frames only, no fictitious entry.
    for(const s of [-1,1]) {
      const x = s<0?u0:u1
      m.box(worn,x+s*.032,y(5.84),v,.086,1.10,1.20)
      m.box(bright,x+s*.073,y(5.84),v,.042,.94,1.01)
      for(let j=-2;j<=2;j++)m.box(stone,x+s*.105,y(7.18),v+j*.72,.045,.38,.201)
    }
  }
  m.box(recess,.23,y(8.56),1.67,32.14,.28,6.83)
  // Night street→park film at 00:45 confirms rectangular soffit frames
  // and their compact luminaires. Three central bays are indicated, not surveyed.
  const openings=[...gorky.columns].filter(c=>c.center[1]<1).map(c=>c.center[0]).sort((a,b)=>a-b)
  for(let i=1;i<=3;i++){
    const u0=openings[i],u1=openings[i+1],u=(u0+u1)/2,W=u1-u0-.42
    for(const [k,c] of [[0,stone],[1,worn]]){
      const width=W-.20*k, front=-.67+.10*k, back=3.99-.10*k, depth=back-front
      for(const x of [u-width/2,u+width/2])m.box(c,x,y(8.407-.026*k),1.66,.089,.057,depth)
      for(const z of [front,back])m.box(c,u,y(8.407-.026*k),z,width,.057,.09)
    }
    m.cyl(lampShade,u,1.66,y(8.381),y(8.432),.115,.115,12)
  }
  m.box(stone,.18,y(8.83),1.68,32.45,.47,7.28)
  m.box(tan,.22,y(9.57),1.69,31.96,1.22,7.04)
  m.box(stone,.23,y(10.25),1.68,32.31,.19,7.34)
  m.box(worn,.23,y(10.53),1.68,32.47,.32,7.53)
  m.box(stone,.23,y(10.79),1.68,32.75,.25,7.84)
  m.box(bright,.23,y(11.07),1.68,33.1,.28,8.06)
  m.box(worn,.23,y(11.235),1.68,32.74,.12,7.87)
  const run=[-15.77,-11.23,11.96,16.46], balusters=54
  const posts=[...gorkyUrns]
  for(const side of [-1,1]){
    const v=1.69+3.31*side
    m.box(stone,.34,y(11.33),v,32.43,.191,.51)
    m.box(bright,.34,y(12.16),v,32.43,.135,.48)
    m.box(tan,(run[0]+run[1])/2,y(11.74),v,run[1]-run[0],.72,.42)
    m.box(tan,(run[2]+run[3])/2,y(11.74),v,run[3]-run[2],.72,.42)
    for(let i=0;i<balusters;i++) {
      const u=run[1]+(i+.5)*(run[2]-run[1])/balusters
      if(posts.some(p=>Math.abs(p-u)<.31))continue
      m.ring(bright,u,v,y(11.385),[[0,.09],[.13,.09],[.23,.145],[.37,.13],[.57,.066],[.67,.078],[.69,.10]],8)
    }
    for(const u of posts) {
      m.box(stone,u,y(11.79),v,.51,.76,.57)
      m.box(bright,u,y(12.23),v,.655,.178,.67)
    }
  }
  for(const side of [-1,1]) for(const u of gorkyUrns) {
    const v=1.69+3.31*side
    m.box(stone,u,y(12.46),v,.60,.43,.65)
    m.box(bright,u,y(12.685),v,.72,.135,.74)
    m.ring(stone,u,v,y(12.68),vase,20)
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7
      m.link(bright,u+Math.sin(a)*.323,y(13.17),v+Math.cos(a)*.323,u+Math.sin(a)*.476,y(13.42),v+Math.cos(a)*.476,.016,5)
    }
  }
  // Five exposed risers and the portal floor, all using the same analytic floor.
  const slab=(u0,u1,v0,v1,yf)=>{
    const a=point(u0,yf(u0,v0),v0).toArray(), b=point(u1,yf(u1,v0),v0).toArray(),
      c=point(u1,yf(u1,v1),v1).toArray(), d=point(u0,yf(u0,v1),v1).toArray()
    m.poly(paving,[a,b,c,a,c,d])
  }
  const w=stair.width/2, du=stair.width/32, step=(stair.upper-stair.lower)/stair.count
  for(let i=0;i<32;i++){
    const u=-w+i*du,U=u+du
    for(let e=0;e<stair.count;e++){
      const v=stair.lower+e*step,V=stair.lower+(e+1)*step
      const plate=(h)=>gY(ground,h,stair.lower)+(e+1)*stair.rise/stair.count
      slab(u,U,v,V,plate)
      const a=point(u,plate(u),v).toArray(),b=point(U,plate(U),v).toArray(),
        c=point(U,plate(U)-stair.rise/stair.count,v).toArray(),d=point(u,plate(u)-stair.rise/stair.count,v).toArray()
      m.poly(worn,[a,b,c,a,c,d])
    }
    for(let i=0;i<28;i++){
      const v=stair.upper + (13-stair.upper)*i/28,V=stair.upper + (13-stair.upper)*(i+1)/28
      slab(u,U,v,V,(u,v)=>thresholdFloor(u,v,ground)+.016)
    }
  }
  return {y,plotWidth:panelWidth}
}
function pavilions(m,ground) {
  const top=gorky.modelHeights.pavilion
  for(const P of gorky.pavilions) {
    const [u,v]=P.center, base=gY(ground,u,v)
    const y=(h)=>base+h
    m.cyl(plinth,u,v,y(-.22),y(.107),3.29,3.29,36)
    m.cyl(stone,u,v,y(.107),y(.19),3.32,3.33,36)
    pavilionCore(m,P,base)
    for(const {center:[a,b]} of P.columns)ion(m,a,b,y(.18),y(4.78),true)
    m.ring(stone,u,v,y(4.62),[[0,3.48],[.13,3.50],[.19,3.61],[.29,3.60],[.38,3.62],[.62,3.62],[.73,3.73],[.81,3.79]],36)
    m.ring(tan,u,v,y(4.9),[[0,3.595],[.065,3.63],[.37,3.63],[.42,3.64]],36)
    for(let i=0;i<64;i++){
      const t=i*Math.PI/32
      m.box(bright,u+Math.sin(t)*3.633,y(5.275),v+Math.cos(t)*3.633,.114,.141,.133,t)
    }
    const shell=[[5.41,3.75],[5.54,3.74],[5.90,3.43],[6.22,3.15],[6.61,2.55],
      [6.88,1.67],[6.98,1.0],[7.00,.76]]
    m.ring(zinc,u,v,base,shell,36)
    for(let i=0;i<18;i++){
      const t=i*Math.PI/9
      for(let j=1;j<shell.length;j++) {
        const [h,r]=shell[j-1], [H,R]=shell[j]
        const sn=Math.sin(t), cs=Math.cos(t)
        m.link(zincSeam,u+(r+.014)*sn,y(h),v+(r+.014)*cs,u+(R+.014)*sn,y(H),v+(R+.014)*cs,.018,6)
      }
    }
    m.cyl(zincSeam,u,v,y(6.985),y(top),.77,.61,24)
  }
}

// One *blind* recess on the documented avenue-facing side (+v). No mirrored
// opening on the alley side. The two CC BY-SA photos differ in proportion;
// dimensions below are drawing estimates, not an architectural survey.
function pavilionCore(m,P,base) {
  const [u,v]=P.center, R=1.15, floor=.16, ceiling=4.68
  const east=P.id===1144927252
  const width=east?.91:.83, half=width/2, sill=east?.46:.56,
    crown=east?2.99:2.86, spring=crown-half, depth=east?.27:.235
  const t0=Math.asin(half/R), front=x=>Math.sqrt(R*R-x*x)
  const inside=R-depth
  const at=(x,h,z)=>point(u+x,base+h,v+z).toArray()
  const strip=(colour,a,b,c,d)=>m.poly(colour,[a,b,c,a,c,d])
  // Back, side and lower/upper solid wall all belong to the actual mesh;
  // no full-height facade remains behind or in front of the recess mouth.
  for(let j=0;j<32;j++){
    const t=t0+(2*Math.PI-2*t0)*j/32,T=t0+(2*Math.PI-2*t0)*(j+1)/32
    const x=R*Math.sin(t),X=R*Math.sin(T),z=R*Math.cos(t),Z=R*Math.cos(T)
    strip(plaster,at(x,floor,z),at(X,floor,Z),at(X,ceiling,Z),at(x,ceiling,z))
  }
  for(let j=0;j<32;j++){
    const t=j*Math.PI/32,T=(j+1)*Math.PI/32,
      x=-half*Math.cos(t),X=-half*Math.cos(T),z=front(x),Z=front(X),
      h=spring+half*Math.sin(t),H=spring+half*Math.sin(T)
    strip(plaster,at(x,floor,z),at(X,floor,Z),at(X,sill,Z),at(x,sill,z))
    strip(plaster,at(x,h,z),at(X,H,Z),at(X,ceiling,Z),at(x,ceiling,z))
    strip(0xa99b85,at(x,sill,inside),at(X,sill,inside),at(X,H,inside),at(x,h,inside))
    strip(stone,at(x,sill,z),at(X,sill,Z),at(X,sill,inside),at(x,sill,inside))
    strip(worn,at(x,h,inside),at(X,H,inside),at(X,H,Z),at(x,h,z))
  }
  for(const x of [-half,half])
    strip(worn,at(x,sill,front(x)),at(x,sill,inside),at(x,spring,inside),at(x,spring,front(x)))
  // Discs close the core where it meets the base and pavilion ceiling.
  m.cyl(plaster,u,v,base+floor-.01,base+floor,R,R,48)
  m.cyl(plaster,u,v,base+ceiling,base+ceiling+.01,R,R,48)
}

function footbridge(m,ground) {
  // Bridge 167533238, not the wooden bridge at the attractions.
  const L=parkBridgeLength, w=bridgeDeckHalf, y=(s)=>bridgeTop(s,ground)
  const at=(s,t,h)=>{const [x,z]=parkBridgeAt(s,t);return [x,y(s)+h,z]}
  for(let i=0;i<40;i++){
    const s=L*i/40,e=L*(i+1)/40, top=[at(s,-w,-.002),at(e,-w,-.002),at(e,w,-.002),at(s,w,-.002)]
    m.poly(paving,[top[0],top[1],top[2],top[0],top[2],top[3]])
    for(const t of [-w,w]){
      const a=at(s,t,-.002),b=at(e,t,-.002),c=at(e,t,-.25),d=at(s,t,-.25)
      m.poly(stone,[a,b,c,a,c,d])
    }
    for(let j=-3;j<=3;j++){
      const t=j*(w*.25)+(i%2?.16:0)
      if(Math.abs(t)<w-.02)m.rod(worn,at(s,t,.002),at(e,t,.002),.005,4)
    }
    m.rod(worn,at(s,-w+.017,.002),at(s,w-.017,.002),.006,4)
  }
  for(const side of [-1,1]){
    const edge=(w-.08)*side
    for(let i=0;i<100;i++){
      const s=L*i/99
      m.rod(iron,at(s,edge,.16),at(s,edge,1.07),.021,5)
      if(i>0)for(const h of [.16,1.08])m.rod(iron,at(L*(i-1)/99,edge,h),at(s,edge,h),h>1?.041:.024,5)
    }
    for(let i=0;i<11;i++){
      const s=L*i/10
      m.rod(iron,at(s,edge,.012),at(s,edge,1.12),.050,8)
      const finial=new T.SphereGeometry(.074,8,5)
      const [fx,fy,fz]=at(s,edge,1.155)
      const [u,v]=gateLocal(fx,fz)
      m.placed(iron,finial,u,fy,v)
    }
  }
}
export function installGorky(scene, ground, { riverSpan = true } = {}) {
  const existing = scene.getObjectByName('Gorky Park entrance, 11788611')
  if (existing) return existing
  const g=new T.Group()
  g.name='Gorky Park entrance, 11788611'
  const m=surfaces(g)
  const {y,plotWidth}=mainGate(m,ground)
  rail(m,ground)
  m.done()
  // Split the masonry, pavilions and river span into separate spatial batches.
  // An ordinary avenue view need not draw the detailed bridge behind the visitor.
  const roofGroup=new T.Group(), bridgeGroup=new T.Group()
  roofGroup.name='Gorky Park pavilions'
  bridgeGroup.name='park footbridge 167533238'
  const pav=surfaces(roofGroup), span=surfaces(bridgeGroup)
  pavilions(pav,ground)
  if (riverSpan) footbridge(span,ground)
  pav.done()
  span.done()
  g.add(roofGroup,bridgeGroup)
  // Readable open-geometry signage, front only. Text/transliteration checked
  // against the restored 2026 plaque; the original drawn letterforms were not traced.
  const image=document.createElement('canvas')
  image.width=1600; image.height=160
  const c=image.getContext('2d')
  c.clearRect(0,0,image.width,image.height)
  c.font='italic 104px serif'; c.textBaseline='middle'; c.textAlign='center'
  c.lineWidth=2.25;c.strokeStyle='#9d9783';c.fillStyle='#f6f1df'
  const name='Центральный Детский Парк'
  c.strokeText(name,800,80,1560);c.fillText(name,800,80,1560)
  const texture=new T.CanvasTexture(image);texture.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshLambertMaterial({map:texture,transparent:true,alphaTest:.08,side:T.FrontSide})
  const sign=new T.Mesh(new T.PlaneGeometry(plotWidth,1.74),mat)
  const p=point(.16,y(9.50),5.33)
  // Plane +Z points toward the avenue (+v); +X then reads back along the façade.
  sign.rotation.y=Math.atan2(gorky.axis[1],-gorky.axis[0])
  sign.position.copy(p)
  g.add(sign)
  scene.add(g)
  return g
}
