// Courtyard-facing study. Local +X points to the right in Homoatrox's p28;
// +Z points out into the yard. Dimensions are estimates, not a cadastral survey.
import * as T from 'three'
import { roadHeight } from './curbs.js'
import { cx, cz, yaw, width as w, lowerStair, yardWorld } from './trinityFootprint.js'
export const yardBuilding = 25327485
export function makeYard(base) {
  const g = new T.Group(), cube = new T.BoxGeometry(), materials = new Map()
  const a=-w/2, b=w/2
  const wall=0xb1b8be, white=0xece7dd, band=0x914928, frame=0x593d2d, iron=0x252d34
  function mesh(col,geometry) {
    if(!materials.has(col)) materials.set(col,new T.MeshLambertMaterial({color:col}))
    const m=new T.Mesh(geometry,materials.get(col));g.add(m);return m
  }
  function box(col,x,y,z,w,h,d) {
    const m=mesh(col,cube);m.scale.set(w,h,d);m.position.set(x,y,z);return m
  }
  function rail(x0,y0,x1,y1,z,thick=.055) {
    const o=box(iron,(x0+x1)/2,(y0+y1)/2,z,Math.hypot(y1-y0,x1-x0),thick,thick)
    o.rotation.z=Math.atan2(y1-y0,x1-x0); return o
  }
  function window(x,y,w,h,wood=frame) {
    box(wood,x,y,.125,w+.08,h+.08,.095); box(0x34424a,x,y,.182,w-.05,h-.07,.035)
    box(wood,x,y,.211,.044,h,.027);box(wood,x,y+.125*h,.211,w,.041,.027)
    box(white,x,y-h/2-.036,.14,w+.12,.06,.2)
  }
  // A solid blind return behind a vaulted reveal, not a portal in the walk mesh.
  const r=1.27, arch=b-r-.18, jamb=1.76
  const profile = new T.Shape()
  profile.moveTo(a,-.85);profile.lineTo(arch-r,-.85);profile.lineTo(arch-r,jamb)
  profile.quadraticCurveTo(arch,jamb+.82,arch+r,jamb)
  profile.lineTo(arch+r,-.85);profile.lineTo(b,-.85);profile.lineTo(b,5.12);profile.lineTo(a,5.12);profile.closePath()
  mesh(wall,new T.ExtrudeGeometry(profile,{depth:.28,bevelEnabled:false,curveSegments:16})).position.z=-.24
  box(0x3e4041,arch,.94,-1.65,2*r,2.95,.14)
  for(const sign of [-1,1])box(0x747270,arch+sign*(r+.04),.57,-.93,.1,2.62,1.46)
  for(let i=0;i<16;i++) {
    const x0=-r+2*r*i/16,x1=-r+2*r*(i+1)/16,
      y=x=>jamb+.41*(1-(x/r)**2)
    const o=box(0x767877,arch+(x0+x1)/2,(y(x0)+y(x1))/2+.025,-.92,Math.hypot(x1-x0,y(x1)-y(x0))+.01,.065,1.44)
    o.rotation.z=Math.atan2(y(x1)-y(x0),x1-x0)
  }
  box(0x646267,arch,-.14,-.84,2*r,.12,1.63)
  for(const x of [a+1.34,a+3.19,a+5.08,a+6.98])window(x,1.03,.72,1.24)
  for(const x of [a+1.34,a+3.19,a+5.08,a+6.98,a+9.02,a+11.02,a+12.57])window(x,3.52,.75,1.42)
  for(const [y,h,d] of [[4.98,.13,.22],[5.12,.09,.28],[6.38,.1,.27]])box(white,0,y,.035,w+.05,h,d)
  box(band,0,5.76,-.06,w,1.17,.19)
  for(let i=0;i<15;i++)window(a+.46+i*(w-.92)/14,5.79,.65,.85)
  for(const x of [a+.21,b-2.91])box(white,x,2.43,.20,.11,4.94,.12)
  // Staggered two flights between landings, visible open treads and outboard rails.
  const level=2.47, attic=5.31, z0=.36,z1=1.42
  function landing(x0,x1,y) {
    box(iron,(x0+x1)/2,y,.88,x1-x0,.12,1.25)
    for(let i=0;i<=Math.ceil((x1-x0)/.35);i++){
      const x=x0+(x1-x0)*i/Math.ceil((x1-x0)/.35)
      box(iron,x,y+.37,1.47,.03,.74,.03)
    }
    rail(x0,y+.74,x1,y+.74,1.47)
  }
  landing(a+.38,a+8.95,level);landing(a+.46,a+2.57,attic)
  for (let j=0;j<3;j++) {
    const x0=a+3.31+j*1.87, span=1.87, h=.24, brace=new T.Shape()
    brace.moveTo(0,0);brace.quadraticCurveTo(span/2,2*h,span,0);brace.lineTo(span,h+.045);brace.lineTo(0,h+.045);brace.closePath()
    const m=mesh(white,new T.ExtrudeGeometry(brace,{depth:.15,bevelEnabled:false,curveSegments:12}))
    m.position.set(x0,level-.36,1.39)
  }
  function flight(x0,y0,x1,y1,front,grounded=false) {
    const n=12
    for(const z of [front-.87,front]) {
      const stringer=rail(x0,y0-.05,x1,y1-.05,z,.075)
      if(grounded)stringer.name='lower-stringer'
      rail(x0,y0+.7,x1,y1+.7,z,.054)
      for(let i=0;i<=n;i+=3){const t=i/n;box(iron,x0+(x1-x0)*t,y0+(y1-y0)*t+.32,z,.042,.74,.042)}
    }
    for(let i=1;i<=n;i++) {
      const x=x0+(x1-x0)*(i-.5)/n, y=y0+(y1-y0)*i/n
      if(grounded && i===1) {
        // The first riser has a full bearing on the sloped terrain; do not
        // drop the balcony or leave a floating plate above the stringer ends.
        const bottom=y0-.06, top=y+.026
        box(iron,x,(top+bottom)/2,front-.435,Math.abs(x1-x0)/n+.04,top-bottom,.92).name='lower-first-step'
      } else box(iron,x,y,front-.435,Math.abs(x1-x0)/n+.04,.052,.92)
    }
  }
  const {toe,top,front,depth}=lowerStair
  const low=Math.min(...[front,front-depth].map(z=>roadHeight(...yardWorld(toe,z))))-base-.018
  flight(toe,low,top,level,front,true)
  box(iron,a+1,level,1.89,1.55,.12,1.46)
  flight(a+3.64,level,a+1.78,attic,z1)
  box(white,a+1.67,5.87,.1,.86,1.29,.20);box(frame,a+1.67,5.86,.24,.68,1.17,.05)
  // Flush with the southern and northern OSM vertices; jogs in the middle are
  // represented by the continuous upper frontage, not added walkable ground.
  g.position.set(cx,base,cz)
  g.rotation.y=yaw;return g
}
