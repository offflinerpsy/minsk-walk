// Mesh references: Gruszecki, Museum of Kupala.JPG, 640x480, CC0.
// All depths below are visual estimates. No lettering, copied surface image or faux engraving.
import * as T from 'three'
const materials=new Map()
function mesh(g, name, geometry, color, x=0,y=0,z=0) {
 if(!materials.has(color)) materials.set(color,new T.MeshLambertMaterial({color}))
 const o=new T.Mesh(geometry,materials.get(color))
 o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o
}
const shape=path=>{const s=new T.Shape();s.moveTo(...path[0]);for(const p of path.slice(1))s.lineTo(...p);s.closePath();return s}
const solid=(path,depth,bevel=0)=>new T.ExtrudeGeometry(shape(path),{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:5,steps:1})
function stroke(g,name,points,r,color) {
 const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'centripetal')
 return mesh(g,name,new T.TubeGeometry(spline,Math.max(6,points.length*2),r,5,false),color)
}
// The closed stone section lives in (Y,Z) and is swept along the facade, not paper-thin strips.
export function stoneProfile(g,name,width,x,y,z,section,color) {
 const geo=solid(section,width);geo.applyMatrix4(new T.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1))
 return mesh(g,name,geo,color,x-width/2,y,z)
}
const stone=0xc4c3a9,ivory=0xdddbc8,lime=0xd2d1b8,dark=0x848878
export function windowArch(g,x,y) {
 const half=.83,band=(thick,depth,z,color)=>{
  const samples=Array.from({length:13},(_,i)=>{const u=half*(i/6-1);return [u,.23*(1-(u/half)**2)]})
  const p=[...samples,...samples.slice().reverse().map(([u,v])=>[u,v-thick])]
  return mesh(g,'segmental-window-arch',solid(p,depth,.011),color,x,y,z)
 }
 band(.105,.14,-.034,dark);band(.045,.07,.098,lime)
}
export function porchPortrait(g) {
 const outline=(name,pts,depth,z,col)=>mesh(g,name,solid(pts.map(([x,y])=>[(x-298)*2.28/64,(177-y)*3.03/85]),depth,.019),col,0,7.72,z)
 outline('bas-relief-coat-outline',[[272,191],[279,185],[288,181],[291,177],[296,171],[302,169],[307,170],[313,166],[318,163],[320,166],[316,175],[311,180],[306,184],[300,187],[290,187],[283,190]],.060,.138,stone)
 outline('bas-relief-head-outline',[[283,158],[283,152],[288,148],[295,146],[301,147],[306,151],[308,155],[307,161],[304,165],[303,169],[298,174],[294,174],[290,170],[289,166],[284,165],[286,162]],.079,.141,stone)
 outline('bas-relief-hair-ridge',[[283,156],[285,151],[290,148],[297,146],[304,148],[308,153],[307,157],[304,159],[302,155],[299,154],[295,155],[291,157],[286,159]],.030,.226,lime)
 outline('bas-relief-cheek-plane',[[287,160],[292,157],[298,158],[302,161],[299,167],[295,170],[292,167],[289,166]],.026,.226,lime)
 outline('bas-relief-coat-fold',[[282,186],[290,184],[297,180],[301,177],[307,174],[311,170],[312,173],[309,179],[303,183],[297,186],[286,188]],.028,.214,lime)
 // The dark entablature under the hood carries a round medallion and a short draped scroll.
 const medal=new T.CylinderGeometry(.32,.33,.063,24);medal.rotateX(Math.PI/2)
 mesh(g,'portal-medallion',medal,0xa6a992,0,4.87,.40)
 const ring=new T.TorusGeometry(.33,.032,5,24)
 mesh(g,'portal-medallion-edge',ring,lime,0,4.87,.44)
 stroke(g,'portal-medallion-garland',[[-.78,4.70,.44],[-.47,4.63,.46],[-.26,4.59,.47],[0,4.55,.48],[.26,4.59,.47],[.47,4.63,.46],[.78,4.70,.44]],.038,ivory)
}
const leaflet=solid([[0,0],[.085,.051],[.113,.125],[.034,.099]],.025,.012)
function leaf(g,name,x,y,z,rotation,col=stone) {
 const q=mesh(g,name,leaflet,col,x,y,z);q.rotation.z=rotation;return q
}
export function pierRelief(g,x,y){
 const path=[[-.29,-.35],[-.36,-.22],[-.35,.18],[-.27,.38],[0,.49],[.27,.38],[.35,.18],[.36,-.22],[.29,-.35],[0,-.43],[-.29,-.35]]
 stroke(g,'pier-cartouche-edge',path.map(([u,v])=>[x+u,y+v,.229]),.030,ivory)
 for(const side of [-1,1]){
  for(let i=0;i<5;i++) leaf(g,'pier-foliage',x+side*(.27+.052*Math.sin(i*.68)),y-.29+i*.147,.22,side>0?-.9:1.95)
 }
 const blank=[[-.14,-.24],[-.22,-.14],[-.20,.17],[-.11,.26],[.11,.26],[.20,.17],[.22,-.14],[.14,-.24]]
 // Only the low mass of the small central cartouche is recoverable from the reference.
 mesh(g,'pier-central-emblem',solid(blank,.044,.018),lime,x,y,.22)
}
export function pierBorder(g,x,y,width) {
 // The photos resolve a repeat of diagonals/lozenges, not the fine patterns within them.
 const n=Math.round(width/.192)
 for(let i=0;i<n;i++){
  const u=x+(i+.5-n/2)*width/n
  mesh(g,'pier-border-lozenge',solid([[-.061,0],[0,-.049],[.061,0],[0,.049]],.026,.006),ivory,u,y,.085)
 }
}
const panelOutline=[[-.316,-.184],[.316,-.184],[.316,.184],[-.316,.184]]
export function doorField(g,x,y) {
 const outer=shape([[-.355,-.225],[.355,-.225],[.355,.225],[-.355,.225]])
 const inner=new T.Path();inner.moveTo(...panelOutline[0]);for(const p of panelOutline.slice(1))inner.lineTo(...p);inner.closePath();outer.holes.push(inner)
 const rim=new T.ExtrudeGeometry(outer,{depth:.028,bevelEnabled:true,bevelSize:.017,bevelThickness:.014,bevelSegments:2})
 mesh(g,'door-field-moulding',rim,0xa9784a,x,y,-.151)
 mesh(g,'door-field-raised-centre',solid([[-.242,-.124],[.242,-.124],[.242,.124],[-.242,.124]],.026,.023),0x986438,x,y,-.151)
}
