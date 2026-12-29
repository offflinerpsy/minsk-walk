import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ground } from '../geo.js'
import { statue,piers,lamps,lip,bench,stairs,treads,retaining } from '../kupalaParkLayout.js'
// A handful of material batches; no point lights or per-frame geometry.
export function installKupalaPark(scene){
 const batches=new Map(),materials=new Map(),up=new T.Vector3(0,1,0)
 const part=(geo,c,x,y,z,rx=0,ry=0,rz=0)=>{
  const mat=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1))
  let g=geo.index?geo.toNonIndexed():geo;g.applyMatrix4(mat);g.deleteAttribute('uv');(batches.get(c)??batches.set(c,[]).get(c)).push(g)
 }
 const stone=0x8c7365,granite=0x6e655d,bronze=0x4b5145,coat=0x515449,iron=0x354844,wood=0x955f3a,glass=0xffdda0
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
 part(new T.ExtrudeGeometry(rock,{depth:2.68,bevelEnabled:false,curveSegments:1}),stone,x,y,z-1.31)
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
 limb(coat,[x-.35,Y+2.36,z+.14],[x+.32,Y+1.59,z+.25],.059,.044)
 cylinder(bronze,x,Y+2.66,z,.16,.20,.28);oval(bronze,x-.02,Y+2.98,z+.035,.27,.36,.24)
 oval(0x42473e,x-.025,Y+3.14,z-.03,.275,.24,.235);oval(bronze,x-.01,Y+2.98,z+.235,.075,.11,.093)
 limb(coat,[x-.43,Y+2.36,z],[x-.55,Y+1.85,z+.06],.19,.145);limb(bronze,[x-.55,Y+1.85,z+.06],[x-.57,Y+1.5,z+.19],.12,.1)
 limb(coat,[x+.42,Y+2.33,z],[x+.58,Y+1.89,z+.12],.19,.15);limb(coat,[x+.58,Y+1.89,z+.12],[x+.39,Y+1.72,z+.37],.15,.09)
 limb(bronze,[x+.39,Y+1.75,z+.38],[x+.48,Y+.05,z+.66],.035,.027)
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
 const mesh=new T.Mesh(mergeGeometries(gs),m);mesh.name='kupala-park-'+c.toString(16);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)}
 return mode=>{const m=materials.get(glass);m.emissive.setHex(0xffcd85);m.emissiveIntensity=[.035,.52,1.33][mode]??0}
}
