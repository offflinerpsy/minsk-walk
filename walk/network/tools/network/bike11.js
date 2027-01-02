import {cycleAlignment22,cyclePaint22,legs22,appendCycle22} from './cycle22.js'
import bike12 from '../../data/bike12.json' with {type:'json'}
import {bindGround} from '../../../src/minskMaterials.js'
import {asphaltFunctions} from '../../../src/roadSurface.js'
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
      const dedicated=parseFloat(t['cycleway:width']??bike12.widths[id])
      const width=dedicated>0?T.MathUtils.clamp(dedicated,1,4):T.MathUtils.clamp(parseFloat(t.width)||2.4,1.5,2.4)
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
      const l=k?offset(s,segs[k-1],1,width):end(s,s.a,1,width)
      const r=k+1<segs.length?offset(s,segs[k+1],1,width):end(s,s.b,-1,width)
      s.left=l;s.right=r
      if(!outside(s.a)||!outside(s.b))continue
      const n=Math.ceil(s.len/60)
      for(let t=0;t<n;t++){
        const mid=s.len*(t+.5)/n
        const i=tile(s.a[0]+s.u*mid),j=tile(s.a[1]+s.v*mid),bin=key(i,j)
        if(!bins.has(bin))bins.set(bin,[])
        bins.get(bin).push({s,l,r,segs,id,length,width,crossing,start:t/n,stop:(t+1)/n})
      }
    }
  }
  if([237555760,...legs22,280059043].every(id=>ways.some(w=>w.id===id))){
    const batch=bins.get('1,12')
    if(batch)batch.cycle22=cycleAlignment22(ways)
  }
  return bins
}

// One decision per PAIR of squares, shared by all triangles of its cell.
// Walk the actual strip offsets through way vertices. A centre-only sample
// or interpolating 0/1 at road edges clips oblique markings into slivers.
const cell=.84
function wholePair({segs,width,length},center,edges){
  if(center<.22||center+.22>length)return false
  for(const d of [center-.22,center,center+.22]){
    const s=segs.find(q=>q.start+q.len>=d)
    if(!s)return false
    const t=(d-s.start)/s.len
    for(const side of [-1,1])for(const inset of [.01,.225,.44]){
      const h=side*(1-2*inset/width)
      const x=s.a[0]+s.u*(d-s.start)+h*(s.left[0]*(1-t)+s.right[0]*t)
      const z=s.a[1]+s.v*(d-s.start)+h*(s.left[1]*(1-t)+s.right[1]*t)
      if(Math.abs(edges.height(x,z)-.009)>=.0003)return false
    }
  }
  return true
}

function build(rows,edges){
  const positions=[],paint=[],indices=[],ids=new Set()
  const site=rows.cycle22&&appendCycle22(rows.cycle22,edges,positions,paint,indices)
  if(site)for(const id of legs22)ids.add(id)
  for(const row of rows){
    if(site&&legs22.includes(row.id))continue
    const {s,l,r,id,length,width,crossing,start,stop}=row
    const pitch=length/Math.max(1,Math.round(length/36))
    const begin=s.start+start*s.len,end=s.start+stop*s.len
    // Centre the pattern on the way. Never restart the phase at a tile cut.
    const origin=length/2-cell/2
    const first=crossing?Math.floor((begin-origin)/cell):0
    const last=crossing?Math.ceil((end-origin)/cell)-1:0
    for(let n=first;n<=last;n++){
      const base=origin+n*cell
      const lo=crossing?Math.max(begin,base):begin,hi=crossing?Math.min(end,base+cell):end
      if(hi-lo<1e-7)continue
      const enabled=crossing&&wholePair(row,base+cell/2,edges)
      const count=Math.ceil((hi-lo)/(crossing ? .26 : 1.5))
      for(let k=0;k<=count;k++){
        const m=lo+(hi-lo)*k/count,d=m-s.start,t=d/s.len
        const x=s.a[0]+s.u*d,z=s.a[1]+s.v*d
        for(const side of [-1,0,1]){
          const a=x+side*(l[0]*(1-t)+r[0]*t),b=z+side*(l[1]*(1-t)+r[1]*t)
          const h=edges.height(a,b),asphalt=Math.abs(h-.009)<.0003
          positions.push(a,ground(a,b)+Math.max(h,.004)+.009,b)
          paint.push(side*width*.5,m,crossing?width:-width,asphalt?1:0)
          paint.push(length<4?0:pitch,enabled?m-base:-1)
        }
        if(!k||Math.max(Math.abs(x),Math.abs(z))<=R+2)continue
        const a=positions.length/3-6
        for(let b=a;b<a+2;b++)indices.push(b,b+1,b+3,b+1,b+4,b+3)
        ids.add(id)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const interleaved=new T.InterleavedBuffer(new Float32Array(paint),6)
  g.setAttribute('bikeData',new T.InterleavedBufferAttribute(interleaved,4,0))
  g.setAttribute('repeatMetres',new T.InterleavedBufferAttribute(interleaved,1,4))
  g.setAttribute('squareMetres',new T.InterleavedBufferAttribute(interleaved,1,5))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.userData.ids=[...ids]
  if(site)g.userData.cycle22=site
  return g
}

function finish(){
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.45,polygonOffsetUnits:-1})
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 bikeData; attribute float repeatMetres; attribute float squareMetres; varying float squareM; varying vec4 lane; varying float periodM; varying vec2 cycleXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n lane=bikeData; periodM=repeatMetres; squareM=squareMetres; cycleXZ=position.xz;')
    s.fragmentShader=`
      ${asphaltFunctions}
      varying vec2 cycleXZ;
      varying vec4 lane;
      varying float periodM;
      varying float squareM;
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
      vec3 chips=roadAggregate(cycleXZ,0.);
      if(!ride&&lane.w>.5)discard;
      float blockM=max(abs(distM-.225),abs(squareM-.42));
      float borderM=ride?(1.-smoothstep(.184,.184+min(pixelM,.036),blockM)):
        1.-smoothstep(.027,.027+pixelM,abs(distM-.09));
      vec2 pM=vec2(mod(lane.y,max(periodM,1.))-.5*periodM,-lane.x);
      float signM=(1.-smoothstep(.025,.025+pixelM,cycleM(pM)))*step(1.,periodM);
      // Pigmented binder retains the same aggregate scale and sun response
      // as the adjoining road. The applied white paint fills most pores.
      vec3 baseM=ride?vec3(.057,.253,.196):vec3(.269,.135,.102);
      float rimM=1.-smoothstep(.015,.095,distM);
      baseM*=mix(vec3(1.),chips,.79)*(1.-.125*rimM);
      ${cyclePaint22}
      vec3 enamelM=vec3(.93,.92,.85)*mix(vec3(1.),chips,.13);
      float fadeM=1.-smoothstep(.055,.26,pixelM);
      diffuseColor.rgb=mix(baseM,enamelM,max(borderM,signM)*fadeM);
    `)
    bindGround(s)
  }
  return mat
}

// A few short blades break the straight ground silhouette only where a path
// actually meets bare terrain. One nearby batch, independent of route travel.
function verge(scene,bins,edges){
  let previous,mesh
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  function release(){
    if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh=null}
  }
  function update(x,z){
    const cx=12*Math.round(x/12),cz=12*Math.round(z/12),id=key(cx,cz)
    if(previous===id)return
    previous=id;release()
    const pos=[],colors=[]
    for(let i=tile(cx-60);i<=tile(cx+60);i++)for(let j=tile(cz-60);j<=tile(cz+60);j++){
      for(const {s,l,r,start,stop,id} of bins.get(key(i,j))??[]){
        const len=(stop-start)*s.len,mid=(start+stop)*.5*s.len
        if(Math.hypot(s.a[0]+s.u*mid-cx,s.a[1]+s.v*mid-cz)>25+len/2)continue
        let seed=(id^Math.round((s.start+s.len*start)*100))>>>0
        function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
        for(let d=random()*.36;d<len;d+=.15+random()*.36){
          const t=start+d/s.len,side=random()<.5?-1:1
          const u=s.a[0]+s.u*t*s.len+side*(l[0]*(1-t)+r[0]*t)
          const v=s.a[1]+s.v*t*s.len+side*(l[1]*(1-t)+r[1]*t)
          // Keep all random draws before visibility tests for reproducible clumps.
          const h=.026+.047*random(),spread=.08*random(),phase=random()*6.28
          if((u-cx)**2+(v-cz)**2>625||edges.height(u,v)>.001)continue
          for(let k=0;k<7;k++){
            const angle=phase+2.4*k,a=Math.sin(angle),b=Math.cos(angle)
            const offset=(k-3)*.018,margin=side*(.012+spread+.017*b)
            const X=u+s.u*offset-s.v*margin,Z=v+s.v*offset+s.u*margin,Y=ground(X,Z)
            pos.push(X-.006*a,Y-.004,Z-.006*b,X+.006*a,Y-.004,Z+.006*b,
              X+.026*b,Y+h*(.86+.24*a),Z-.026*a)
            colors.push(.116,.158,.057,.116,.158,.057,.28+.056*b,.341+.043*b,.126)
          }
        }
      }
    }
    if(!pos.length)return
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    mesh=new T.Mesh(geometry,mat);mesh.name='Minsk cycle verge';mesh.receiveShadow=true
    scene.add(mesh)
  }
  update.dispose=()=>{release();mat.dispose();previous=null}
  return update
}

export function createBikeLanes(scene,map,graphData,edges){
  const bins=index(map.marked),active=new Map(),material=finish()
  const grass=verge(scene,bins,edges)
  let previous
  function update(x,z){
    grass(x,z)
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
    active.clear();grass.dispose();material.dispose();previous=null
  }
  return update
}
