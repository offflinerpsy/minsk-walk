import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Reuse diagrammatic pole positions. Bake the hardware, leave live lamps separate.
export function signalHardware(holder){
 const parts=[],steel=0x777f7f
 function add(geo,tint,x,y,z){
   const g=geo.index?geo.toNonIndexed():geo
   g.deleteAttribute('uv');g.translate(x,y,z)
   const c=new T.Color(tint),rgb=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
   g.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(g)
 }
 const cyl=(rt,rb,h)=>new T.CylinderGeometry(rt,rb,h,20)
 const height=2.88,w=.316,h=.87,d=.17
 const r=.105,pole=.047
 add(cyl(pole,pole,height),steel,0,height*.5,-.045)
 add(cyl(.084,.097,.14),0x465154,0,.066,-.045)
 for(const y of [.143,.232,height-h*.5-.04])add(cyl(pole+.015,pole+.015,.038),0xa0a39e,0,y,-.045)
 add(new T.BoxGeometry(w,h,d),0x252c2d,0,height,0)
 add(new T.BoxGeometry(w-.012,h-.016,.012),0x555f5c,0,height,d/2)
 add(new T.BoxGeometry(w-.028,h-.035,.013),0x1a2021,0,height,d/2+.008)
 for(const sign of [-1,1])for(const s of [-1,1]){
   add(cyl(.006,.006,.01).rotateX(Math.PI/2),steel,sign*(w*.5-.021),height+s*(h*.5-.029),d/2+.016)
   add(new T.BoxGeometry(.017,.042,d*.82),0x475253,sign*w/2,height+s*h*.28,0)
 }
 const heights=[3.12,2.87,2.62]
 for(const y of heights){
   add(cyl(r+.011,r+.01,.027).rotateX(Math.PI/2),0x0e1315,0,y,d/2+.026)
   add(new T.TorusGeometry(r,.006,6,32),0x657071,0,y,d/2+.041)
   const visor=new T.CylinderGeometry(r*1.06,r*1.04,1,32,1,true,-1.71,3.42)
   const p=visor.attributes.position
   for(let i=0;i<p.count;i++)p.setY(i,-(p.getY(i)+.5)*(.042+.071*Math.max(0,p.getZ(i)/r)))
   visor.computeVertexNormals()
   add(visor.rotateX(-Math.PI/2),0x353e41,0,y,d/2+.039)
 }
 const housing=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,metalness:.33,roughness:.63}))
 housing.name='signal-hardware';housing.castShadow=housing.receiveShadow=true;holder.add(housing)
 return heights.map((y,i)=>{
   const color=([0xf32d21,0xf7a931,0x33dc66])[i]
   const glass=new T.MeshStandardMaterial({color:0x182322,emissive:color,roughness:.26})
   const lens=new T.Mesh(new T.CircleGeometry(r-.004,40),glass)
   lens.position.set(0,y,d/2+.041);holder.add(lens)
   return lens
 })
}

