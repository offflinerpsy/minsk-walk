// One footprint for both the photograph-based model and walking collisions.
export const zybShopId = 386718948
export const canopies = [[-16.4,-3.4,0x352f32],[7.9,24.6,0xcdc1ab]]
export const postDepth = 3.04, postWidth = .065
export const postXs = ([lo,hi]) => [lo+.12,hi-.12]
export const isShopFace = (id,L,u,v) => id===zybShopId && Math.abs(L-53.288)<=.5 && u<=-.9 && v<=-.37
// Circumscribed square section plus a body radius; not a wall across the awnings.
export const clearance = .22 + postWidth/Math.SQRT2
export function makeCanopyCollision(buildings) {
  const ring=buildings.find(b=>b[0]===zybShopId)?.[1][0], posts=[]
  for(let i=2;ring && i<ring.length;i+=2){
    const x=ring[i-2],z=ring[i-1], dx=ring[i]-x,dz=ring[i+1]-z,L=Math.hypot(dx,dz),u=dx/L,v=dz/L
    if(!isShopFace(zybShopId,L,u,v))continue
    for(const canopy of canopies)for(const p of postXs(canopy))
      posts.push([x+dx/2-u*p+v*postDepth,z+dz/2-v*p-u*postDepth])
  }
  // Test the entire swept segment, including world.js's axis-slide fallback.
  function hits(x,z,X=x,Z=z) {
    const dx=X-x,dz=Z-z,q=dx*dx+dz*dz
    for(const [px,pz] of posts){
      const t=q ? Math.max(0,Math.min(1,((px-x)*dx+(pz-z)*dz)/q)) : 0
      if((x+dx*t-px)**2+(z+dz*t-pz)**2<=clearance**2)return true
    }
    return false
  }
  return {posts,hits}
}
