import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground } from '../geo.js'
import { statue,piers,lamps,lip,bench,stairs,treads,retaining } from '../kupalaParkLayout.js'
// A handful of material batches; no point lights or per-frame geometry.
export function installKupalaPark(scene){
 const batches=new Map(),materials=new Map(),up=new T.Vector3(0,1,0)
 const part=(geo,c,x,y,z,rx=0,ry=0,rz=0)=>{
  const mat=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1))
  let g=geo.index?geo.toNonIndexed():geo;g.applyMatrix4(mat);g.deleteAttribute('uv');(batches.get(c)??batches.set(c,[]).get(c)).push(g);return g
 }
 const stone=0x8c7365,granite=0x6e655d,bronze=0x4b5145,coat=0x515449,iron=0x354844,wood=0x955f3a,glass=0xffdda0
 const caneColor=0x474c41,rightSkin=0x565b4c,leftSkin=0x5e6351,crease=0x41463c,drape=0x606554
 const identifiers=new Map([[caneColor,'kupala-cane'],[rightSkin,'kupala-right-hand'],[leftSkin,'kupala-left-hand'],[crease,'kupala-held-cloak-shadow'],[drape,'kupala-held-cloak']])
 const box=(c,x,y,z,w,h,d,r=0)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,0,r)
 const cylinder=(c,x,y,z,r1,r2,h,n=12)=>part(new T.CylinderGeometry(r1,r2,h,n),c,x,y,z)
 const oval=(c,x,y,z,w,h,d,ry=0)=>part(new T.SphereGeometry(1,14,9).scale(w,h,d),c,x,y,z,0,ry)
 const limb=(c,a,b,r1,r2)=>{
  const v=new T.Vector3(...b).sub(new T.Vector3(...a));const g=new T.CylinderGeometry(r2,r1,v.length(),9)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  part(g,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
 }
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
 const Y=y+1.04, leg=(a,b,c)=>limb(bronze,[x+a,Y+.20,z+.07],[x+b,Y+1.54,z+c],.118,.18)
 oval(bronze,x-.25,Y+.10,z+.16,.173,.115,.29);oval(bronze,x+.24,Y+.10,z+.2,.167,.112,.29)
 leg(-.24,-.16,0);leg(.23,.17,-.08)
 const jacket=new T.LatheGeometry([[.41,1.35],[.37,1.67],[.36,1.88],[.49,2.32],[.32,2.48]].map(([a,b])=>new T.Vector2(a,b)),14)
 jacket.scale(1,1,.69);part(jacket,bronze,x,Y,z,0,.04)
 const cape=new T.LatheGeometry([[.64,.48],[.62,.84],[.53,1.52],[.50,2.11],[.42,2.46],[.19,2.51]].map(([r,y])=>new T.Vector2(r,y)),12,1.28,3.62)
 cape.scale(1,1,.72);part(cape,coat,x+.08,Y,z-.09,0,.1)
 cylinder(bronze,x,Y+2.66,z,.16,.20,.28);oval(bronze,x-.02,Y+2.98,z+.035,.27,.36,.24)
 oval(0x42473e,x-.025,Y+3.14,z-.03,.275,.24,.235);oval(bronze,x-.01,Y+2.98,z+.235,.075,.11,.093)
 // +Z is the front, so the figure's right hand is on the viewer's left.
 // Keep the original body, granite outline and orientation. Change its gesture.
 const R=[x-.57,Y+1.48,z+.53],L=[x+.133,Y+2.27,z+.476]
 limb(coat,[x-.42,Y+2.36,z+.025],[x-.615,Y+1.84,z+.095],.19,.145)
 limb(coat,[x-.615,Y+1.84,z+.095],[x-.573,Y+1.585,z+.46],.145,.085)
 limb(crease,[x-.585,Y+1.67,z+.395],[x-.574,Y+1.563,z+.455],.089,.086)
 oval(rightSkin,...R,.105,.126,.095)
 oval(rightSkin,R[0]+.070,R[1]+.037,R[2]+.055,.042,.072,.038)
 for(let i=0;i<3;i++)oval(rightSkin,R[0]-.047+.046*i,R[1]-.026,R[2]+.074,.032,.055,.030)
 limb(coat,[x+.415,Y+2.34,z+.035],[x+.582,Y+1.96,z+.215],.191,.147)
 limb(coat,[x+.582,Y+1.96,z+.215],[x+.226,Y+2.23,z+.422],.147,.079)
 limb(crease,[x+.315,Y+2.166,z+.393],[x+.211,Y+2.235,z+.443],.078,.075)
 // A continuous sheet is bunched directly in the left palm. The alternating
 // ridge and valley are actual triangulated surfaces, not a dark painted line.
 const fold=[
  [.034,2.225,.379, .118,2.285,.486, .153,2.28,.481, .202,2.238,.384],
  [.024,2.007,.382, .225,2.09,.524, .317,2.115,.445, .442,2.16,.369],
  [.044,1.73,.376, .289,1.84,.505, .415,1.845,.415, .567,1.899,.318],
  [.112,1.47,.337, .327,1.518,.447, .476,1.574,.373, .619,1.61,.237],
  [.181,1.28,.305, .365,1.307,.38, .504,1.35,.343, .615,1.39,.208],
 ]
 const drapery=new T.BufferGeometry(),di=[]
 drapery.setAttribute('position',new T.Float32BufferAttribute(fold.flat(),3))
 for(let j=0;j<fold.length-1;j++)for(let i=0;i<3;i++){const k=j*4+i;di.push(k,k+4,k+1,k+1,k+4,k+5)}
 drapery.setIndex(di);drapery.computeVertexNormals();part(drapery,drape,x,Y,z)
 oval(leftSkin,...L,.105,.098,.084)
 for(let i=0;i<3;i++)oval(leftSkin,L[0]-.034+i*.037,L[1]+.029-i*.017,L[2]+.067,.039,.027,.027)
 oval(leftSkin,L[0]+.051,L[1]-.056,L[2]+.032,.039,.047,.035)
 // The 12 vertices around the real cane foot use the granite's first actual triangle.
 const stoneTarget=new T.Mesh(provedRock,new T.MeshBasicMaterial()),strike=new T.Raycaster(),down=new T.Vector3(0,-1,0)
 const cap=(a,b)=>{strike.set(new T.Vector3(a,y+2,b),down);const first=strike.intersectObject(stoneTarget,false)[0]
  if(!first)throw Error('Kupala cane no longer meets its modeled granite');return first.point.y}
 const foot=[x-.718,z+.68],handle=[R[0]-.009,R[1]+.122,R[2]+.028],sides=12,shaft=[],facets=[]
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
 part(stick,caneColor,0,0,0);oval(caneColor,...handle,.069,.045,.045)
 stoneTarget.material.dispose()
 for(const [i,[a,b]] of piers.entries()){
  const h=ground(a,b);box(stone,a,h+.25,b,1.04,.58,1.04);cylinder(0xbfb9a0,a,h+1.98,b,.33,.455,3.05,12)
  box(0xddd1ad,a,h+3.59,b,.85,.20,.85);const sign=i?-1:1
  limb(iron,[a,h+3.88,b],[a+sign*.49,h+4.10,b],.06,.04)
  limb(iron,[a+sign*.49,h+4.10,b],[a+sign*.78,h+4.04,b],.045,.035)
  oval(glass,a+sign*.78,h+3.84,b,.19,.25,.19)
 }
 for(const [a,b] of lamps){let h=ground(a,b);cylinder(iron,a,h+.17,b,.20,.25,.42);cylinder(iron,a,h+1.76,b,.063,.105,3.24)
 cylinder(iron,a,h+3.35,b,.18,.076,.17);oval(glass,a,h+3.64,b,.224,.245,.224)}
 // The original map already places a bench here. Add seat slats and readable armrests only.
 for(const dz of [-.22,-.07,.08,.23])box(wood,bench[0],ground(...bench)+.48,bench[1]+dz,1.95,.09,.115)
 for(const a of [-.7,.7])box(iron,bench[0]+a,ground(...bench)+.29,bench[1],.085,.60,.39)
 box(wood,bench[0],ground(...bench)+.82,bench[1]-.29,1.95,.25,.09)
 for(const w of retaining)for(let i=1;i<w.xz.length;i++){
  const a=w.xz[i-1],b=w.xz[i],dx=b[0]-a[0],dz=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dz)/2.8)
  for(let k=0;k<n;k++){const t=(k+.5)/n,x=a[0]+t*dx,z=a[1]+t*dz
   const rise=ground(a[0]+dx*(k+1)/n,a[1]+dz*(k+1)/n)-ground(a[0]+dx*k/n,a[1]+dz*k/n)
   box(0xab9f8b,x,ground(x,z)+.085,z,Math.hypot(dx,dz)/n+.01,.32+Math.abs(rise),.31,-Math.atan2(dz,dx))
  }
 }
 lip.slice(1).forEach((b,i)=>{const a=lip[i],h=ground(...a),hh=ground(...b),m=(h+hh)/2;const l=Math.hypot(b[0]-a[0],b[1]-a[1])
 box(0xab9f8b,(a[0]+b[0])/2,m+.19,(a[1]+b[1])/2,l+.025,.54+Math.abs(h-hh),.39, -Math.atan2(b[1]-a[1],b[0]-a[0]))
 })

 // Flat upper surfaces use the same elevations as the visitor's footing.
 for(const flight of stairs)for(const tread of treads(flight,ground)){
  box(0xa99e8e,tread.x,tread.top-.08,tread.z,tread.width,.16,tread.depth,tread.yaw)
 }
 for(const [c,gs] of batches){const m=new T.MeshStandardMaterial({color:c,roughness:.82});materials.set(c,m)
 const mesh=new T.Mesh(mergeGeometries(gs),m);mesh.name=identifiers.get(c)??'kupala-park-'+c.toString(16);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)}
 return mode=>{const m=materials.get(glass);m.emissive.setHex(0xffcd85);m.emissiveIntensity=[.035,.52,1.33][mode]??0}
}
