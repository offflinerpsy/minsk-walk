import * as T from 'three'
import {ground,R} from '../../../src/geo.js'

// Never infer the ends of a crossing from points or a signal location.
export function districtZebras(rows){
 const groups=new Map()
 for(const r of rows){
  if(r.tags['crossing:island']==='yes'||r.tags.bridge==='yes'||r.tags.tunnel==='yes')continue
  if(!r.points.every(([x,z])=>Math.max(Math.abs(x),Math.abs(z))>R+2))continue
  const [u,v]=r.points[0],id=Math.floor(u/300)+','+Math.floor(v/300)
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(r)
 }
 return groups
}
// All four corners must fall on the road surface actually drawn by stamp().
// Segment capsules match the round line caps of the 300 m raster tiles.
export const streetWidths=[['lane',4.5],['road',7.2],['main',13]]
export function roadCheck(layers){
 const segments=[]
 for(const [name,width] of streetWidths)for(const r of layers[name]??[]){
  for(let i=1;i<r.length;i++){
   const [x,z]=r[i-1],dx=r[i][0]-x,dz=r[i][1]-z
   const len2=dx*dx+dz*dz
   if(len2>0)segments.push({x,z,dx,dz,len2,r2:(width*.5-.1)**2})
  }
 }
 return (u,v)=>segments.some(({x,z,dx,dz,len2,r2})=>{
  const h=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/len2))
  return (x+h*dx-u)**2+(z+h*dz-v)**2<=r2
 })
}
export function paintGeometry(rows,layers){
 const paved=roadCheck(layers)
 const p=[],col=[],color=new T.Color()
 for(const {points,tags} of rows){
  const segments=[]
  let length=0
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[a,b]=points[i],dx=a-x,dz=b-z
   const w=Math.hypot(dx,dz)
   if(w<.1)continue
   segments.push({x,z,u:dx/w,v:dz/w,start:length,end:length+w})
   length+=w
  }
  if(length<1.4)continue
  const half=T.MathUtils.clamp(Number.parseFloat(tags.width)||3.6,1,8)*.5
  const bars=Math.max(1,Math.round((length-1)/1.1)),pitch=(length-1)/bars
  const both=tags['crossing:markings']==='zebra:bicolour'
  for(let i=0;i<bars;i++){
   for(let k=0;k<(both?2:1);k++){
    const a=.5+pitch*(i+k*.5),b=a+pitch*.5
    color.set(k?0xe8b841:0xf5f2e6)
    for(const s of segments){
     if(s.start>=b||s.end<=a)continue
     const l=Math.max(a,s.start)-s.start,h=Math.min(b,s.end)-s.start
     const onStreet=(d,t)=>paved(s.x+d*s.u-t*s.v,s.z+d*s.v+t*s.u)
     if(!onStreet(l,-half)||!onStreet(h,-half)||!onStreet(l,half)||!onStreet(h,half))continue
     const corner=(d,t)=>{
      const x=s.x+d*s.u-t*s.v,z=s.z+d*s.v+t*s.u
      p.push(x,ground(x,z)+.018,z);col.push(color.r,color.g,color.b)
     }
     corner(l,-half);corner(h,-half);corner(l,half)
     corner(l,half);corner(h,-half);corner(h,half)
    }
   }
  }
 }
 if(!p.length)return null
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
 geo.computeVertexNormals()
 return geo
}
