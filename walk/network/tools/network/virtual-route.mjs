// Little-endian count, pair count, centimetre XY pairs, undirected node pairs.
export function createFootGraph(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const n=v.getUint32(0,true),m=v.getUint32(4,true)
  if(!n||bytes.length!==8*(1+n+m))throw Error('Ошибка размера графа')
  const X=new Float64Array(n),Y=new Float64Array(n)
  const offset=new Uint32Array(n+1),arcs=new Uint32Array(2*m)
  for(let i=0;i<n;i++){
    X[i]=v.getInt32(8+i*8,true)/100
    Y[i]=v.getInt32(12+i*8,true)/100
  }
  function pairs(fn){
    for(let j=8+8*n;j<bytes.length;j+=8)fn(v.getUint32(j,true),v.getUint32(j+4,true))
  }
  pairs((a,b)=>{offset[a+1]++;offset[b+1]++})
  for(let i=1;i<=n;i++)offset[i]+=offset[i-1]
  const cursor=offset.slice()
  pairs((a,b)=>{arcs[cursor[a]++]=b;arcs[cursor[b]++]=a})
  const coord=i=>[X[i],Y[i]]
  const metric=(a,b)=>Math.hypot(X[a]-X[b],Y[a]-Y[b])
  function nearest([x,y],limit=100){
    let best=limit**2,id=-1
    for(let i=0;i<n;i++){
      const d=(x-X[i])**2+(y-Y[i])**2
      if(d<=best){best=d;id=i}
    }
    return id<0?null:{id,xy:coord(id),offset:Math.sqrt(best)}
  }
  // A* on actual shared OSM vertices. Never join nearby but disconnected lines.
  function route(start,end){
    const d=new Float64Array(n).fill(Infinity),parent=new Int32Array(n)
    const heap=[]
    function push(i){
      const item=[d[i]+metric(i,end),i,d[i]]
      let k=heap.length
      while(k>0){
        const j=(k-1)>>1
        if(heap[j][0]<=item[0])break
        heap[k]=heap[j];k=j
      }
      heap[k]=item
    }
    function pop(){
      const result=heap[0],last=heap.pop()
      if(heap.length){
        let k=0
        while(k*2+1<heap.length){
          let j=k*2+1
          if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++
          if(heap[j][0]>=last[0])break
          heap[k]=heap[j];k=j
        }
        heap[k]=last
      }
      return result
    }
    d[start]=0;push(start)
    while(heap.length){
      const [,u,cost]=pop()
      if(cost>d[u])continue
      if(u===end){
        const ids=[u]
        while(ids.at(-1)!==start)ids.push(parent[ids.at(-1)])
        ids.reverse()
        return {ids,path:ids.map(coord),meters:cost}
      }
      for(let j=offset[u];j<offset[u+1];j++){
        const b=arcs[j],next=cost+metric(u,b)
        if(next<d[b]){parent[b]=u;d[b]=next;push(b)}
      }
    }
    return null
  }
  return {n,m,nearest,route,coord,pairs}
}

export function measureWalk(path){
  const lengths=[0]
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1]
    lengths.push(lengths[i-1]+Math.hypot(x-path[i][0],y-path[i][1]))
  }
  const total=lengths.at(-1)
  function sample(distance){
    distance=Math.max(0,Math.min(total,distance))
    let i=1
    while(i<path.length-1&&lengths[i]<=distance)i++
    const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y
    const t=(distance-lengths[i-1])/(lengths[i]-lengths[i-1]||1)
    return {position:[x+t*dx,y+t*dy],heading:Math.atan2(dy,dx),index:i}
  }
  return {path,total,sample}
}

// Build-time catalogue. Only nearby points, with no fabricated entrance links.
export function linkLandmarks(graph,places){
  const rows=[]
  for(const [kind,id,title,x,y,type] of places){
    const node=graph.nearest([x,y],60)
    if(node)rows.push({key:kind+id,title,type,node:node.id,offset:Math.round(node.offset)})
  }
  return rows.sort((a,b)=>a.title.localeCompare(b.title,'ru'))
}

// The original OSM station node is inside the modelled station canopy and
// other markers or their approaches overlap model geometry. Use nearby, existing public
// graph nodes for the dynamic itinerary. Preserve the source catalogue.
export function approachXY(place){
 const approaches={'town-hall':[-41.9,403.15],gum:[70.19,740.28],music:[169.84,208.36],victory:[1162.16,-179.18],
   'post-office':[-373.24,1165.03],station:[-392.12,1768.22],'red-church':[-606.27,1191.97],october:[212.86,484.18],
   vankovich:[193.83,209.98],'kupala-museum':[561.03,115.18]}
 return approaches[place.id]??place.xy
}
