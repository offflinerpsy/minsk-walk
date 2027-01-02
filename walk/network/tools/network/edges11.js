import {createGate22,gateRise22} from './gate22.js'
import {asphalt20} from './crossing20.js'
import {boundary21} from './verges21.js'
import {createKerbs} from './kerbs13.js'
import {bindPuddles} from './puddle12.js'
import {bindStreetLight} from './light12.js'
import parkPaths from '../../data/parkPaths12.json' with {type:'json'}
import bike12 from '../../data/bike12.json' with {type:'json'}
import plazas from '../../data/plazas11.json' with {type:'json'}
import {bindGround} from '../../../src/minskMaterials.js'
import {asphaltFunctions} from '../../../src/roadSurface.js'
import {createFootGraph} from './virtual-route.mjs'
import * as T from 'three'
import {ground,R} from '../../../src/geo.js'

const tile=x=>Math.floor(x/300)
const key=(i,j)=>i+','+j
const rise=[.009,.137,.125]

// Crosswalk cuts use the same stripe width as paintGeometry, with a small
// landing beyond each end. Index the full segment, even on a tile seam.
function crossings(map){
  const bins=new Map()
  for(const [layer,width] of [['zebra',3.6],['unmarked',3],['bikeCrossings',2.4],['bikeDesignatedCrossings',2.4]]){
    for(const {id,points,tags={}} of map.marked?.[layer]??[]){
      if(tags.bridge==='yes'||tags.tunnel==='yes')continue
      const [x,z]=points[0],[a,b]=points.at(-1),len=Math.hypot(a-x,b-z)
      if(len<.1)continue
      const cycle=layer.startsWith('bike')?tags['cycleway:width']??bike12.widths[id]:null
      const w=T.MathUtils.clamp(parseFloat(cycle)||parseFloat(tags.width)||width,1,8)/2+.12
      const u=(a-x)/len,v=(b-z)/len
      const ramp={id,ped:layer==='zebra',u,v,w,x,z,len}
      for(let i=tile(Math.min(x,a)-12);i<=tile(Math.max(x,a)+12);i++)
        for(let j=tile(Math.min(z,b)-12);j<=tile(Math.max(z,b)+12);j++){
          const id=key(i,j)
          if(!bins.has(id))bins.set(id,[])
          bins.get(id).push(ramp)
        }
    }
  }
  return bins
}

// Split convex pieces before sampling height. Outside the square core the
// clamped DEM varies in at most one direction, linearly between 12.5 m knots.
function split(parts,u,v,d){
  const size=parts.length
  for(let i=0;i<size;i++){
    const p=parts[i]
    let lo=Infinity,hi=-Infinity
    for(const q of p){
      const h=u*q.x+v*q.y-d
      lo=Math.min(lo,h);hi=Math.max(hi,h)
    }
    if(lo>=-1e-7||hi<=1e-7)continue
    const a=[],b=[]
    let prev=p.at(-1),l=u*prev.x+v*prev.y-d
    for(const q of p){
      const h=u*q.x+v*q.y-d
      if(l*h<0){
        const t=prev.clone().lerp(q,l/(l-h))
        a.push(t);b.push(t)
      }
      if(h<=0)a.push(q)
      if(h>=0)b.push(q)
      prev=q;l=h
    }
    if(a.length>=3&&b.length>=3){
      parts[i]=a;parts.push(b)
    }
  }
}
function buildTile(i,j,encoded,ramps){
  const bin=atob(encoded),pos=[],attr=[],outlines=[]
  let cursor=0
  function read(){cursor+=2;return bin.charCodeAt(cursor-2)+256*bin.charCodeAt(cursor-1)}
  function elevation(p,type){
    let f=1
    if(type)for(const {u,v,w,x,z,len} of ramps){
      const a=p.x-x,b=p.y-z,t=u*a+v*b
      f=Math.min(f,Math.max(0,Math.abs(u*b-v*a)-w,-t-3,t-len-3))
    }
    return type ? .012+(rise[type]-.012)*f:rise[0]
  }
  function emit(p,type,axis,bottom=false){
    pos.push(p.x,ground(p.x,p.y)+(bottom?-.006:elevation(p,type)),p.y)
    attr.push(type,axis?p.x:p.y,bottom?0:1)
  }
  const along=(a,b)=>Math.abs(a.x-b.x)>Math.abs(a.y-b.y)
  function boundaries(p,type,cut){
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
    for(const q of p){
      minX=Math.min(minX,q.x);maxX=Math.max(maxX,q.x)
      minZ=Math.min(minZ,q.y);maxZ=Math.max(maxZ,q.y)
    }
    for(let x=Math.floor(Math.max(-R,minX)/12.5)*12.5+12.5;x<Math.min(R,maxX);x+=12.5)cut(1,0,x)
    for(let z=Math.floor(Math.max(-R,minZ)/12.5)*12.5+12.5;z<Math.min(R,maxZ);z+=12.5)cut(0,1,z)
    if(!type)return
    for(const {u,v,w,x,z,len} of ramps){
      const a=x+u*len,b=z+v*len
      if(Math.max(a,x)+10<minX||Math.min(a,x)-10>maxX||Math.max(b,z)+10<minZ||Math.min(b,z)-10>maxZ)continue
      const bias=u*z-v*x,center=u*x+v*z
      for(const t of [-w-1,-w,w,w+1])cut(-v,u,bias+t)
      for(const t of [-4,-3,len+3,len+4])cut(u,v,center+t)
    }
  }
  const curbEdges=new Set()
  const vertex=p=>Math.round((p.x-i*300)*100)*32768+Math.round((p.y-j*300)*100)
  function skirt(a,b,type){
    if(a.x===b.x&&a.x%300===0||a.y===b.y&&a.y%300===0)return
    // Sidewalk and curb share the same boundary. Only the higher wall owns it.
    const e=vertex(a),f=vertex(b),id=Math.min(e,f)+','+Math.max(e,f)
    if(type===1)curbEdges.add(id)
    else if(curbEdges.has(id))return
    const axis=along(a,b),ts=[0,1]
    boundaries([a,b],type,(u,v,d)=>{
      const t=(d-u*a.x-v*a.y)/(u*(b.x-a.x)+v*(b.y-a.y))
      if(t>0&&t<1)ts.push(t)
    })
    ts.sort((a,b)=>a-b)
    let prev=a
    for(let k=1;k<ts.length;k++){
      if(ts[k]-ts[k-1]<1e-8)continue
      const q=a.clone().lerp(b,ts[k])
      emit(prev,type,axis);emit(q,type,axis);emit(q,type,axis,true)
      emit(q,type,axis,true);emit(prev,type,axis,true);emit(prev,type,axis)
      prev=q
    }
  }
  for(let type=0;type<3;type++){
    let count
    while((count=read())){
      const rings=[]
      for(let r=0;r<count;r++){
        const n=read(),ring=[]
        for(let k=0;k<n;k++)ring.push(new T.Vector2(i*300+read()/100,j*300+read()/100))
        boundary21(outlines,ring,type)
        rings.push(ring)
        if(type)for(let k=0;k<n;k++)skirt(ring[k],ring[(k+1)%n],type)
      }
      const triangles=T.ShapeUtils.triangulateShape(rings[0],rings.slice(1)),verts=rings.flat()
      for(const tri of triangles){
        const p=tri.map(t=>verts[t]),parts=[p]
        let axis=false,longest=0
        if(type===1)for(let k=0;k<3;k++){
          const a=p[k],b=p[(k+1)%3],len=a.distanceToSquared(b)
          if(len>longest){longest=len;axis=along(a,b)}
        }
        boundaries(p,type,(u,v,d)=>split(parts,u,v,d))
        for(const part of parts)for(let n=2;n<part.length;n++){
          emit(part[0],type,axis);emit(part[n],type,axis);emit(part[n-1],type,axis)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(attr,3))
  g.userData.boundary21=new Float32Array(outlines)
  g.computeVertexNormals()
  return g
}

// Courtyard paths are graph segments, never straight chords between POIs.
// Keep only node indices in the spatial index. Four millimetres of lift put
// the pavers underneath the street, sidewalk and painted markings.
// The supplement is indexed by both graph endpoints, never by a shared
// vertex. Mixed entries hold centimetre ranges for ways crossing park edges.
function parkFinishes(graph){
  const lookup=new Map()
  if(graph.n!==parkPaths.nodes||graph.m!==parkPaths.edges)return lookup
  const types={asphalt:3,compacted:4,gravel:5,pebblestone:5,fine_gravel:6,
    dirt:7,earth:7,ground:7,unpaved:7,sand:8}
  for(const [surface,ways] of Object.entries(parkPaths.ways)){
    for(const [, ...segments] of ways)for(const segment of segments){
      if(Array.isArray(segment))lookup.set(segment[0],{type:types[surface],runs:segment.slice(1)})
      else lookup.set(segment,types[surface])
    }
  }
  return lookup
}
function pathIndex(graphData){
  const bytes=typeof graphData==='string'?Uint8Array.from(atob(graphData),c=>c.charCodeAt(0)):graphData
  const graph=createFootGraph(bytes),bins=new Map()
  // Extra OSM footways belong to the display only. Do not mutate graph.arcs
  // or turn a shared cycleway endpoint into a pedestrian routing connection.
  const extra=[],asphalt=new Set(),narrow=new Map()
  const coord=id=>id<graph.n?graph.coord(id):extra[id-graph.n]
  function add(a,b){
    const [x,z]=coord(a),[u,v]=coord(b)
    for(let i=tile(Math.min(x,u)-1.1);i<=tile(Math.max(x,u)+1.1);i++)
      for(let j=tile(Math.min(z,v)-1.1);j<=tile(Math.max(z,v)+1.1);j++){
        if(Math.max(Math.abs(i*300+150),Math.abs(j*300+150))<=R)continue
        const id=key(i,j)
        if(!bins.has(id))bins.set(id,[])
        bins.get(id).push(a,b)
      }
  }
  graph.pairs(add)
  for(const {points,surface,halfWidth} of bike12.footways){
    const start=graph.n+extra.length
    extra.push(...points)
    for(let k=1;k<points.length;k++){
      const a=start+k-1
      if(surface==='asphalt')asphalt.add(a)
      if(halfWidth)narrow.set(a,halfWidth)
      add(a,a+1)
    }
  }
  return {coord,bins,asphalt,narrow,park:parkFinishes(graph),nodes:graph.n}
}
function pathTile(i,j,{coord,bins,asphalt,narrow,park,nodes}){
  const ids=bins.get(key(i,j)),pos=[],attr=[]
  const x0=i*300,z0=j*300
  // Actual paved polygons, with openings. Split at the same DEM knots as paths.
  const coords=plazas.tiles[key(i,j)]||[]
  for(let n=0;n<coords.length;n+=6){
    const pieces=[[0,2,4].map(k=>new T.Vector2(coords[n+k]/100,coords[n+k+1]/100))]
    for(let d=12.5;d<300;d+=12.5){
      if(Math.abs(x0+d)<R)split(pieces,1,0,x0+d)
      if(Math.abs(z0+d)<R)split(pieces,0,1,z0+d)
    }
    for(const points of pieces){
      if(!T.ShapeUtils.isClockWise(points))points.reverse()
      for(let u=2;u<points.length;u++)for(const q of [points[0],points[u-1],points[u]]){
        pos.push(q.x,ground(q.x,q.y)+.002,q.y);attr.push(2,0,1)
      }
    }
  }
  for(let k=0;k<(ids?.length||0);k+=2){
    const surface=ids[k]<nodes?park.get(ids[k]*nodes+ids[k+1]):null
    const fallback=asphalt.has(ids[k])?3:2
    const [x,z]=coord(ids[k]),[a,b]=coord(ids[k+1]),len=Math.hypot(x-a,z-b)
    if(len<.01)continue
    const u=(a-x)/len,v=(b-z)/len
    const pt=(d,t)=>new T.Vector2(x+d*u-t*v,z+d*v+t*u)
    const w=narrow.get(ids[k])??1.05,cap=.94*w/1.05,tip=.48*w/1.05
    const pieces=[[pt(0,-w),pt(len,-w),pt(len+cap,-tip),pt(len+cap,tip),
      pt(len,w),pt(0,w),pt(-cap,tip),pt(-cap,-tip)]]
    if(surface?.runs)for(const d of surface.runs){
      if(d>0)split(pieces,u,v,u*x+v*z+d*.01)
    }
    for(const axis of [0,1]){
      const low=axis?z0:x0
      split(pieces,1-axis,axis,low);split(pieces,1-axis,axis,low+300)
      const m=axis?Math.min(z,b):Math.min(x,a),n=axis?Math.max(z,b):Math.max(x,a)
      for(let d=(Math.floor((m-1.1)/12.5)+1)*12.5;d<n+1.1;d+=12.5)
        if(Math.abs(d)<R)split(pieces,1-axis,axis,d)
    }
    for(const p of pieces){
      const center=p.reduce((q,r)=>q.add(r),new T.Vector2()).multiplyScalar(1/p.length)
      if(tile(center.x)!==i||tile(center.y)!==j)continue
      let finish=surface??fallback
      if(surface?.runs){
        const d=((center.x-x)*u+(center.y-z)*v)*100
        finish=fallback
        const runs=surface.runs
        for(let h=0;h<runs.length;h+=2)
          if((runs[h]===0||d>=runs[h])&&(runs[h+1]<0||d<=runs[h+1]))finish=surface.type
      }
      for(let n=2;n<p.length;n++)for(const q of [p[0],p[n],p[n-1]]){
        const lateral=finish>=4?((q.y-z)*u-(q.x-x)*v)/w:0
        pos.push(q.x,ground(q.x,q.y)+.004,q.y);attr.push(finish,lateral,1)
      }
    }
  }
  if(!pos.length)return null
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('finish',new T.Float32BufferAttribute(attr,3))
  g.computeVertexNormals()
  return g
}

function materials(scene){
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.15,polygonOffsetUnits:-.65})
  // The same panorama and lighting phase as the sky. No second scene render.
  const sky={value:null},rotation={value:0},intensity={value:0}
  material.onBeforeRender=()=>{
    sky.value=scene.background?.isTexture?scene.background:null
    rotation.value=scene.backgroundRotation.y
    intensity.value=sky.value?scene.backgroundIntensity:0
  }
  material.onBeforeCompile=s=>{
    s.uniforms.sky11=sky;s.uniforms.rotation11=rotation;s.uniforms.intensity11=intensity
    s.vertexShader='attribute vec3 finish; varying vec3 street; varying vec2 worldXZ;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n street=finish; worldXZ=position.xz;')
    s.fragmentShader=`
      ${asphaltFunctions}
      uniform sampler2D sky11;
      uniform float rotation11,intensity11;
      varying vec3 street;
      varying vec2 worldXZ;
      float grain11(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z)-.5;
      }
      float noise11(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(grain11(i),grain11(i+vec2(1,0)),u.x),
                   mix(grain11(i+vec2(0,1)),grain11(i+vec2(1)),u.x),u.y);
      }
      // Integer rather than sin hashes keep the same repairs on mobile GPUs.
      float cell11(ivec2 p,uint seed){
        uint h=uint(p.x)*374761393u^uint(p.y)*668265263u^seed*2246822519u;
        h=(h^(h>>13u))*1274126177u;
        return float(h^(h>>16u))/4294967296.;
      }
      vec2 local11(vec2 p,float stepM,ivec2 cell,uint seed,float turn){
        vec2 center=vec2(cell11(cell,seed+10u),cell11(cell,seed+20u));
        vec2 q=mod(p,stepM)-2.-center*(stepM-4.);
        return mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q;
      }
    `+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=worldXZ;
      float pixel=max(length(dFdx(p)),length(dFdy(p)));
      float grit=grain11(floor(p*76.))*(1.-smoothstep(.008,.048,pixel));
      float fleck=grain11(floor(p*22.))*(1.-smoothstep(.03,.15,pixel));
      float joint=min(fract(street.y),1.-fract(street.y));
      float aa=clamp(fwidth(street.y),.002,.07);
      float cloud=noise11(p*.27),smudge=noise11(p*1.37),speck=noise11(p*6.8);
      float wet11=0.;
      if(street.x>3.5){
        // Worn centre and irregular, damp margins. Stone sizes are world
        // metres and fade out at distance instead of shimmering on approach.
        float shoulder=smoothstep(.61,1.07,abs(street.y)+.15*smudge+.12*speck+.05*fleck);
        bool gravel12=street.x>4.5&&street.x<6.5;
        vec3 soil12=street.x<4.5?vec3(.447,.344,.219):
          (gravel12?vec3(.409,.366,.307):
          (street.x<7.5?vec3(.273,.181,.103):vec3(.613,.477,.289)));
        float wear12=.20*cloud+.19*smudge+.17*speck+.16*grit+.13*fleck;
        float detail12=1.-smoothstep(.008,.062,pixel);
        if(detail12>0.){
          float scale12=gravel12?(street.x<5.5?19.:35.):26.;
          vec2 rock12=mat2(.8,.6,-.6,.8)*p*scale12;
          vec2 id12=floor(rock12);
          float tone12=grain11(id12);
          vec2 shift12=.39*vec2(grain11(id12+12.),grain11(id12+73.));
          vec2 q12=fract(rock12)-.5-shift12;
          float stone12=1.-smoothstep(.18,.34+.21*pixel*scale12,length(q12*vec2(1.,1.25))+.08*tone12);
          float density12=gravel12?1.:.25+.28*shoulder;
          wear12+=detail12*density12*stone12*(.10+.97*tone12-.72*q12.y);
        }
        diffuseColor.rgb=mix(soil12,soil12*vec3(.60,.67,.54),shoulder)*(1.+wear12);
      }else if(street.x>2.5){
        diffuseColor.rgb=vec3(.177,.179,.183)*roadAggregate(p,cloud+.15*smudge)*
          (1.+.22*grit+.14*fleck+.12*cloud+.08*speck);
      }else if(street.x<.5){
        vec3 aggregate=roadAggregate(p,cloud+.15*smudge);
        vec3 asphalt=vec3(.143,.148,.157)*(1.+.30*grit+.14*fleck+.23*cloud+.14*smudge+.10*speck);
        asphalt*=mix(vec3(1.),aggregate,.93);
        // Saw-cut patch with a dark bitumen seal. The footprint and orientation
        // vary independently of the underlying photograph and its UV period.
        ivec2 block=ivec2(floor(p/10.));
        if(cell11(block,83u)<.29){
          vec2 at=local11(p,10.,block,83u,.35*(cell11(block,123u)-.5));
          vec2 sd=abs(at)-vec2(.56+.92*cell11(block,113u),.34+.54*cell11(block,133u));
          float d=max(sd.x,sd.y)+.056*speck+.018*fleck+.025*smudge;
          float seal=1.-smoothstep(.015,.032+pixel,abs(d));
          float fill=1.-smoothstep(-.012,.012+pixel,d);
          float contrast=mix(.62,.86,cell11(block,143u));
          asphalt*=1.-(1.-contrast)*fill-.34*seal*(1.-smoothstep(.05,.24,pixel));
        }
        // Random shallow depressions. Fringe darkening extends beyond open water.
        ivec2 basin=ivec2(floor(p/13.));
        if(cell11(basin,311u)<.24){
          vec2 r=local11(p,13.,basin,311u,3.14*(cell11(basin,351u)-.5));
          float radius=.38+.95*cell11(basin,341u);
          float shore=length(r*vec2(1.,1.85))/radius+.52*smudge+.23*speck+.083*fleck+.05*grit;
          float dark=1.-smoothstep(.88,1.24+pixel,shore);
          wet11=1.-smoothstep(.80,.91+pixel,shore);
          asphalt*=1.-.43*dark-.19*wet11;
        }
        diffuseColor.rgb=asphalt;
      }else if(street.x<1.5){
        float seam=(1.-smoothstep(.006,.011+aa,joint))*(1.-smoothstep(.025,.10,aa));
        float bevel=smoothstep(.86,1.,street.z);
        diffuseColor.rgb=vec3(.52,.50,.463)*(.56+.44*street.z+.045*bevel)*
          (1.+.33*grit+.17*fleck+.085*grain11(vec2(floor(street.y),3.))-.62*seam+.11*smudge)*
          mix(vec3(1.),mwSlab(p),.66);
      }else{
        vec2 slab=p/vec2(.40,.20);
        slab.x+=.5*mod(floor(slab.y),2.);
        vec2 edge=(.5-abs(fract(slab)-.5))*vec2(.40,.20);
        float setback=min(edge.x,edge.y)+.0015*grit;
        float nearTile=1.-smoothstep(.018,.115,pixel);
        float mortar=(1.-smoothstep(.001,.004+.48*pixel,setback))*nearTile;
        float lip=(1.-smoothstep(.001,.003+.35*pixel,abs(setback-.007)))*nearTile;
        float unit=grain11(floor(slab))*(1.-smoothstep(.07,.29,pixel));
        float dirt=smoothstep(.16,.56,.75*cloud+.63*smudge+.19*speck);
        vec3 stone=vec3(.455,.411,.353)*(.55+.45*street.z)*
          (1.+.14*grit+.08*fleck-.49*mortar+.106*lip+.22*unit+.13*cloud+.065*smudge-.19*dirt);
        diffuseColor.rgb=stone*mix(vec3(1.),mwSlab(p),.79);
        ${asphalt20}
      }
    `).replace('#include <opaque_fragment>',`
      if(wet11>0.&&intensity11>0.){
        vec3 incident=-inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        vec3 ripple=normalize(vec3(.012*speck,1.,.012*smudge+.008*fleck));
        vec3 ray=reflect(incident,ripple);
        ray.xz=mat2(cos(rotation11),sin(rotation11),-sin(rotation11),cos(rotation11))*ray.xz;
        vec3 light11=texture2D(sky11,equirectUv(normalize(ray)),.9).rgb*intensity11;
        float fresnel=.038+.91*pow(1.-clamp(abs(dot(incident,ripple)),0.,1.),5.);
        outgoingLight=mix(outgoingLight,light11,wet11*fresnel);
      }
      #include <opaque_fragment>
    `)
    bindGround(s)
    bindStreetLight(s,scene)
    bindPuddles(s,scene)
  }
  return material
}

// Lazy 10 m bins avoid rescanning a whole tile for each cycle paint vertex.
// Barycentric interpolation returns the same ordinate as a downward pick.
function meshHeight(mesh,x,z){
  const {i,j}=mesh.userData,p=mesh.geometry.attributes.position.array
  const index=(x,z)=>Math.floor(x/10)-i*30+32*(Math.floor(z/10)-j*30)
  if(!mesh.userData.grid){
    const grid=mesh.userData.grid=[]
    for(let n=0;n<p.length;n+=9){
      const a=p[n],b=p[n+2],c=p[n+3],d=p[n+5],e=p[n+6],f=p[n+8]
      if(Math.abs((c-a)*(f-b)-(d-b)*(e-a))<1e-9)continue
      const lo=index(Math.min(a,c,e),Math.min(b,d,f)),hi=index(Math.max(a,c,e),Math.max(b,d,f))
      for(let row=lo;row<=hi;row+=32)for(let col=row;col<=row+(hi%32-lo%32);col++)
        (grid[col]??=[]).push(n)
    }
  }
  const bin=mesh.userData.grid[index(x,z)]
  if(!bin)return null
  let high=-Infinity
  for(const n of bin){
    const a=p[n],b=p[n+2],c=p[n+3]-a,d=p[n+5]-b,e=p[n+6]-a,f=p[n+8]-b
    const det=c*f-d*e,u=((x-a)*f-(z-b)*e)/det,v=((z-b)*c-(x-a)*d)/det
    if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)
      high=Math.max(high,p[n+1]*(1-u-v)+p[n+4]*u+p[n+7]*v)
  }
  return high===-Infinity?null:high
}
// Paired island stripes are clipped offline against these exact tile polygons.
// Keep them out of meshHeight so road users still sample the asphalt itself.
function addIslandPaint(parent,rows,material){
  const pos=[],rgb=[],color=new T.Color()
  for(const {groups} of rows)for(const group of groups)for(const [yellow,...ring] of group){
    color.set(yellow?0xe8b841:0xf5f2e6)
    for(const k of [0,1,2,0,2,3]){
      const [x,z]=ring[k]
      pos.push(x,ground(x,z)+.018,z)
      rgb.push(color.r,color.g,color.b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  g.userData.ids=rows.map(r=>r.id)
  const paint=new T.Mesh(g,material)
  paint.name='Minsk island zebra'
  paint.receiveShadow=true
  parent.add(paint)
  parent.geometry.addEventListener('dispose',()=>g.dispose())
}

export function createStreetEdges(scene,map,graphData){
  const islandMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const islandIds=new Set((map.marked?.zebra??[]).filter(r=>r.tags?.['crossing:island']==='yes').map(r=>r.id))
  const active=new Map(),material=materials(scene),ramps=crossings(map)
  const gate=createGate22(scene)
  const kerbs=createKerbs(scene,ramps,map.marked)
  const paths=new Map(),pavers=materials(scene)
  pavers.polygonOffset=false
  let last=null,index=null
  function update(x,z){
    gate(x,z)
    const a=tile(x),b=tile(z),id=key(a,b)
    if(last===id){kerbs(x,z,active,update.height);return active.size}
    last=id
    if(graphData&&Math.max(Math.abs(a*300+150),Math.abs(b*300+150))>R-300)index??=pathIndex(graphData)
    for(const [k,m] of paths){
      if(Math.max(Math.abs(m.userData.i-a),Math.abs(m.userData.j-b))<=1)continue
      scene.remove(m);m.geometry.dispose();paths.delete(k)
    }
    if(index)for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      const k=key(i,j)
      if(paths.has(k))continue
      const g=pathTile(i,j,index)
      if(!g)continue
      const m=new T.Mesh(g,pavers)
      m.receiveShadow=true;m.name='Minsk paths '+k;m.userData={i,j}
      paths.set(k,m);scene.add(m)
    }
    for(const [k,m] of active){
      if(Math.max(Math.abs(m.userData.i-a),Math.abs(m.userData.j-b))<=3)continue
      scene.remove(m);m.geometry.dispose();active.delete(k)
    }
    for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){
      const k=key(i,j),encoded=map.edges11?.[k]
      if(!encoded||active.has(k)||Math.max(Math.abs(i*300+150),Math.abs(j*300+150))<=R)continue
      const m=new T.Mesh(buildTile(i,j,encoded,ramps.get(k)??[]),material)
      m.receiveShadow=true;m.name='Minsk streets '+k;m.userData={i,j}
      const islands=bike12.islands[k]?.filter(r=>islandIds.has(r.id))
      if(islands?.length)addIslandPaint(m,islands,islandMaterial)
      active.set(k,m);scene.add(m)
    }
    kerbs(x,z,active,update.height)
    return active.size
  }
  update.height=(x,z)=>{
    const step=gateRise22(x,z)
    if(step)return step
    const k=key(tile(x),tile(z)),m=active.get(k),path=paths.get(k)
    if(!m&&!path)return 0
    const y=(m?meshHeight(m,x,z):null)??(path?meshHeight(path,x,z):null)
    return y===null?0:T.MathUtils.clamp(y-ground(x,z),0,.137)
  }
  update.dispose=()=>{
    gate.dispose()
    kerbs.dispose()
    for(const m of active.values()){scene.remove(m);m.geometry.dispose()}
    for(const m of paths.values()){scene.remove(m);m.geometry.dispose()}
    paths.clear();pavers.dispose();index=null
    active.clear();material.dispose();islandMaterial.dispose();last=null
  }
  return update
}
