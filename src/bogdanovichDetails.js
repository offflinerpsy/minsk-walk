// Small independent details only for the two surveyed OSM ways at 7А and 9А.
// The letter strokes are original linework, not a photo/sign texture.
import * as T from 'three'
const cube=new T.BoxGeometry(), face=new T.PlaneGeometry(), mats=new Map()
function box(g,color,x,y,z,w,h,d,shape=cube) {
  if(!mats.has(color)) mats.set(color,new T.MeshLambertMaterial({color}))
  const m=new T.Mesh(shape,mats.get(color)); m.scale.set(w,h,d); m.position.set(x,y,z); g.add(m);return m
}
const ink=0x292925, iron=0x303234, ochre=0xe6bd76, cream=0xffe8b9, glass=0x34424a
const glyph={
 'М':['00 06 23 46 40'],'У':['06 23 46','23 10'],'З':['06 36 45 43 32 42 41 30 00','12 32'],'Е':['46 06 00 40','03 33'],'Й':['00 06','00 46 40','17 28 37'],'Б':['46 06 00 30 41 42 33 03'],'А':['00 26 40','12 32'],'Г':['00 06 46'],'Д':['00 04 15 16 36 30','00 40','00 0-1','40 4-1'],'Н':['00 06','03 43','40 46'],'О':['10 30 41 45 36 16 05 01 10'],'В':['00 06 36 45 44 33 03','33 42 41 30 00'],'І':['20 26','10 30','16 36'],'Ч':['06 03 12 42','46 40'],'9':['10 30 42 45 36 16 05 03 12 32 44'],'.':['20 21']}
export const museumLegend = 'МУЗЕЙ М. БАГДАНОВІЧА'
export const museumLanternOffset = 1.68
export const museumRail = { left:-1.26, right:1.26, y:2.12, z:2.32, height:1.02, divisions:12 }

function lettering(g, text, cx,y,z,unit,color=ink,verticalUnit=unit,mark=false) {
  const sx=cx-(text.length*6-2)*unit/2
  for (const [i,c] of [...text].entries()) for(const path of glyph[c]||[]) {
    const points=path.split(' ').map(s=>[+s[0],Number(s.slice(1))])
    for(let k=1;k<points.length;k++) {
      const [x1,y1]=points[k-1],[x2,y2]=points[k],dx=(x2-x1)*unit,dy=(y2-y1)*verticalUnit
      const m=box(g,color,sx+(6*i+(x1+x2)/2)*unit,y+(y1+y2)*verticalUnit/2,z,
        Math.hypot(dx,dy)+unit*.38,unit*(mark ? .90 : .74),.013,face)
      if (mark) m.userData.museumGlyph=i
      m.rotation.z=Math.atan2(dy,dx)
    }
  }
}
// Museum sign is installed before the risalit offset, together with its lanterns.
export function museumSign(g) {
  const plate=box(g,0xe6d9bd,0,5.131,.246,2.68,.318,.064)
  plate.name='museum-sign-background'
  // Preserve the local lantern wash when landmark materials are batched.
  plate.userData.museumSignWash=true
  lettering(g,museumLegend,0,5.008,.289,.0208,0x161915,.040,true)
  for(const side of [-1,1]) box(g,0x6b5c4c,side*1.34,3.57,.236,.62,.48,.065)
}

// Forge each curl in the rail plane. Start on a real vertical post's centreline;
// the circular end turns inside a two-bay span rather than floating in front.
export function museumScrolls(g) {
  const {left,right,y,z,height,divisions}=museumRail
  const interval=(right-left)/divisions
  for(let i=0;i<divisions;i++) {
    const direction=i%2===0 ? 1 : -1
    const post=left+(i+(direction<0?1:0))*interval, row=y+height*.53
    const points=[]
    points.push(new T.Vector3(post,row,z))
    points.push(new T.Vector3(post+direction*.029,row+.049,z))
    points.push(new T.Vector3(post+direction*.059,row+.081,z))
    for(let j=0;j<=18;j++) {
      const t=j/18, angle=Math.PI*.61+Math.PI*1.78*t, radius=.084-.066*t
      points.push(new T.Vector3(post+direction*(.105+radius*Math.cos(angle)),row+radius*Math.sin(angle),z))
    }
    const curve=new T.CatmullRomCurve3(points), vertices=[], triangles=[], samples=16
    // Two crossed strips give the fine forged iron its profile from both sides
    // without taking the three historic elevations over their triangle budget.
    for(let flat=0;flat<2;flat++) {
      for(let k=0;k<=samples;k++) {
        const t=k/samples, p=curve.getPoint(t), tangent=curve.getTangent(t)
        for(const d of [-.011,.011])
          vertices.push(p.x+(flat?0:-tangent.y*d),p.y+(flat?0:tangent.x*d),z+(flat?d:0))
        if(k<samples) {
          const j=2*(flat*(samples+1)+k)
          triangles.push(j,j+2,j+1,j+2,j+3,j+1)
        }
      }
    }
    const band=new T.BufferGeometry()
    band.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    band.setIndex(triangles);band.computeVertexNormals()
    const mesh=box(g,iron,0,0,0,1,1,1,band)
    if(!mats.has('forged')) mats.set('forged',new T.MeshLambertMaterial({color:iron,side:T.DoubleSide}))
    mesh.material=mats.get('forged')
    mesh.name='museum-railing-scroll'
    mesh.userData.anchor=[post,row,z]
  }
}
// Replace only the hip triangle over 9A's photographed short street end.
// Extend the existing inner ridge to the midpoint of that eave, keeping the
// adjoining slopes, ridge height, footprint and all other roof faces intact.
const is9AEnd=(u,v,w)=>u<-.37 && u>-.51 && v>.85 && w>14
export function neighbourRoofFaces(id,hip) {
  if(id!==25327515) return hip
  const [verts,faces]=hip, out=verts.slice(), result=[]
  for(const face of faces) {
    const a=verts[face[0]], b=verts[face[1]], width=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(face.length!==3 || !is9AEnd((b[0]-a[0])/width,(b[1]-a[1])/width,width)) {result.push(face);continue}
    const mid=out.push([(a[0]+b[0])/2,(a[1]+b[1])/2,verts[face[2]][2]])-1
    result.push([face[0],mid,face[2]],[mid,face[1],face[2]])
  }
  return [out,result]
}
// P34 and P38 agree on a shallow triangular gable, projecting open iron
// balcony and a recessed rectangular opening. P34 also shows the smaller
// vent and blind round-headed niche; none give evidence for an interior.
function neighbourGable(g,width) {
  const eave=8, rise=4.0284, half=width/2, depth=.26, front=.09
  const shape=new T.Shape()
  shape.moveTo(-half,0);shape.lineTo(half,0);shape.lineTo(0,rise);shape.closePath()
  const rect=(x,y,w,h)=>{
    const p=new T.Path();p.moveTo(x,y);p.lineTo(x,y+h);p.lineTo(x+w,y+h);p.lineTo(x+w,y);p.closePath();return p
  }
  const portal={x:-.99,y:.065,w:1.32,h:2.36}, vent={x:.57,y:2.62,w:.42,h:.63}
  shape.holes.push(rect(portal.x,portal.y,portal.w,portal.h),rect(vent.x,vent.y,vent.w,vent.h))
  const ax=.99, aw=.96, ay=.065, ah=.81, p=new T.Path()
  p.moveTo(ax,ay);p.lineTo(ax,ay+ah);p.absarc(ax+aw/2,ay+ah,aw/2,Math.PI,0,true)
  p.lineTo(ax+aw,ay);p.closePath();shape.holes.push(p)
  const wall=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:12})
  const m=box(g,ochre,0,eave,front-depth,1,1,1,wall);m.name='9a-perforated-gable'
  const b=(name,c,x,y,z,w,h,d)=>{const m=box(g,c,x,y,z,w,h,d);m.name=name;return m}
  // A stopped, matte back plane; the visibly deep jambs are actual hole walls.
  b('9a-opening-back',0x695143,portal.x+portal.w/2,eave+portal.y+portal.h/2,front-depth-.018,portal.w+.02,portal.h+.02,.032)
  // At an oblique viewpoint most of a real recess is plaster reveal rather
  // than the back plane. Model its shaded returns, not a black decal.
  for (const side of [-1,1]) b('9a-opening-jamb',side<0?0xaf905f:0xa9895b,
    portal.x+(side<0?.008:portal.w-.008),eave+portal.y+portal.h/2,front-depth/2-.004,.016,portal.h,depth-.018)
  b('9a-opening-soffit',0x927b59,portal.x+portal.w/2,eave+portal.y+portal.h-.008,front-depth/2-.004,portal.w,.016,depth-.018)
  b('9a-vent-back',0x80694c,vent.x+vent.w/2,eave+vent.y+vent.h/2,front-depth-.018,vent.w+.02,vent.h+.02,.032)
  b('9a-niche-back',0xb99a63,ax+aw/2,eave+ay+(ah+aw/2)/2,front-depth-.018,aw+.02,ah+aw/2+.02,.032)
  for(const side of [-1,1]){
    const angle=-side*Math.atan2(rise,half),span=Math.hypot(half,rise)
    b('9a-raking-cornice',cream,side*half/2,eave+rise/2+.015,front,span+.13,.161,.28).rotation.z=angle
    b('9a-dark-verge',0x5e4a47,side*half/2,eave+rise/2+.14,front-.01,span+.22,.103,.36).rotation.z=angle
  }
  const cx=-.18, hw=1.10, zf=1.26, zr=.18, floor=eave+.015, top=floor+1.03
  for(const dz of [zr,zf]){
    b('9a-balcony-rim',iron,cx,floor-.042,dz,2*hw+.06,.10,.054)
    if(dz===zf)b('9a-rail-front',iron,cx,top,dz,2*hw+.065,.058,.052)
  }
  for(const sign of [-1,1]) {
    const x=cx+sign*hw
    b('9a-rim-return',iron,x,floor-.042,(zf+zr)/2,.052,.099,zf-zr)
    b('9a-rail-return',iron,x,top,(zf+zr)/2,.052,.058,zf-zr)
    for(let i=0;i<=3;i++) b('9a-side-baluster',iron,x,(top+floor)/2,zr+i*(zf-zr)/3,.039,top-floor,.039)
  }
  for(let i=1;i<8;i++) b('9a-front-baluster',iron,cx-hw+i*hw/4,(top+floor)/2,zf,.036,top-floor,.036)
  for(let i=0;i<=8;i++) b('9a-deck-open-iron',iron,cx-hw+i*hw/4,floor-.005,(zr+zf)/2,.046,.047,zf-zr)
  // P34/P38: the ladder hangs from the underside of the iron balcony and
  // stands ahead of the narrow masonry pier, not on or inside a window.
  const lx=.03, railZ=.65, low=2.68, railHalf=.23, railTop=floor-.04
  // The cross-member intersects both returns at its ends and the deck slats
  // above it. The two continuous stiles overlap it at their upper ends.
  b('9a-landing-crossmember',iron,cx,floor-.065,railZ,2*hw+.035,.085,.075)
  for(const dx of [-railHalf,railHalf]){
    const x=lx+dx
    b('9a-ladder-rail',iron,x,(railTop+low)/2,railZ,.055,railTop-low,.050)
    for(const y of [3.49,5.43,7.13]){
      b('9a-ladder-anchor-plate',iron,x,y,.235,.11,.15,.07)
      b('9a-ladder-standoff',iron,x,y,(.236+railZ)/2,.05,.043,railZ-.236)
    }
  }
  for(let y=low+.20;y<railTop-.12;y+=.37)
    b('9a-rung',iron,lx,y,railZ,railHalf*2+.014,.045,.043)
}

// Curved window heads below the balcony, not semicircular fanlights. Both
// 2020 photographs show two pairs, a head moulding following each opening
// and a separate shallow arched hood higher up. All dimensions are estimates.
function shortEndWindows(g,width){
  const bottom=3.10, shoulder=5.64, rise=.22, half=.77, front=.095, depth=.20
  const centres=[-.34,-.115,.115,.34].map(v=>v*width)
  const wall=new T.Shape();wall.moveTo(-width/2,-.8);wall.lineTo(width/2,-.8)
  wall.lineTo(width/2,8);wall.lineTo(-width/2,8);wall.closePath()
  const opening=(Path,cx,h,y,head,r)=>{
    const p=new Path();p.moveTo(cx-h,y);p.lineTo(cx-h,head)
    p.quadraticCurveTo(cx,head+r*2,cx+h,head);p.lineTo(cx+h,y);p.closePath();return p
  }
  const headBand=(h1,h2,y,r,thick)=>{
    const p=new T.Shape()
    p.moveTo(-h1,y);p.quadraticCurveTo(0,y+2*r,h1,y)
    p.lineTo(h2,y+thick);p.quadraticCurveTo(0,y+thick+2*r,-h2,y+thick)
    p.closePath();return p
  }
  const solid=(name,color,shape,z,extrude)=>{
    const part=box(g,color,0,0,z,1,1,1,new T.ExtrudeGeometry(shape,{depth:extrude,bevelEnabled:false,curveSegments:8}))
    part.name=name;return part
  }
  const part=(name,color,x,y,z,w,h,d)=>{const m=box(g,color,x,y,z,w,h,d);m.name=name;return m}
  for(const x of centres) wall.holes.push(opening(T.Path,x,half,bottom,shoulder,rise))
  solid('9a-lower-wall-four-holes',ochre,wall,front-depth,depth)
  for(const [i,x] of centres.entries()){
    const named=(label,m)=>{m.name='9a-window-'+label;m.userData.bay=i+1;return m}
    // The face of the sash is behind the wall. Offset its frame, then its
    // glazing, so an oblique ray sees a real reveal, not a flat dark patch.
    named('sash',solid('',0x5b463a,opening(T.Shape,x,half+.016,bottom-.014,shoulder+.008,rise),-.052,.03))
    named('pane',solid('',glass,opening(T.Shape,x,half-.068,bottom+.075,shoulder-.069,rise),-.021,.016))
    for(const side of [-1,1]) named('jamb',part('',cream,x+side*(half+.078), (shoulder+bottom)/2,front+.047,.156,shoulder-bottom,.100))
    named('head',solid('',cream,headBand(half,half+.156,shoulder,rise,.156),front-.002,.100)).position.x=x
    named('hood',solid('',cream,headBand(half+.13,half+.19,shoulder+.58,rise+.035,.120),front+.005,.146)).position.x=x
    named('hood-lip',solid('',0xf8e2b5,headBand(half+.168,half+.198,shoulder+.679,rise+.035,.045),front+.082,.090)).position.x=x
    named('sill',part('',0x9a8b76,x,bottom-.063,.199,2*half+.43,.126,.350))
    named('mullion',part('',0x514238,x,(bottom+shoulder+rise)/2,.019,.055,shoulder+rise-bottom,.044))
    for(const [height,thick] of [[shoulder-.52,.078],[bottom+.89,.048]])
      named('crossbar',part('',0x514238,x,height,.020,2*half-.09,thick,.048))
  }
  part('9a-centre-pier',0xf1d29d,0,3.59,.121,.73,8.78,.20)
}
// Three observed faces of the neighbouring yellow house, not the museum facade.
export function neighbourElevation(id,width,u,v) {
  if(id!==25327515) return null
  const longNorth=u>.86&&v>.35&&width>20, longSouth=u<-.87&&v<-.32&&width>20
  const shortEnd=is9AEnd(u,v,width)
  if(!longNorth&&!longSouth&&!shortEnd) return null
  const g=new T.Group(),z=.10; const b=(c,x,y,Z,w,h,d)=>box(g,c,x,y,Z,w,h,d)
  const win=(x,y,w,h)=>{
    b(cream,x,y,z,w+.39,h+.33,.21);b(0x6a5140,x,y,.238,w+.08,h+.06,.09)
    b(glass,x,y,.288,w-.12,h-.14,.065)
    b(0x4d4234,x,y,.344,.065,h,.045); b(0x4d4234,x,y+.12,.344,w,.065,.045)
    b(cream,x,y-h*.5-.11,.205,w+.46,.123,.34)
  }
  if(shortEnd) shortEndWindows(g,width)
  else b(ochre,0,3.60,-.04,width,8.8,.16)
  for(const y of [2.30,7.64,7.95]) b(cream,0,y,.13,width,.15,.32)
  for(const side of [-1,1]) b(cream,side*(width/2-.25),4.02,.18,.46,7.82,.37)
  if(!shortEnd) {
    for(let i=0;i<5;i++){ const x=width*(i-2)/5.6;win(x,4.71,1.28,2.55)
      if(i===0||i===2||i===4) b(cream,x,6.37,.19,1.9,.16,.27)
    }
    for(let i=0;i<4;i++){const x=(i-1.5)*width/4.4
      b(ochre,x,8.55,-.65,1.71,1.77,1.40);winDormer(x)
      b(0x704637,x,9.49,-.62,2.06,.17,1.86).rotation.x=-.065
    }
  } else {
    b(0x3b3731,width/2-.78,2.73,.20,.43,.49,.10)
    lettering(g,'9А',width/2-.78,2.64,.263,.028,cream)
    neighbourGable(g,width)
  }
  function winDormer(x){b(0x352c29,x,8.67,.07,1.27,1.04,.09);b(glass,x,8.68,.123,1.08,.89,.065);b(0x53483c,x,8.68,.164,.067,.9,.025)}
  if(longSouth){
    // Low retaining wall with an upper railing. Length is observed, not surveyed.
    const stone=0xa08b77, offset=2.10
    b(stone,0,.52,offset,width*.96,2.68,.47)
    // Small varied stone faces. The lower retaining edge and top course distinguish
    // this neighbour from the painted base of the museum across the court.
    const stoneColors=[0x908476,0x9d9181,0x82786e,0xb0a390]
    for(let row=0;row<5;row++) for(let j=0;j<21;j++) {
      const x=width*((j+.45+(row%2)*.34)/22-.485)
      b(stoneColors[(j*3+row*5)%4],x,-.65+row*.50,offset+.245,.77+.06*((j+row)%3),.453,.042)
    }
    b(0xbaa99a,0,1.89,offset,width*.97,.12,.55)
    for(let i=-20;i<=20;i++) b(iron,i*width/42,2.39,offset,.037,.93,.038)
    b(iron,0,2.86,offset,width*.96,.065,.058)
    for(let i=-2;i<=2;i++){
      const x=i*width/5.0
      b(0x684e3a,x,2.28,offset,.21,1.32,.21);b(cream,x,3.07,offset,.29,.24,.29)
      const globe=new T.SphereGeometry(.23,9,7)
      box(g,0xf9c772,x,3.36,offset,1,1,1,globe)
    }
  }
  return g
}
