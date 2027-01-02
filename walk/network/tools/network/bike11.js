import * as T from 'three'
import {R,ground} from '../../../src/geo.js'

const tile=x=>Math.floor(x/300)
const key=(i,j)=>i+','+j
const outside=([x,z])=>Math.max(Math.abs(x),Math.abs(z))>R+2

// Permissions alone do not establish a separate cycling facility.
export function bikeFeatures(marked={}){
  const seen=new Set((marked.zebra??[]).map(r=>r.id)),rows=[]
  for(const layer of ['bikeCrossings','bikeDesignatedCrossings','bikePaths']){
    for(const {id,points,tags:t={}} of marked[layer]??[]){
      if(seen.has(id)||points.length<2||t.bridge==='yes'||t.tunnel==='yes'||Number(t.layer||0)!==0)continue
      if(['no','dismount'].includes(t.bicycle)||t.segregated==='no')continue
      const crossing=layer!=='bikePaths'
      const separated=t.segregated==='yes'||(t.highway==='cycleway'&&(!t.foot||t.foot==='no'))
      if(crossing){
        if(t.crossing==='unmarked'||t['crossing:markings']==='no')continue
        if(layer==='bikeDesignatedCrossings'&&(!separated||t['crossing:markings']!=='yes'))continue
      }else if(!separated)continue
      seen.add(id)
      const width=T.MathUtils.clamp(parseFloat(t.width)||2.4,1.5,2.4)
      rows.push({id,points,crossing,width})
    }
  }
  return rows
}

function index(marked){
  const bins=new Map(),ends=new Map(),ways=[]
  for(const row of bikeFeatures(marked)){
    const segs=[]
    let length=0
    for(let k=1;k<row.points.length;k++){
      const a=row.points[k-1],b=row.points[k],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
      if(len<.02)continue
      segs.push({a,b,len,start:length,u:dx/len,v:dz/len})
      length+=len
    }
    if(!segs.length)continue
    for(const [seg,p,d] of [[segs[0],segs[0].a,1],[segs.at(-1),segs.at(-1).b,-1]]){
      const k=p.join(',')
      if(!ends.has(k))ends.set(k,[])
      ends.get(k).push({seg,d,width:row.width})
    }
    ways.push({...row,segs,length})
  }
  // At a shared endpoint of degree two use a single bisector and width.
  // A complex junction has no inferred turn from one way onto another.
  function offset(seg,other,sign,width){
    if(!other)return [-seg.v*width/2,seg.u*width/2]
    const denom=Math.max(1.1,1+(seg.u*other.u+seg.v*other.v)*sign)
    return [-(seg.v+sign*other.v)*width/(2*denom),(seg.u+sign*other.u)*width/(2*denom)]
  }
  function end(seg,p,d,width){
    const group=ends.get(p.join(','))
    const match=group.length===2&&group.find(e=>e.seg!==seg)
    return match?offset(seg,match.seg,-d*match.d,Math.min(width,match.width)):offset(seg,null,0,width)
  }
  for(const {id,segs,width,length,crossing} of ways){
    for(let k=0;k<segs.length;k++){
      const s=segs[k]
      if(!outside(s.a)||!outside(s.b))continue
      const l=k?offset(s,segs[k-1],1,width):end(s,s.a,1,width)
      const r=k+1<segs.length?offset(s,segs[k+1],1,width):end(s,s.b,-1,width)
      const n=Math.ceil(s.len/60)
      for(let t=0;t<n;t++){
        const mid=s.len*(t+.5)/n
        const i=tile(s.a[0]+s.u*mid),j=tile(s.a[1]+s.v*mid),bin=key(i,j)
        if(!bins.has(bin))bins.set(bin,[])
        bins.get(bin).push({s,l,r,id,length,width,crossing,start:t/n,stop:(t+1)/n})
      }
    }
  }
  return bins
}

function build(rows,edges){
  const positions=[],paint=[],indices=[],ids=new Set()
  for(const {s,l,r,id,length,width,crossing,start,stop} of rows){
    const count=Math.ceil((stop-start)*s.len/(crossing ? .28 : 1.5))
    const pitch=length/Math.max(1,Math.round(length/36))
    for(let k=0;k<=count;k++){
      const t=start+(stop-start)*k/count,d=t*s.len
      const x=s.a[0]+s.u*d,z=s.a[1]+s.v*d
      for(const side of [-1,0,1]){
        const a=x+side*(l[0]*(1-t)+r[0]*t),b=z+side*(l[1]*(1-t)+r[1]*t)
        const h=edges.height(a,b),asphalt=Math.abs(h-.009)<.0003
        positions.push(a,ground(a,b)+Math.max(h,.004)+.009,b)
        paint.push(side*width*.5,s.start+d,crossing?width:-width,asphalt?1:0)
        paint.push(length<4?0:pitch)
      }
      if(!k||Math.max(Math.abs(x),Math.abs(z))<=R+2)continue
      const a=positions.length/3-6
      for(let b=a;b<a+2;b++)indices.push(b,b+1,b+3,b+1,b+4,b+3)
      ids.add(id)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const interleaved=new T.InterleavedBuffer(new Float32Array(paint),5)
  g.setAttribute('bikeData',new T.InterleavedBufferAttribute(interleaved,4,0))
  g.setAttribute('repeatMetres',new T.InterleavedBufferAttribute(interleaved,1,4))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.userData.ids=[...ids]
  return g
}

function finish(){
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.45,polygonOffsetUnits:-1})
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 bikeData; attribute float repeatMetres; varying vec4 lane; varying float periodM;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lane=bikeData; periodM=repeatMetres;')
    s.fragmentShader=`
      varying vec4 lane;
      varying float periodM;
      float strokeM(vec2 p,vec2 a,vec2 b){
        vec2 d=b-a;
        return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
      }
      float cycleM(vec2 p){
        vec2 a=vec2(-.48,-.15),b=vec2(.48,-.15),c=vec2(-.08,-.15);
        vec2 d=vec2(-.21,.18),e=vec2(.27,.18);
        float f=abs(min(length(p-a),length(p-b))-.247);
        f=min(f,min(strokeM(p,a,d),strokeM(p,d,e)));
        f=min(f,min(strokeM(p,e,c),strokeM(p,c,a)));
        f=min(f,min(strokeM(p,c,vec2(-.25,.29)),strokeM(p,b,vec2(.20,.32))));
        f=min(f,min(strokeM(p,vec2(-.36,.29),vec2(-.15,.29)),strokeM(p,vec2(.20,.32),vec2(.39,.32))));
        return f;
      }
    `+s.fragmentShader.replace('#include <map_fragment>',`
      float distM=abs(lane.z)*.5-abs(lane.x);
      float pixelM=clamp(max(fwidth(lane.x),fwidth(lane.y)),.001,.3);
      bool ride=lane.z>0.;
      if(!ride&&lane.w>.5)discard;
      float blockM=max(abs(distM-.225),abs(mod(lane.y,.84)-.42));
      float borderM=ride?(1.-smoothstep(.184,.184+pixelM,blockM))*smoothstep(.45,.7,lane.w):
        1.-smoothstep(.027,.027+pixelM,abs(distM-.09));
      vec2 pM=vec2(mod(lane.y,max(periodM,1.))-.5*periodM,-lane.x);
      float signM=(1.-smoothstep(.025,.025+pixelM,cycleM(pM)))*step(1.,periodM);
      vec3 baseM=ride?vec3(.037,.292,.224):vec3(.313,.147,.103);
      float fadeM=1.-smoothstep(.055,.26,pixelM);
      diffuseColor.rgb=mix(baseM,vec3(.93,.92,.85),max(borderM,signM)*fadeM);
    `)
  }
  return mat
}

export function createBikeLanes(scene,map,graphData,edges){
  const bins=index(map.marked),active=new Map(),material=finish()
  let previous
  function update(x,z){
    const a=tile(x),b=tile(z),id=key(a,b)
    if(previous===id)return active.size
    previous=id
    for(const [key,m] of active){
      if(Math.max(Math.abs(m.userData.i-a),Math.abs(m.userData.j-b))<=2)continue
      scene.remove(m);m.geometry.dispose();active.delete(key)
    }
    for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
      const k=key(i,j),rows=bins.get(k)
      if(!rows||active.has(k))continue
      const mesh=new T.Mesh(build(rows,edges),material)
      mesh.name='Minsk cycleways '+k;mesh.userData={i,j};mesh.receiveShadow=true
      scene.add(mesh);active.set(k,mesh)
    }
    return active.size
  }
  update.dispose=()=>{
    for(const m of active.values()){scene.remove(m);m.geometry.dispose()}
    active.clear();material.dispose();previous=null
  }
  return update
}
