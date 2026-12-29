// Urban street furniture: shared geometry & materials, exact-sized GPU buffers.
// Districts have their own culling bounds. No per-frame allocations or moving
// spotlights; camera motion cannot move a fixture or restart its animation.
import * as T from 'three'
import {inside} from './geo.js'

export const districts = [[-95,211,638,880],[-260,108,-360,5]]
export const studied = (x,z) => districts.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d)

export function furnitureBatch(scene,geometry,material,shadow=true,cell=360) {
  const bins=new Map(), entries=[],dummy=new T.Object3D(),color=new T.Color()
  let sealed=false
  return {
    add(x,y,z,w,h,d,a,tint){
      if(sealed)throw Error('batch sealed')
      const id=Math.floor(x/cell)+','+Math.floor(z/cell)
      const bucket=bins.get(id)||[]
      if(!bins.has(id))bins.set(id,bucket)
      bucket.push([x,y,z,w,h,d,a,tint])
    },
    seal(){
      if(sealed)return
      sealed=true
      for(const [id,items] of bins){
        const mesh=new T.InstancedMesh(geometry,material,items.length)
        mesh.name='street-furniture:'+id
        mesh.castShadow=shadow;mesh.receiveShadow=true
        for(let i=0;i<items.length;i++){
          const [x,y,z,w,h,d,a,t]=items[i]
          dummy.position.set(x,y,z);dummy.rotation.y=a;dummy.scale.set(w,h,d);dummy.updateMatrix()
          mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.set(t))
        }
        mesh.computeBoundingBox();mesh.computeBoundingSphere()
        scene.add(mesh);entries.push(mesh)
      }
      bins.clear()
    },
    near(x,z,range=62){
      // Use the nearest point of the occupied bounds, not the tile centre.
      // Tiny rails are sub-pixel where they drop out. A 12 m buffer prevents
      // repeated toggles when the visitor pauses or turns at that boundary.
      for(const mesh of entries){
        const b=mesh.boundingBox
        const dx=Math.max(0,b.min.x-x,x-b.max.x), dz=Math.max(0,b.min.z-z,z-b.max.z)
        mesh.visible=dx*dx+dz*dz<=(range+(mesh.visible?12:0))**2
      }
    },
    dispose(){for(const mesh of entries){scene.remove(mesh);mesh.dispose()}entries.length=0}
  }
}

// Conservative signed footprint mask: allow blades only where the entire
// tree-foot disc is inside one green polygon, with no paving/road/water over it.
// Rims and holes matter even if all four cardinal samples looked grassy.
const segDist=(x,z,a,b,c,d)=>{
 const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)))
 return Math.hypot(x-a-t*u,z-b-t*v)
}
const bbox=ring=>{let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(let i=0;i<ring.length;i+=2){a=Math.min(a,ring[i]);b=Math.max(b,ring[i]);c=Math.min(c,ring[i+1]);d=Math.max(d,ring[i+1])}return [a,b,c,d]}
const overlap=([a,b,c,d],[A,B,C,D],margin=0)=>a<=B+margin&&b>=A-margin&&c<=D+margin&&d>=C-margin
const edgeDist=(x,z,ring)=>{let n=Infinity;for(let j=ring.length-2,i=0;i<ring.length;j=i,i+=2)n=Math.min(n,segDist(x,z,ring[j],ring[j+1],ring[i],ring[i+1]));return n}
export function turfMask(city,areas=districts){
 const polys=ss=>ss.map(poly=>({poly,box:bbox(poly[0])})).filter(k=>areas.some(a=>overlap(a,k.box,5)))
 const grass=polys(city.grass),paving=polys([...city.paved,...city.water,...city.pools])
 const roads=[]
 for(const [k,w,b,p] of city.roads){
   const radius=(w+(b?1.6:k===4?5:k>=2?2.2:0))/2
   for(let i=2;i<p.length;i+=2){
     const seg=p.slice(i-2,i+2),box=bbox(seg)
     if(areas.some(a=>overlap(a,box,radius+5))) roads.push({seg,box,radius})
   }
 }
 const within=(x,z,p)=>inside(x,z,p[0])&&!p.slice(1).some(r=>inside(x,z,r))
 return (x,z,r=0)=>{
   const disc=[x-r,x+r,z-r,z+r]
   if(!grass.some(({box,poly})=>overlap(box,disc)&&within(x,z,poly)&&poly.every(p=>edgeDist(x,z,p)>r)))return false
   if(paving.some(({box,poly})=>overlap(box,disc)&&(within(x,z,poly)||poly.some(p=>edgeDist(x,z,p)<=r))))return false
   return !roads.some(({box,seg,radius})=>overlap(box,disc,radius)&&segDist(x,z,...seg)<=radius+r)
 }
}

export function rasterBed(rgba,side,scale,half,x,z,metres){
  const cx=(x+half)*scale,cy=(z+half)*scale,r=metres*scale
  for(let j=Math.floor(cy-r);j<=Math.floor(cy+r);j++)for(let i=Math.floor(cx-r);i<=Math.floor(cx+r);i++){
    if(i<0||j<0||i>=side||j>=side)return false
    const dx=Math.max(i-cx,0,cx-(i+1)),dy=Math.max(j-cy,0,cy-(j+1))
    if(dx*dx+dy*dy>r*r)continue
    const k=4*(j*side+i)
    // Exact grass colour, not a heuristic based on hue: mixed pavement
    // edges, railways, river banks and painted route entrances all fail.
    if(rgba[k]!==132||rgba[k+1]!==153||rgba[k+2]!==81||rgba[k+3]!==255)return false
  }
  return true
}
