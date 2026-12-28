// The original OSM footprint and hip skeleton are retained. Two archive
// photographs show a lower straight arm against the church and a taller,
// broad-arched pavilion around the bend; heights are proportional estimates.
import * as T from 'three'
const WEST = -9, SOUTH = 273, lift = 1.72, eave = 3.64
export const raisedBay = (x,z) => x < WEST && z > SOUTH
const cut = (poly, axis, value, positive) => {
  const result = []
  for (let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length]
    const va=(a[axis]-value)*positive, vb=(b[axis]-value)*positive
    if (va>=0) result.push(a)
    if (va*vb<0) result.push(a.map((n,k)=>n+(b[k]-n)*va/(va-vb)))
  }
  return result
}
export function josephMarket(b, base) {
  const g=new T.Group(), materials=new Map(), batches=new Map()
  g.name='Joseph · trading rows'; g.position.y=base
  const bed=0xeee8dc, green=0x537e63, trim=0xfbf5e7, dark=0x4f4034, wood=0x80624a, glass=0x405057
  function tri(c,a,b,d){if(!batches.has(c))batches.set(c,[]);batches.get(c).push(...a,...b,...d)}
  function quad(c,a,b,d,e){tri(c,a,b,d);tri(c,a,d,e)}
  function roofing(poly, dz){
    if(poly.length<3)return
    const flat=poly.map(p=>new T.Vector2(p[0],p[1]))
    const p=poly.map(([x,z,h])=>[x,eave+h*.52+dz,z])
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(flat,[]))tri(green,p[c],p[b],p[a])
    if(!dz)return
    for(let i=0;i<p.length;i++){
      const a=poly[i], b=poly[(i+1)%p.length], A=p[i], B=p[(i+1)%p.length]
      if((Math.abs(a[0]-WEST)<1e-7&&Math.abs(b[0]-WEST)<1e-7)||(Math.abs(a[1]-SOUTH)<1e-7&&Math.abs(b[1]-SOUTH)<1e-7))
        quad(bed,A,B,[B[0],B[1]-dz,B[2]],[A[0],A[1]-dz,A[2]])
    }
  }
  const [verts, faces]=b[5]
  for(const f of faces){
    const poly=f.map(i=>verts[i])
    roofing(cut(poly,0,WEST,1),0)
    const west=cut(poly,0,WEST,-1)
    roofing(cut(west,1,SOUTH,-1),0)
    roofing(cut(west,1,SOUTH,1),lift)
  }
  const outline=b[1][0]; const ring=[]
  for(let i=0;i<outline.length-2;i+=2)ring.push([outline[i],outline[i+1]])
  // Follow the outer street elevation as three connected paths. Evaluate
  // openings along distance, not once per OSM edge (the bend has short edges).
  const split=(a,b,k,t)=>a.map((n,i)=>n+(b[i]-n)*(t-a[k])/(b[k]-a[k]))
  const S=split(ring[0],ring[ring.length-1],1,SOUTH), E=split(ring[18],ring[17],0,WEST)
  const low=[ring[2],ring[1],ring[0],S], high=[S,...ring.slice(18).reverse(),E], east=[E,ring[17]]
  function side(path,dz,bays,major=false){
    let total=0;const edges=[]
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],len=Math.hypot(a[0]-b[0],a[1]-b[1])
      if(!len)continue
      edges.push({a,b,len,start:total});total+=len
    }
    const width=total/bays, radius=major?Math.min(1.62,width*.31):Math.min(1.08,width*.35),
      spring=major?3.03:2.05, cap=major?1.17:.85, top=eave+dz
    for(const edge of edges){
      const {a,b,len,start}=edge,ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len
      const pos=(s,y,depth=0)=>[a[0]+ux*(s-start)-uz*depth,y,a[1]+uz*(s-start)+ux*depth]
      const marks=[start,start+len]
      for(let k=0;k<bays;k++){
        const cx=(k+.5)*width
        for(let j=0;j<=16;j++){const u=cx-radius*Math.cos(j*Math.PI/16);if(u>start&&u<start+len)marks.push(u)}
      }
      marks.sort((a,b)=>a-b)
      for(let j=1;j<marks.length;j++){
        const p=marks[j-1],q=marks[j],mid=(p+q)/2,cx=(Math.floor(mid/width)+.5)*width,
          under=(s)=>spring+cap*Math.sqrt(Math.max(0,1-((s-cx)/radius)**2)), opening=Math.abs(mid-cx)<radius
        let h=opening?under(p):-1, H=opening?under(q):-1
        quad(bed,pos(p,h),pos(q,H),pos(q,top),pos(p,top))
        if(opening){
          quad(wood,pos(p,-1,-.24),pos(q,-1,-.24),pos(q,spring,-.24),pos(p,spring,-.24))
          quad(glass,pos(p,spring,-.24),pos(q,spring,-.24),pos(q,H,-.24),pos(p,h,-.24))
          quad(trim,pos(p,h),pos(q,H),pos(q,H,-.24),pos(p,h,-.24))
          for(const s of [p,q])if(Math.abs(Math.abs(s-cx)-radius)<.001)quad(bed,pos(s,-1),pos(s,spring),pos(s,spring,-.24),pos(s,-1,-.24))
          if(Math.abs(p-cx)<.01)quad(dark,pos(p-.04,0,-.221),pos(p+.04,0,-.221),pos(p+.04,h,-.221),pos(p-.04,h,-.221))
        }
        quad(trim,pos(p,top-.16,.07),pos(q,top-.16,.07),pos(q,top,.07),pos(p,top,.07))
        quad(green,pos(p,top,.09),pos(q,top,.09),pos(q,top,-.08),pos(p,top,-.08))
      }
    }
  }
  side(low,0,3);side(high,lift,3,true);side(east,0,10)
  // Courtyard/back elevation is opaque, without invented doors or passages.
  for(let i=2;i<17;i++){
    const a=ring[i],d=ring[i+1],h=eave+(raisedBay((a[0]+d[0])/2,(a[1]+d[1])/2)?lift:0)
    quad(bed,[a[0],-1,a[1]],[d[0],-1,d[1]],[d[0],h,d[1]],[a[0],h,a[1]])
  }
  for(const [c,values] of batches){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(values,3));geo.computeVertexNormals()
    const m=new T.MeshLambertMaterial({color:c,side:T.DoubleSide});materials.set(c,m);const mesh=new T.Mesh(geo,m);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh)}
  return g
}
