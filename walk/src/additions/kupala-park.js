import { installBasin, fountainWay } from './kupala-fountain.js'
import {sleeves,sweep} from './kupala-sleeves.js'
import {casting,finishCasting} from './kupala-casting.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground } from '../geo.js'
import { bankSectionRings } from '../kupalaShore.js'
import { parkFittings, varnishedWood } from './kupala-park-fittings.js'
import { statue,benchWorld,benchYaw,parkBenchParts,stairs,treads,retaining } from '../kupalaParkLayout.js'
// A handful of material batches; no point lights or per-frame geometry.
export function installKupalaPark(scene,clock){
 const batches=new Map(),materials=new Map()
 const part=(geo,c,x,y,z,rx=0,ry=0,rz=0)=>{
  const mat=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1))
  let g=geo.index?geo.toNonIndexed():geo;g.applyMatrix4(mat);if(c!==wood)g.deleteAttribute('uv');(batches.get(c)??batches.set(c,[]).get(c)).push(g);return g
 }
 const stone=0x8c7365,granite=0x6e655d,bronze=0x4b5145,coat=0x515449,iron=0x354844,wood=0x955f3a,glass=0xffdda0
 const caneColor=0x474c41,rightSkin=0x565b4c,leftSkin=0x5e6351,crease=0x41463c,drape=0x606554
 const identifiers=new Map([[caneColor,'kupala-cane'],[rightSkin,'kupala-right-hand'],[leftSkin,'kupala-left-hand'],[crease,'kupala-held-cloak-shadow'],[drape,'kupala-held-cloak']])
 const box=(c,x,y,z,w,h,d,r=0)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,0,r)
 const cylinder=(c,x,y,z,r1,r2,h,n=12)=>part(new T.CylinderGeometry(r1,r2,h,n),c,x,y,z)
 const oval=(c,x,y,z,w,h,d,ry=0)=>part(new T.SphereGeometry(1,14,9).scale(w,h,d),c,x,y,z,0,ry)
 const [x,z]=statue,y=ground(x,z)
 // Dated photographs show a long, low, irregular granite bed—not a tall, centred pedestal.
 // Place the standing figure at the higher eastern end. Lengths interpolate the
 // visible proportions and are explicitly model estimates, not measured stonework.
 box(granite,x-1.52,y+.06,z,8.9,.34,3.25)
 const outline=[[-5.71,.46],[-5.58,.76],[-4.45,.72],[-3.79,.56],[-2.91,.78],[-2.2,.67],[-1.7,.92],[-.64,1.05],[.29,1.03],[1.40,1.16],[2.58,1.08],[2.65,.65]]
 const rock=new T.Shape();rock.moveTo(outline[0][0],.1)
 for(const [u,h] of outline)rock.lineTo(u,h)
 rock.lineTo(outline.at(-1)[0],.1);rock.closePath()
 const provedRock=part(new T.ExtrudeGeometry(rock,{depth:2.68,bevelEnabled:false,curveSegments:1}),stone,x,y,z-1.31)
 // Slightly separate granite faces make the low plinth read in profile.
 for(const u of [-4.43,-2.93,-1.71,-.64,1.4]){
  const h=outline.find(([v])=>v===u)?.[1]??.72;box(granite,x+u,y+(h+.12)/2,z+1.378,.025,h-.12,.016)
 }
 const Y=y+1.04
 casting({part,x,Y,z,bronze,coat,crease,outline,y})
 // +Z faces the avenue. The upper end of the shaft sits in the right palm.
 sleeves({part,x,Y,z,coat,crease,rightSkin,leftSkin})
 // A continuous sheet is bunched directly in the left palm. The alternating
 // ridge and valley are actual triangulated surfaces, not a dark painted line.
 const fold=[
  [.034,2.225,.379, .118,2.285,.486, .153,2.28,.481, .202,2.238,.384],
  [.092,2.072,.364, .248,2.104,.469, .317,2.115,.426, .442,2.16,.349],
  [.24,1.864,.29, .369,1.932,.422, .457,1.945,.351, .56,1.946,.278],
  [.364,1.716,.213, .459,1.795,.307, .515,1.818,.251, .599,1.823,.202],
  [.439,1.52,.096, .51,1.56,.184, .567,1.593,.162, .604,1.61,.12],
 ]
 const drapery=new T.BufferGeometry(),di=[]
 // Gather the cloth towards the pinched corner. Subdivide across each
 // row so that highlights turn around a crest instead of a single quad.
 const fabric=[],width=24
 for(const [j,row] of fold.entries()){
  const curve=new T.CatmullRomCurve3([0,3,6,9].map(i=>new T.Vector3(...row.slice(i,i+3))))
  for(let i=0;i<=width;i++){
   const t=i/width,q=curve.getPoint(t)
   q.z+=Math.sin(t*Math.PI)*(.017+.019*j/4)*Math.sin(5*Math.PI*t-.35*j)
   fabric.push(...q.toArray())
   const k=j*(width+1)+i
   if(i&&j)di.push(k-width-2,k-1,k-width-1,k-width-1,k-1,k)
  }
 }
 drapery.setAttribute('position',new T.Float32BufferAttribute(fabric,3))
 drapery.setIndex(di);drapery.computeVertexNormals();part(drapery,drape,x,Y,z)
 // The 12 vertices around the real cane foot use the granite's first actual triangle.
 const stoneTarget=new T.Mesh(provedRock,new T.MeshBasicMaterial()),strike=new T.Raycaster(),down=new T.Vector3(0,-1,0)
 const cap=(a,b)=>{strike.set(new T.Vector3(a,y+2,b),down);const first=strike.intersectObject(stoneTarget,false)[0]
  if(!first)throw Error('Kupala cane no longer meets its modeled granite');return first.point.y}
 const foot=[x-.718,z+.68],handle=[x-.65,Y+1.589,z+.592],sides=12,shaft=[],facets=[]
 for(let k=0;k<sides;k++){
  const theta=k*Math.PI*2/sides,dx=Math.cos(theta),dz=Math.sin(theta),a=foot[0]+dx*.028,b=foot[1]+dz*.028
  shaft.push(a,cap(a,b),b,handle[0]+dx*.036,handle[1],handle[2]+dz*.036)
 }
 shaft.push(foot[0],cap(...foot),foot[1],...handle)
 for(let k=0;k<sides;k++){
  const i=k*2,j=(k+1)%sides*2
  facets.push(i,i+1,j,j,i+1,j+1,sides*2,i,j,sides*2+1,j+1,i+1)
 }
 const stick=new T.BufferGeometry()
 stick.setAttribute('position',new T.Float32BufferAttribute(shaft,3));stick.setIndex(facets);stick.computeVertexNormals()
 part(stick,caneColor,0,0,0)
 // An irregular flared neck meets the hand from below. Its ridge follows
 // the upper shaft and is fully enclosed by the fingers at the grip.
 part(sweep([[-.659,1.39,.603,.034],[-.659,1.43,.601,.041,.91],
   [-.657,1.481,.599,.038,.9],[-.653,1.521,.597,.048,.77],
   [-.651,1.558,.593,.086,.59],[-.65,1.582,.592,.108,.43]],14,.034),caneColor,x,Y,z)
 oval(caneColor,...handle,.131,.034,.042,-.07)
 stoneTarget.material.dispose()
 parkFittings({part,box,cylinder,oval,ground,iron,glass,stone,granite})
 // Each iron end has a terrain-seated foot, a continuous pedestal, a
 // seat rail and a tilted support overlapping every wooden back slat.
 let board=0
 for(const row of parkBenchParts(ground)){
  const [a,b]=benchWorld(row.u,row.v),g=new T.BoxGeometry(row.w,row.h,row.d).rotateX(row.pitch)
  if(row.material==='wood'){
   const uv=g.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setY(i,(board+uv.getY(i))/8)
   board++
  }
  part(g,row.material==='wood'?wood:iron,a,row.Y,b,0,benchYaw)
 }
 for(const w of retaining)if(w.way!==fountainWay)for(let i=1;i<w.xz.length;i++){
  const a=w.xz[i-1],b=w.xz[i],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dz)/2.8)
  for(let k=0;k<n;k++){const t=(k+.5)/n,x=a[0]+t*dx,z=a[1]+t*dz
   const rise=ground(a[0]+dx*(k+1)/n,a[1]+dz*(k+1)/n)-ground(a[0]+dx*k/n,a[1]+dz*k/n)
   box(0xab9f8b,x,ground(x,z)+.085,z,Math.hypot(dx,dz)/n+.01,.32+Math.abs(rise),.31,-Math.atan2(dz,dx))
  }
 }
 // Closed shared cross-sections: low cap, water-facing battered wall and a
 // land heel below the local terrain; no disconnected floating box runs.
 const bankRows=bankSectionRings(ground), strips=[], ring=bankRows[0].length
 const tri=(a,b,c)=>strips.push(...a,...b,...c)
 for(let i=1;i<bankRows.length;i++)for(let j=0;j<ring;j++) {
  const k=(j+1)%ring,a=bankRows[i-1],b=bankRows[i]
  tri(a[j],b[j],b[k]);tri(a[j],b[k],a[k])
 }
 // Each cap is triangulated in its own vertical section plane.
 for(const [row,last] of [[bankRows[0],false],[bankRows.at(-1),true]]) {
  const a=row[0],b=row[1],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)
  const pts=row.map(p=>new T.Vector2(((p[0]-a[0])*dx+(p[2]-a[2])*dz)/l,p[1]))
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(pts,[])) {
   if(last)tri(row[k],row[j],row[i]);else tri(row[i],row[j],row[k])
  }
 }
 const bankStone=new T.BufferGeometry();bankStone.setAttribute('position',new T.Float32BufferAttribute(strips,3))
 bankStone.computeVertexNormals();part(bankStone,0xab9f8b,0,0,0)

 // Flat upper surfaces use the same elevations as the visitor's footing.
 for(const flight of stairs)for(const tread of treads(flight,ground)){
  box(0xa99e8e,tread.x,tread.top-.08,tread.z,tread.width,.16,tread.depth,tread.yaw)
 }
 for(const [c,gs] of batches){const m=new T.MeshStandardMaterial({color:c,roughness:.82});materials.set(c,m)
 if([stone,bronze,coat,drape,caneColor,rightSkin,leftSkin,0x42473e].includes(c))finishCasting(m,c===stone)
 if(c===wood)varnishedWood(m)
 if(c===iron){m.roughness=.54;m.metalness=.28;m.color.setHex(0x31393c)}
 const mesh=new T.Mesh(mergeGeometries(gs),m);mesh.name=identifiers.get(c)??'kupala-park-'+c.toString(16);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)}
 // The fountain belongs to the untransformed retaining-wall batch.
 const basinLight=installBasin(scene.getObjectByName('kupala-park-ab9f8b'),clock)
 return mode=>{basinLight(mode);const m=materials.get(glass);m.emissive.setHex(0xffcd85);m.emissiveIntensity=[.035,.52,1.33][mode]??0}
}
