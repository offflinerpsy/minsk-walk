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
function lettering(g, text, cx,y,z,unit,color=ink) {
  const sx=cx-(text.length*6-2)*unit/2
  for (const [i,c] of [...text].entries()) for(const path of glyph[c]||[]) {
    const points=path.split(' ').map(s=>[+s[0],Number(s.slice(1))])
    for(let k=1;k<points.length;k++) {
      const [x1,y1]=points[k-1],[x2,y2]=points[k],dx=x2-x1,dy=y2-y1
      const m=box(g,color,sx+(6*i+(x1+x2)/2)*unit,y+(y1+y2)*unit/2,z,
        Math.hypot(dx,dy)*unit+unit*.36,unit*.74,.013,face)
      m.rotation.z=Math.atan2(dy,dx)
    }
  }
}
export function museumSign(g) {
  box(g,0xe6d9bd,0,5.144,.246,3.95,.376,.064)
  lettering(g,'МУЗЕЙ М. БАГДАНОВІЧА',0,5.035,.289,.033)
  for(const side of [-1,1]) {
    box(g,0x6b5c4c,side*1.34,3.57,.236,.62,.48,.065)
    // Mock scrolls on the outside of the main landing, abstracting the original forging.
    for(let j=0;j<3;j++) for(const sign of [-1,1]) {
      const arc=new T.RingGeometry(.081,.105,9,1,0,Math.PI*1.72)
      const m=box(g,iron,side*(.22+j*.35)+sign*.08,2.64,2.354,1,1,1,arc)
      m.rotation.z=sign<0?Math.PI/2:-Math.PI/2
    }
  }
}
// Three observed faces of the neighbouring yellow house, not the museum facade.
export function neighbourElevation(id,width,u,v) {
  if(id!==25327515) return null
  const longNorth=u>.86&&v>.35&&width>20, longSouth=u<-.87&&v<-.32&&width>20
  const shortEnd=u<-.37&&u>-.51&&v>.85&&width>14
  if(!longNorth&&!longSouth&&!shortEnd) return null
  const g=new T.Group(),z=.10; const b=(c,x,y,Z,w,h,d)=>box(g,c,x,y,Z,w,h,d)
  const win=(x,y,w,h)=>{
    b(cream,x,y,z,w+.39,h+.33,.21);b(0x6a5140,x,y,.238,w+.08,h+.06,.09)
    b(glass,x,y,.288,w-.12,h-.14,.065)
    b(0x4d4234,x,y,.344,.065,h,.045); b(0x4d4234,x,y+.12,.344,w,.065,.045)
    b(cream,x,y-h*.5-.11,.205,w+.46,.123,.34)
  }
  b(ochre,0,3.60,-.04,width,8.8,.16)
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
    for(const x of [-3.85,0,3.85]) win(x,4.67,1.35,2.65)
    b(cream,0,7.12,.365,2.23,.13,.82)
    for(let i=-5;i<=5;i++) b(iron,i*.177,7.57,.77,.032,.86,.035)
    b(iron,0,8.02,.77,2.07,.055,.062)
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
