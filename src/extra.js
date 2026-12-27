import * as T from 'three'

// Metres in the Minsk scene. Reference photos and assumptions in docs/extra.md.
const pi = Math.PI, sides = [-1, 1]
const cream = 0xeee9de, white = 0xfffbf1, shade = 0xb8ada1, plaster = 0xded8ca
const zinc = 0x545e60, sill = 0x85807a, iron = 0x272d30, bronze = 0x554637
const glass = 0x48606b, frame = 0x8a9998, brass = 0xb99760
const materials = new Map(), cube = new T.BoxGeometry(), sphere = new T.SphereGeometry(1, 10, 7)
const tube = new T.CylinderGeometry(1,1,1,8)

function frameAt(parent, x, z, yaw=0, y=0) {
  const g = new T.Group()
  g.position.set(x,y,z)
  g.rotation.y = yaw
  parent.add(g)
  return g
}
function radial(g,a,r) {
  return frameAt(g,Math.sin(a)*r,Math.cos(a)*r,a)
}
function mesh(g,c,geo,x,y,z,w=1,h=1,d=1) {
  if (!materials.has(c)) materials.set(c,new T.MeshStandardMaterial({
    color:c, roughness:c===glass ? .22 : .78, metalness:(c===bronze || c===brass) ? .33 : 0
  }))
  const m = new T.Mesh(geo,materials.get(c))
  m.scale.set(w,h,d)
  m.position.set(x,y,z)
  g.add(m)
  return m
}
function block(g,c,x,y,z,w,h,d) {
  return mesh(g,c,cube,x,y,z,w,h,d)
}
function oval(g,c,x,y,z,w,h,d) {
  return mesh(g,c,sphere,x,y,z,w,h,d)
}
function cylinder(g,c,x,y,z,rb,rt,h,n=16) {
  return mesh(g,c,new T.CylinderGeometry(rt,rb,h,n),x,y,z)
}
function rod(g,c,r,ax,ay,az,bx,by,bz) {
  const v = new T.Vector3(bx-ax,by-ay,bz-az)
  const m = mesh(g,c,tube,(ax+bx)/2,(ay+by)/2,(az+bz)/2,r,v.length(),r)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
}
function relief(g,c,xy,z,d) {
  const shape = new T.Shape(xy.map(v=>new T.Vector2(...v)))
  const geo = new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false})
  geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
  return mesh(g,c,geo,0,0,z-d/2)
}

// Thin window reveals and stone piers cast actual shadows on the drums.
function windowBay(g,x,y,z,w,h,large=false) {
  block(g,shade,x,y,z+.035,w+.25,h+.27,.17)
  block(g,glass,x,y,z+.13,w,h,.06)
  block(g,frame,x,y,z+.18,.075,h,.06)
  const bars = large ? 5 : 2
  for(let j=1;j<=bars;j++) block(g,frame,x,y+h*(j/(bars+1)-.5),z+.19,w,.065,.07)
  block(g,white,x,y-h*.5-.08,z+.18,w+.43,.16,.41)
  if(large) for(const s of sides) block(g,white,x+s*(w/2+.18),y,z+.18,.19,h+.4,.38)
}
function door(g,x,z) {
  block(g,iron,x,2.68,z,2.31,4.83,.26)
  for(const s of sides) {
    block(g,glass,x+s*.54,2.12,z+.15,.92,2.85,.06)
    block(g,brass,x+s*.17,1.9,z+.22,.055,.79,.09)
    block(g,glass,x+s*.54,4.35,z+.15,.92,1.04,.06)
    block(g,white,x+s*1.24,2.7,z+.03,.18,5.18,.4)
  }
  block(g,plaster,x,5.31,z+.09,2.8,.26,.5)
}

// The portico inscription uses an original, narrow monoline alphabet.
const glyph = {
  Н:'0004 0222 2024', А:'041024 0222', Ц:'00042420 2435', Ы:'0004141202 3034',
  Я:'2420000222 2204', Л:'04102024', Ь:'0004242202', К:'0004 200224',
  Д:'05033335 03102023', Э:'00202404 1222', М:'0400122024', І:'1014',
  Ч:'000222 2024', В:'0004242202 002022', Т:'0020 1014', Р:'0400202202',
  О:'0020240400', П:'04002024', Е:'20000424 0222', Б:'200004242202'
}
// Paths are stored as pairs (x,y) on a four-unit grid.
function inscription(g,line,base) {
  const spacing=.395
  for (let i=0;i<line.length;i++) {
    if(!glyph[line[i]]) continue
    const ox=(i-(line.length-1)*.5)*spacing-.105
    for (const path of glyph[line[i]].split(' ')) {
      for (let p=2;p<path.length;p+=2) {
        const x1=ox+path[p-2]*.105,y1=base-path[p-1]*.087
        const dx=ox+path[p]*.105-x1,dy=base-path[p+1]*.087-y1
        const bar=block(g,iron,x1+dx/2,y1+dy/2,56.28,Math.hypot(dx,dy)+.022,.045,.056)
        bar.rotation.z=Math.atan2(dy,dx)
      }
    }
  }
}

// Bronze silhouettes above the portico. Each figure has its own stance.
function figure(g,x,y,z,pose,side,scale) {
  const f=frameAt(g,x,z,0,y)
  f.scale.setScalar(scale)
  f.rotation.z=pose==='muse' ? -.32*side : -.035*side
  const cloak=pose==='muse' ? .85 : .61
  cylinder(f,bronze,0,1.13,0,cloak,.35,2.26,11).scale.z=.74
  oval(f,bronze,0,2.47,0,.47,.76,.33)
  oval(f,bronze,0,3.42,.02,.29,.39,.3)
  oval(f,iron,0,3.62,-.025,.314,.25,.318)
  for(let k=-2;k<=2;k++) rod(f,bronze,.075,k*cloak*.4,.06,.27,k*.1,2.96,.23)
  for(const s of sides) {
    const raised=pose==='apollo'||(s===side && pose==='muse')
    const hx=s*(raised ? 1.68 : .81),hy=raised ? 3.7 : 2.1
    rod(f,bronze,.155,s*.22,2.87,0,s*.94,raised ? 3.1 : 2.45,.1)
    rod(f,bronze,.123,s*.94,raised ? 3.1 : 2.45,.1,hx,hy,.27)
    if(pose==='apollo') mesh(f,bronze,new T.TorusGeometry(.29,.065,5,16),hx,hy+.27,.27)
    if(pose==='muse' && raised) {
      rod(f,bronze,.046,hx-s*.8,hy-.5,.27,hx+s*1.65,hy+1.9,.27)
      rod(f,bronze,.10,hx+s*1.45,hy+1.67,.27,hx+s*1.82,hy+2.19,.27)
    }
  }
}
function portico(g) {
  // The park drops about a metre toward the fountain. Unexposed steps sit below grade.
  for(let i=-11;i<3;i++) {
    const reach=Math.max(0,-i)*.38
    block(g,i===2 ? plaster : shade,0,.07+.14*i,49.5+reach*.5,
      19.2-.67*Math.max(0,i)+reach*.42,.14,17.6-.92*Math.max(0,i)+reach)
  }
  block(g,sill,0,-1.84,51.59,20.95,.6,21.77)
  block(g,plaster,0,3.93,42.43,16.72,7,.98)
  for(let j=-2;j<=2;j++) door(g,j*3,42.98)
  for(const s of sides) {
    block(g,cream,s*7.61,3.91,47.83,1.21,6.99,12.3)
    for(let k=0;k<3;k++) {
      const side=frameAt(g,s*8.23,45.4+3.29*k,s*pi/2)
      windowBay(side,0,3.81,0,1.76,4.17)
    }
  }
  for(let i=0;i<6;i++) {
    const x=(i-2.5)*3.01
    block(g,cream,x,3.85,55.28,1.33,6.89,1.46)
    block(g,shade,x,.55,55.28,1.43,.27,1.55)
    block(g,white,x,7.1,55.28,1.52,.36,1.71)
  }
  block(g,shade,0,7.35,48.55,16.51,.31,15.14)
  block(g,cream,0,8.51,48.44,16.69,2.08,15.59)
  block(g,white,0,7.59,48.55,16.86,.22,15.68)
  block(g,white,0,9.56,48.47,17.12,.41,16.18)
  block(g,zinc,0,9.83,48.47,17.14,.14,16.2)
  inscription(g,'НАЦЫЯНАЛЬНЫ АКАДЭМІЧНЫ',9.16)
  inscription(g,'ВЯЛІКІ ТЭАТР ОПЕРЫ І БАЛЕТА',8.53)
  block(g,bronze,0,10.09,54.76,9.75,.4,1.93)
  figure(g,0,10.26,54.9,'apollo',1,1.33)
  for(const s of sides) figure(g,s*2.64,10.25,54.76,'muse',s,1.04)
}

function opera(g) {
  // Four setback storeys on the park side of the stage house.
  const half = new T.CylinderGeometry(1,1,1,80,1,false,-pi/2,pi)
  function band(c,r,base,h) { mesh(g,c,half,0,base+h/2,0,r,h,r) }
  for(const [r,base,top] of [[42.7,0,9],[39.6,9,20],[31.9,20,25],[24.2,25,38]]) {
    band(cream,r,base,top-base-.49)
    band(plaster,r+.19,top-1.56,.26)
    band(shade,r+.24,top-.87,.19)
    band(white,r+.55,top-.68,.59)
    band(zinc,r+.57,top-.09,.12)
  }
  band(sill,42.87,-2.1,2.65)
  block(g,cream,0,22.45,-.2,63.71,4.96,.4)
  band(white,42.94,.55,.23)
  band(white,24.37,32.73,.32)
  band(white,24.37,33.41,.12)
  for(let i=-16;i<=16;i++) {
    const a=i*pi/33, fac=radial(g,a,0)
    if(Math.abs(i)>2) windowBay(fac,0,4.49,42.69,1.68,4.93)
    windowBay(fac,0,14.3,39.58,1.94,8.1,true)
    const pier=radial(g,a+pi/66,0)
    block(pier,white,0,4.24,42.76,.66,7.27,.57)
    block(pier,white,0,14.07,39.73,.68,10.13,.74)
    for(const h of [9.48,18.39]) block(pier,plaster,0,h,39.83,.91,.59,.88)
  }
  for(let i=-16;i<=16;i++) {
    const fin=radial(g,i*pi/33,0)
    block(fin,white,0,22.12,31.94,.59,4.17,.5)
    block(fin,white,0,31.19,24.29,.39,12.41,.43)
    block(fin,plaster,0,36.85,24.36,.55,.68,.63)
  }
  for(const s of sides) for(const deg of [22,60]) {
    const bay=radial(g,s*deg*pi/180,0)
    block(bay,sill,0,-.85,44,5.1,2.5,3.33)
    block(bay,plaster,0,4.16,43.92,5.02,8.32,2.8)
    door(bay,0,45.32)
    for (const sign of sides) block(bay,white,sign*2,4.34,45.34,.69,8.68,.87)
    block(bay,white,0,8.63,44.39,5.42,.63,3.53)
    block(bay,cream,0,13.88,40.48,4.46,10.04,2.44)
    block(bay,white,0,18.95,40.54,4.8,.5,2.72)
    block(bay,white,0,9.21,43.39,3.95,.68,3.42)
    figure(bay,0,9.54,43.61,'standing',s,1.48)
  }
  // Orthogonal workshop wings and stage tower follow OSM building:part heights.
  function mass(x,z,w,d,base,top) {
    if(base===0) block(g,sill,x,-.91,z,w+.02,2.36,d+.02)
    block(g,cream,x,(top+base)/2-.2,z,w,top-base-.4,d)
    block(g,plaster,x,top-1.18,z,w+.27,.24,d+.27)
    block(g,white,x,top-.41,z,w+.67,.62,d+.67)
    block(g,zinc,x,top-.04,z,w+.71,.12,d+.71)
  }
  mass(0,-5.9,85.5,11.8,0,20)
  mass(0,-18.5,80,13.62,0,19.94)
  mass(0,-36.86,51.3,23.18,0,19.9)
  mass(0,-45.57,38.45,25.54,19.4,25)
  block(g,cream,0,9,-53.26,32,22,10.14)
  mass(0,-36.84,32.9,8.16,24.96,31)
  mass(0,-5.9,48.4,11.8,19.7,38)
  mass(0,-24.76,32.93,26.56,19.7,37.94)
  mass(0,-21.68,23.45,5.22,37.76,42)
  for(const s of sides) {
    mass(21.73*s,-5.9,10.06,5.2,37.87,42)
    mass(28*s,-56.21,24.31,15.85,0,20)
    mass(s*49,-5.9,12.51,11.73,0,9)
    for(const [x,z,ang,n,levels] of [
      [s*49,-.03,0,3,2],[s*55.26,-5.9,s*pi/2,3,2],
      [s*49,-11.77,pi,3,2],[s*40.01,-18.53,s*pi/2,3,4],
      [s*25.66,-36.84,s*pi/2,5,4],[s*28,-64.14,pi,6,4],
      [s*40.16,-56.2,s*pi/2,4,4],[s*33,-25.32,pi,3,4],
      [s*33,-48.28,0,3,4]
    ]) {
      const side=frameAt(g,x,z,ang)
      for(let j=0;j<n;j++) for(let k=0;k<levels;k++)
        windowBay(side,(j-(n-1)/2)*3.66,2.48+k*(levels===2 ? 3.52 : 4.56),0,1.85,2.51)
    }
    for(let j=0;j<7;j++) block(g,white,s*16.58,28.73,-13.37-j*3.59,.43,16.99,.58)
    for(let j=0;j<6;j++) block(g,white,s*24.27,28.72,-1-j*1.96,.46,16.99,.52)
  }
  const rear=frameAt(g,0,-58.35,pi)
  for(let j=-3;j<=3;j++) for(let k=0;k<5;k++) windowBay(rear,j*4,2.73+4.6*k,0,2,2.72)
  portico(g)
}

const basalt = 0x413c3e, granite = 0x584d4c, patina = 0x625f52
function mourner(g,s,tilt) {
  // Drapery hangs to the ground and becomes a relief on the bronze plinth.
  const f=frameAt(g,0,0,s*.13,.13)
  cylinder(f,patina,0,1.31,0,.42,.31,2.6,10).scale.z=.76
  oval(f,patina,0,2.83,0,.49,.84,.36)
  for (let i=-2;i<=2;i++) rod(f,patina,.061,i*.163,0,.24,i*.093,2.73,.28)
  const hood=frameAt(f,0,.087,s*.17,3.67)
  hood.rotation.x=tilt
  oval(hood,patina,0,0,0,.325,.472,.31)
  oval(hood,iron,0,-.05,.2,.214,.32,.134)
  oval(hood,bronze,0,-.06,.267,.15,.259,.129)
  oval(hood,bronze,0,-.074,.388,.028,.078,.031)
  for(const side of sides) {
    rod(hood,bronze,.018,side*.017,-.009,.392,side*.106,.02,.356)
    rod(hood,patina,.046,side*.211,-.039,.18,side*.203,-.392,.22)
  }
  for(const j of sides) {
    rod(f,patina,.132,j*.31,3.12,.04,j*.375,2.35,.22)
    rod(f,patina,.115,j*.375,2.35,.22,j*.064,2.21,.47)
    oval(f,bronze,j*.09,2.22,.46,.145,.095,.121)
  }
}
function chapel(g) {
  cylinder(g,granite,0,.06,0,4.37,4.37,.12,56)
  // Four open arches. The inner and outer curves have separate radii.
  function arch(face,rOuter,rInner,top,z,d,color) {
    const points=[[-rOuter,4],[-rOuter,top]]
    for(let i=1;i<=20;i++) points.push([-rOuter*Math.cos(i*pi/20),top+rOuter*Math.sin(i*pi/20)])
    points.push([rOuter,4],[rInner,4])
    for(let i=0;i<=20;i++) points.push([rInner*Math.cos(i*pi/20),top-.27+rInner*Math.sin(i*pi/20)])
    points.push([-rInner,4])
    relief(face,color,points,z,d)
  }
  // A dark return around each arch is visible between the white faces.
  for(let k=0;k<4;k++) {
    const face=radial(g,k*pi/2,0)
    arch(face,1.44,.68,9.52,1.09,1.20,basalt)
    arch(face,1.39,.676,9.47,1.77,.105,cream)
    arch(face,1.12,.694,9.31,1.83,.04,white)
    for (const s of sides) {
      block(face,basalt,1.42*s,6.72,1.39,.21,5.46,.38)
      const bend=radial(face,s*.304,4.107)
      mourner(bend,s,.16+.085*((k+(s+1)/2)%3))
      // Bronze grilles and suspended rods in the central void.
      block(face,iron,.61*s,2.09,2.64,.085,3.95,.081)
      for(let i=1;i<=3;i++) rod(face,iron,.018,s*i*.172,.25,2.63,s*i*.172,2.12-i*.09,2.63)
    }
    for (const h of [.31,1.49]) block(face,bronze,0,h,2.63,1.25,.067,.12)
    for(let i=0;i<4;i++) {
      const sector=radial(face,pi/4+(i-1.5)*.273,3.28)
      const h=i===0 || i===3 ? 4.06 : 4.35
      block(sector,i%2===0 ? basalt : granite,0,.12+h*.5,0,1.155,h,1.64)
      block(sector,basalt,0,.11+h*.5,.835,1.07,h-.08,.11)
      for(const s of sides) block(sector,granite,s*.48,h*.5+.12,.90,.063,h-.07,.08)
    }
    // The paired dark projections meet under the white arches.
    const shoulder=radial(face,pi/4,1.76)
    block(shoulder,basalt,0,6.86,0,.95,5.73,.81)
  }
  // Small suspended bell and radial metal links.
  for(let i=0;i<12;i++) {
    const chain=radial(g,i*pi/6,.45)
    rod(chain,bronze,.014,0,.24,0,0,8.12,-.26)
  }
  cylinder(g,bronze,0,8.08,0,.53,.24,.52,16)
  cylinder(g,bronze,0,7.79,0,.57,.54,.07,16)
  oval(g,bronze,0,7.65,0,.12,.2,.12)
  rod(g,iron,.052,0,8.2,0,0,10.67,0)
  cylinder(g,plaster,0,11.28,0,.97,.93,2.08,32)
  for(let k=0;k<8;k++) {
    const slit=radial(g,k*pi/4,.951)
    block(slit,iron,0,11.57,0,.147,.89,.044)
    oval(slit,iron,0,12,0,.074,.098,.022)
  }
  cylinder(g,white,0,12.31,0,1,1.03,.12,32)
  cylinder(g,iron,0,12.4,0,1.09,1.09,.095,32)
  const profile=[[1.09,12.43],[.94,12.58],[.71,12.71],[.36,12.84],[.12,12.92],[.04,13.04]]
  mesh(g,zinc,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32),0,0,0)
  oval(g,bronze,0,13.07,0,.15,.16,.15)
  block(g,bronze,0,13.51,0,.085,.98,.085)
  block(g,bronze,0,13.67,0,.66,.074,.085)
  block(g,bronze,0,13.33,0,.39,.055,.079).rotation.z=-.32
}

export function extra(id) {
  const g = new T.Group()
  g.name=id
  if(id==='opera') {
    g.position.set(302.6,0,-380.7)
    g.rotation.y=-.556
    opera(g)
  } else if(id==='island') {
    g.position.set(-151.79,0,-321.57)
    g.rotation.y=1.264
    chapel(g)
  } else throw new RangeError('Unknown landmark '+id)
  return g
}
