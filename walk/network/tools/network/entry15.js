import {ground} from '../../../src/geo.js'

// Each face joins the existing cell index. The short negative material IDs
// distinguish solid metal, vestibule glass, lamps and paving from balcony rails.
const metal=-3,glass=-4,lamp=-5,stone=-6
const finishes=[
  [0x355361,0xa6b7be,1.01], // office
  [0x4c4137,0xa58c74,.93], // dormitory
  [0x564532,0xbc9257,1.36], // hotel
  [0x385348,0x94a490,1.15], // education
  [0x293f43,0xb0b5a9,1.31]  // retail
]
export function entry15({id,family,x,z,ux,uz,bay,roof,add,color,idx,vertex}){
  const [frame,edge,span]=finishes[family-6]
  const base=ground(x,z)
  const width=Math.min(span,bay*.443)
  const split=family===7?-.29:0
  const radius=family===8?3.64:family===10?2.8:1.81
  // Local coordinates are measured along the wall, up, and out from the wall.
  function point(a,y,d,type){
    add(x+a*ux-d*uz,base+y,z+a*uz+d*ux,a,type===stone?d:y,type,y,family,width)
  }
  function quad(type,tint,a,b,c,d){
    const k=vertex()
    color.set(tint)
    for(const v of [a,b,c,d])point(...v,type)
    idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  function panel(type,tint,l,r,b,t,d){
    quad(type,tint,[l,b,d],[r,b,d],[r,t,d],[l,t,d])
  }
  // Trim sections return to their backing surface. Hide only the rear face.
  function bar(tint,l,r,b,t,d,rear=.018){
    panel(metal,tint,l,r,b,t,d)
    quad(metal,tint,[l,b,rear],[l,b,d],[l,t,d],[l,t,rear])
    quad(metal,tint,[r,b,d],[r,b,rear],[r,t,rear],[r,t,d])
    quad(metal,tint,[l,t,d],[r,t,d],[r,t,rear],[l,t,rear])
    quad(metal,tint,[l,b,rear],[r,b,rear],[r,b,d],[l,b,d])
  }
  function level(a,d,h){return [a,ground(x+a*ux-d*uz,z+a*uz+d*ux)-base+h,d]}
  function tread(r,d,h,prev){
    // Keep the landing on the local grade even along a very long wall.
    const l=level(-r,d,h),u=level(r,d,h)
    quad(stone,0xafa99f,level(-r,.01,h),l,u,level(r,.01,h))
    quad(metal,frame,level(-r,d,prev),level(r,d,prev),u,l)
    for(const side of [-r,r])
      quad(metal,frame,level(side,.01,prev),level(side,d,prev),level(side,d,h),level(side,.01,h))
  }
  // Only the surveyed clear footprint of this view gets the extra apron.
  // This does not connect to, or infer, a pedestrian route.
  if(id===761421092&&Math.hypot(x+8988.41,z+1268.67)<.1&&uz>0&&ux>.95){
    const depths=[.02,1,2,3,4,5,5.55,6,6.5,7,7.5]
    const size=d=>d<=5.55?4.9:4.9-(d-5.55)*.69
    for(let i=1;i<depths.length;i++){
      const near=depths[i-1],far=depths[i]
      const corner=(s,d)=>level(s*size(d),d,.022)
      // Narrower strips near the DEM knot keep the outer edge on the lawn.
      const parts=far<5?1:6
      for(let j=0;j<parts;j++){
        const a=2*j/parts-1,b=2*(j+1)/parts-1
        quad(stone,0xb2a997,corner(a,near),corner(a,far),corner(b,far),corner(b,near))
      }
      for(const s of [-1,1]){
        const outer=d=>level(s*(size(d)+.195),d,.022)
        quad(stone,0x766e60,corner(s,near),outer(near),outer(far),corner(s,far))
        quad(metal,0x524c40,outer(near),outer(far),level(s*(size(far)+.195),far,-.01),
          level(s*(size(near)+.195),near,-.01))
      }
    }
    const r=size(7.5)+.195
    quad(stone,0x766e60,level(-r,7.5,.022),level(-r,7.7,.022),level(r,7.7,.022),level(r,7.5,.022))
    quad(metal,0x524c40,level(-r,7.7,-.01),level(r,7.7,-.01),level(r,7.7,.022),level(-r,7.7,.022))
  }
  tread(radius,1.74,.06,-.02)
  tread(radius-.19,1.23,.118,.06)
  panel(glass,0x425963,-width,width,.106,2.556,.043)
  const sill=family===7?.59:.267
  for(const side of [-1,1]){
    const p=side*width
    bar(frame,p-.059,p+.059,.092,2.55,.184)
    panel(metal,edge,p-.023,p+.023,.122,2.55,.187)
  }
  bar(frame,-width,width,.112,sill,.098)
  bar(frame,-width,width,2.14,2.21,.105)
  bar(edge,-width-.07,width+.07,2.55,2.625,.21)
  bar(frame,split-.036,split+.036,sill,2.14,.108)
  // Satin safety bands, paired pull handles and opposing hinge plates.
  for(const dir of [-1,1]){
    const l=dir<0?-width+.059:split+.036,r=dir<0?split-.036:width-.059
    panel(metal,edge,l,r,1.38,1.415,.055)
    const mid=split+dir*.138
    if(family===7&&dir<0)continue
    const low=family===8?.63:.84,high=family===8?1.51:1.28
    for(const y of [low+.046,high-.046])
      bar(frame,mid-.019,mid+.019,y-.021,y+.021,.188,.048)
    bar(0xd2c5a4,mid-.019,mid+.019,low,high,.211,.183)
    for(const y of [.56,1.83])panel(metal,edge,dir*width-.022,dir*width+.022,y,y+.107,.19)
  }
  // Lamps sit just below the canopy. Their warm face is visible from the path.
  const depth=family===8?2.11:family===10?.84:.87
  const high=roof-base-.024
  for(const a of family===8?[-2.32,0,2.32]:[-.67,.67]){
    const l=a-.246,r=a+.246
    quad(lamp,0xffe5b3,[l,high,depth-.157],[r,high,depth-.157],[r,high,depth],[l,high,depth])
    panel(lamp,0xffe5b3,l,r,high,high+.024,depth)
  }
}
