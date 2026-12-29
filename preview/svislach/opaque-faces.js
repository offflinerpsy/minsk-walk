// Scene-local conservative pruning. One axis-aligned, fully opaque box must
// strictly enclose every corner of one complete face; no crossings, shared
// planes, rotation, glass, or tagged details are culled.
export function hiddenOpaqueFaces(g, cube) {
  const bounds= g.children.filter(x=>x.geometry===cube && x.rotation.x===0 && x.rotation.y===0 && x.rotation.z===0 &&
    x.material.color.getHex()!==0x34424a && x.material.color.getHex()!==0xf9c772 && !x.material.transparent && Object.keys(x.userData).length===0).map(obj=>({
    obj, p:obj.position.toArray(), k:obj.scale.toArray().map(x=>x/2)
  }))
  let removed=0;
  for(const box of bounds){
    let mask=0
    const {p,k,obj}=box
    for(let a=0;a<3;a++)for(let side=0;side<2;side++){
      let fmin=p.map((x,i)=>x-k[i]),fmax=p.map((x,i)=>x+k[i])
      fmin[a]=fmax[a]=p[a]+k[a]*(side===0?1:-1)
      if(bounds.some(q=>q.obj!==obj&&q.p.every((x,i)=>fmin[i]>x-q.k[i]+1e-7 && fmax[i]<x+q.k[i]-1e-7)))mask|=1<<(a*2+side)
    }
    if(!mask)continue
    const old=cube.index.array,indices=[]
    for(let f=0;f<6;f++) if(!(mask&(1<<f)))indices.push(...old.slice(f*6,f*6+6));else removed+=2
    const geo=cube.clone()
    geo.clearGroups()
    geo.setIndex(indices)
    obj.geometry=geo
  }
  g.userData.removedInternalTriangles=removed
  return g
}
