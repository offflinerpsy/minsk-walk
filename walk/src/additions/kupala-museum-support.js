// Exact support for the small authored southeast details only.  Match the
// two triangles of landscape.js's PlaneGeometry, including Float32 heights;
// do not change the city DEM, collision floor, or the documented NE plinth.
import * as T from 'three'
import { ground, R, samples } from '../geo.js'
import { cx, cz, world, local } from '../kupalaThreshold.js'

const cell=2*R/(samples-1), base=()=>ground(cx,cz)
const node=(i,j)=>[Math.fround(-R+i*cell),Math.fround(-R+j*cell)]
const nodeY=(i,j)=>Math.fround(ground(...node(i,j)))

export function museumContactFloor(u,v){
 const [x,z]=world(u,v),i=Math.floor((x+R)/cell),j=Math.floor((z+R)/cell)
 const [x0,z0]=node(i,j),[x1,z1]=node(i+1,j+1)
 const a=(x-x0)/(x1-x0),b=(z-z0)/(z1-z0)
 const h00=nodeY(i,j),h10=nodeY(i+1,j),h01=nodeY(i,j+1),h11=nodeY(i+1,j+1)
 const y=a+b<=1?h00*(1-a-b)+h10*a+h01*b:h11*(a+b-1)+h01*(1-a)+h10*(1-b)
 return y-base()
}

function clip(poly,axis,bound,greater){
 if(!poly.length)return poly
 const inside=p=>greater?p[axis]>=bound-1e-10:p[axis]<=bound+1e-10
 const out=[]
 for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],A=inside(a),B=inside(b)
   if(A)out.push(a)
   if(A!==B){
     const f=(bound-a[axis])/(b[axis]-a[axis])
     const p=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
     p[axis]=bound;out.push(p)
   }
 }
 return out
}

// Subdivide a local rectangular footprint by the actual terrain triangles.
// Both skins meet at identical XZ vertices. Side walls include every
// boundary crossing, so the model never bridges a DEM triangle diagonally.
export function museumContactPrism(bounds,bottomAt,topAt){
 const [u0,v0,u1,v1]=bounds,polys=[],positions=[]
 const corners=[[u0,v0],[u0,v1],[u1,v1],[u1,v0]]
 const pts=corners.map(p=>world(...p))
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
 const ix=x=>Math.floor((x+R)/cell)
 const snap=p=>p.map((d,k)=>Math.abs(d-bounds[k])<1e-8?bounds[k]:
     Math.abs(d-bounds[k+2])<1e-8?bounds[k+2]:d)
 const addTriangle=(a,b,c,A,B,C)=>{
   if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-12&&A===B&&B===C)return
   positions.push(a[0],A(...a),a[1],b[0],B(...b),b[1],c[0],C(...c),c[1])
 }
 for(let i=ix(Math.min(...xs));i<=ix(Math.max(...xs));i++)for(let j=ix(Math.min(...zs));j<=ix(Math.max(...zs));j++){
   const a=node(i,j),b=node(i,j+1),c=node(i+1,j+1),d=node(i+1,j)
   for(const tri of [[a,b,d],[b,c,d]]){
     let poly=tri.map(p=>local(...p))
     poly=clip(clip(clip(clip(poly,0,u0,true),0,u1,false),1,v0,true),1,v1,false).map(snap)
     if(poly.length<3)continue
     polys.push(poly)
     for(let k=1;k+1<poly.length;k++){
       addTriangle(poly[0],poly[k],poly[k+1],topAt,topAt,topAt)
       addTriangle(poly[0],poly[k+1],poly[k],bottomAt,bottomAt,bottomAt)
     }
   }
 }
 // Polygon order follows the terrain mesh (+Y) and thus the perimeter
 // winding faces outward with bottom a -> bottom b -> top b.
 for(let k=0;k<corners.length;k++){
   const a=corners[k],b=corners[(k+1)%corners.length],axis=a[0]===b[0]?1:0,other=1-axis
   const mid=polys.flat().filter(p=>Math.abs(p[other]-a[other])<1e-8)
      .map(p=>p[axis]).filter(p=>p>Math.min(a[axis],b[axis])+1e-8&&p<Math.max(a[axis],b[axis])-1e-8)
   const coords=[a[axis],...mid,b[axis]].sort((x,y)=>Math.sign(b[axis]-a[axis])*(x-y))
   const clean=coords.filter((x,i)=>i===0||Math.abs(x-coords[i-1])>1e-8)
   const point=d=>axis===0?[d,a[1]]:[a[0],d]
   for(let i=1;i<clean.length;i++){
     const p=point(clean[i-1]),q=point(clean[i])
     addTriangle(p,q,q,bottomAt,bottomAt,topAt)
     addTriangle(p,q,p,bottomAt,topAt,topAt)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.computeVertexNormals()
 return geo
}
