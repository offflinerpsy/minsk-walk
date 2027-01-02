// Split an existing edge at a tour stop. Do not connect distinct ways that
// happen to cross, and never append a segment from a path to a bench.
export function parkAnchors(graph,stops){
  const best=stops.map(()=>null)
  let edge=0
  graph.pairs((a,b)=>{
    const [x,z]=graph.coord(a),[u,v]=graph.coord(b)
    const dx=u-x,dz=v-z,len2=dx*dx+dz*dz
    for(let i=0;i<stops.length;i++){
      const [key,title,[X,Z]]=stops[i]
      if(X<Math.min(x,u)-.02||X>Math.max(x,u)+.02||Z<Math.min(z,v)-.02||Z>Math.max(z,v)+.02)continue
      const t=len2?Math.max(0,Math.min(1,((X-x)*dx+(Z-z)*dz)/len2)):0
      const offset=Math.hypot(X-x-t*dx,Z-z-t*dz)
      if(offset>.02||best[i]&&best[i].offset<=offset)continue
      best[i]={key:'park-'+key,title,node:graph.n+i,edge,a,b,t,x:Math.round(X*100),z:Math.round(Z*100),offset}
    }
    edge++
  })
  if(best.some(p=>!p))throw Error('A park camera is no longer on its OSM footpath')
  if(best.some(r=>r.t<=0||r.t>=1)||new Set(best.map(r=>r.edge)).size!==best.length)
    throw Error('Review overlapping or endpoint park stops')
  return best
}

export function splitParkSegments(bytes,anchors){
  const src=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const n=src.getUint32(0,true),m=src.getUint32(4,true),k=anchors.length
  const out=new Uint8Array(bytes.length+k*16),view=new DataView(out.buffer)
  const pair=(i,a,b)=>{view.setInt32(i*8,a,true);view.setInt32(i*8+4,b,true)}
  pair(0,n+k,m+k)
  out.set(bytes.subarray(8,8+8*n),8)
  out.set(bytes.subarray(8+8*n),8+8*(n+k))
  anchors.forEach(({a,b,node,x,z,edge},i)=>{
    const j=1+n+k+edge
    if(node!==n+i||view.getUint32(j*8,true)!==a||view.getUint32(j*8+4,true)!==b)
      throw Error('Map and park index differ')
    pair(node+1,x,z)
    pair(j,a,node)
    pair(1+n+k+m+i,b,node)
  })
  return out
}
