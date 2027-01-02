import * as T from 'three'
import {masonry19,colours19,roofs19} from './facadeTraits19.js'

// Only short, level-derived apartment blocks. A measured height is never
// raised. The local fallback is a shallow hip on a plain rectangular plan.
export function roof19({id,h,source,ring,widths,top,add,idx,color,vertex}){
  if(source!==1||h>9.5||ring.length!==4)return
  const shape=roofs19.get(id)??'hipped'
  if(shape!=='hipped'&&shape!=='gabled')return
  const l=Math.max(...widths),w=Math.min(...widths)
  if(w<6||w>19||l<w*1.12||l>57)return
  const i=widths.indexOf(l),[a,b,c,d]=[0,1,2,3].map(k=>ring[(i+k)%4])
  if(Math.abs(a.distanceTo(d)-w)>.36||Math.abs(c.distanceTo(d)-l)>.36||
    Math.abs(b.distanceTo(c)-w)>.36||Math.abs(a.distanceTo(c)-b.distanceTo(d))>.36)return
  const p=a.clone().lerp(d,.5),q=b.clone().lerp(c,.5)
  const k=shape==='hipped'?w*.38/l:0
  const left=p.clone().lerp(q,k),right=q.clone().lerp(p,k)
  const raised=top+Math.min(1.82,w*.134)
  const zinc=[0x64696b,0x776560,0x686d70,0x796557][id%4]
  function face(points,gable){
    const j=vertex()
    color.set(gable?0xd4c7ab:zinc)
    for(const r of points)add(r.x,r===left||r===right?raised:top,r.y,0,-1,-1)
    idx.push(j,j+1,j+2)
    if(points.length===4)idx.push(j,j+2,j+3)
  }
  face([a,b,right,left]);face([b,c,right],!k)
  face([c,d,left,right]);face([d,a,left],!k)
}

const plaster=[0xe6ce9f,0xf1dfbf,0xc8d0bf,0xe7cab6,0xd9ddcf,0xdfbd93]
const brick=[0xcdb697,0xd4b8a5,0xd6cdb6,0xbd9277]
const panel=[0xd2ccc0,0xcad4d5,0xe3d5b9,0xe0cfbe]
export function style19(id,floors){
  const low=floors<=3,mat=masonry19.get(id)
  const type=mat==='brick'?-8:mat==='plaster'?-7:mat?-9:low?-7:floors<=5&&id%2?-8:-9
  const palette=type===-8?brick:type===-7?plaster:panel
  const tone=colours19.get(id)?.toLowerCase()
  const tint=tone&&/^#[0-9a-f]{6}$/.test(tone)?tone:
    tone&&Object.hasOwn(T.Color.NAMES,tone)?T.Color.NAMES[tone]:palette[id%palette.length]
  return {type,tint,low}
}

// Each wall is rebuilt locally, with no solid sheet behind the opening.
// Positive depth points towards the street. The original entrance bay and
// all its UVs stay on the shell plane. Nothing here adds an entrance.
function buildFace(f,buffer){
  const {id,x,z,ux,uz,w,top,bottom,left,right,h,floors,cols,doors,family}=f
  const {pos,rgb,uv,details,idx,color}=buffer
  const {type,tint,low}=style19(id,floors)
  const step=w/cols,rise=h/floors,seed=(id%8191)/8191
  const stone=low?0xebe1cc:0xccc7bc
  const metal=low?0x707578:0x778088
  const accent=[0x9c6650,0x73898b,0x9a7253,0x7d8b75,0x886652][family-1]
  const base=top-h
  function quad(paint,points,kind=-11,code=seed,r=0,q=0){
    const start=pos.length/3
    color.set(paint)
    for(const [u,y,d] of points){
      pos.push(x+ux*u-uz*d,y,z+uz*u+ux*d)
      rgb.push(color.r,color.g,color.b)
      if(kind>0){
        uv.push(u/step,(top-y)/rise)
        details.push(family,y-left-(right-left)*u/w,doors[0]??-2,doors[1]??-2)
      }else{
        if(kind===-10)uv.push(u-points[0][0]-r,y-points[0][1]-q)
        else uv.push(u,y-base)
        details.push(kind,r,code,q)
      }
    }
    idx.push(start,start+1,start+2,start,start+2,start+3)
  }
  function front(c,a,b,y,Y,d,kind=-11,code,r,q){
    quad(c,[[a,y,d],[b,y,d],[b,Y,d],[a,Y,d]],kind,code,r,q)
  }
  // Open-backed extrusions. Keep the mitres on short returns inside the
  // footprint corners and the sill projection below the sidewalk setback.
  function strip(c,a,b,y,Y,d,start=0){
    front(c,a,b,y,Y,d)
    quad(c,[[a,Y,d],[b,Y,d],[b,Y,start],[a,Y,start]])
    quad(c,[[a,y,start],[b,y,start],[b,y,d],[a,y,d]])
    for(const u of [a,b])quad(c,[[u,y,start],[u,y,d],[u,Y,d],[u,Y,start]])
  }
  function window(a,b,lo,hi,col,row){
    const room=((id%997)*41+col*67+row*311)%997/997
    const D=low?.19:.145
    const dim=low?0xc2ad91:0xafa99e
    // Glazed sash is behind the original OSM wall. The four returns
    // terminate at this exact plane, not at an offset decal.
    front(0xffffff,a,b,lo,hi,-D,-10,room,(b-a)/2,(hi-lo)/2)
    for(const u of [a,b])quad(dim,[[u,lo,0],[u,hi,0],[u,hi,-D],[u,lo,-D]])
    quad(0x817a71,[[a,hi,0],[b,hi,0],[b,hi,-D],[a,hi,-D]])
    quad(stone,[[a,lo,-D],[b,lo,-D],[b,lo,0],[a,lo,0]])
    strip(metal,a-.083,b+.083,lo-.075,lo,.127)
    const light=room<.16?0x888681:0xe0e1d7
    const split=(b-a)>1.79
    for(const pct of split?[.322,.678]:[.495]){
      const m=a+(b-a)*pct
      front(light,m-.029,m+.029,lo,hi,-D+.037)
      for(const u of [m-.029,m+.029])quad(0x98988e,[[u,lo,-D],[u,hi,-D],[u,hi,-D+.037],[u,lo,-D+.037]])
    }
    if(low){
      strip(stone,a-.125,b+.125,hi+.017,hi+.108,.083)
      for(const u of [a-.041,b+.041])front(stone,u-.041,u+.041,lo,hi+.017,.014)
      const y=hi-.348
      front(light,a,b,y-.026,y+.026,-D+.045)
    }
  }
  for(let i=0;i<cols;i++){
    const u=i*step,v=(i+1)*step,at=(i+.5)*step
    const entry=doors.includes(i)
    const stair=entry&&!low
    const width=stair?.294:low?(family===3?.491:.439):[0,.532,.396,.556,.486,.425][family]
    const half=Math.min((step-.48)*.5,step*width*.5,1.18)
    const a=at-half,b=at+half
    const paint=stair?accent:tint
    for(let row=0;row<floors;row++){
      const y=base+rise*row,Y=y+rise,lowY=row?y:bottom
      if(!row&&f.reserved.includes(i)){
        front(paint,u,v,lowY,Y,0,type)
        continue
      }
      if(!row&&entry){
        front(paint,u,v,lowY,Y,0,family)
        continue
      }
      const lo=y+rise*(low?.24:.232),hi=y+rise*(low?.77:.752)
      front(paint,u,v,lowY,lo,0,type)
      front(paint,u,v,hi,Y,0,type)
      front(paint,u,a,lo,hi,0,type)
      front(paint,b,v,lo,hi,0,type)
      window(a,b,lo,hi,i,row)
    }
    if(!entry&&!f.reserved.includes(i)){
      front(0x77736e,u,v,bottom,base+.48,.019,-12)
      strip(0x928a7e,u,v,base+.48,base+.54,.052)
    }
  }
  // Projecting fascia, top flashing and a recessed shadow line.
  strip(low?stone:metal,.011,w-.011,top-.207,top-.045,low?.245:.145)
  strip(0x585d61,.008,w-.008,top-.047,top+.026,low?.312:.192)
  if(low){
    for(let r=1;r<floors;r++)strip(stone,.024,w-.024,base+r*rise-.052,base+r*rise+.024,.056)
    for(const a of [.02,w-.251])strip(stone,a,a+.23,base+.556,top-.211,.082)
    if(w>9){
      const x=.377
      for(let t=0;t<6;t++){
        const point=(a,y)=>[x+.057*Math.cos(a),y,.103+.057*Math.sin(a)]
        const a=t*Math.PI/3,b=(t+1)*Math.PI/3
        quad(metal,[point(a,base+.267),point(b,base+.267),point(b,top-.136),point(a,top-.136)])
      }
      for(let r=0;r<floors;r++)strip(0x61666a,x-.076,x+.076,base+r*rise+.73,base+r*rise+.767,.169)
    }
  }
}

export function reliefGeometry19(faces){
  const buffer={pos:[],rgb:[],details:[],idx:[],uv:[],color:new T.Color()}
  for(const f of faces)buildFace(f,buffer)
  const g=new T.BufferGeometry()
  for(const [name,data,item] of [['position',buffer.pos,3],['color',buffer.rgb,3],['uv',buffer.uv,2],['districtDetail',buffer.details,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,item))
  g.setIndex(buffer.idx);g.computeVertexNormals()
  return g
}

// Stream only nearby sides. Reserve the full original six indices until
// a replacement is ready, then collapse those two backing triangles.
// Balconies, roof, canopy and all other building indices remain untouched.
export function streamRelief19(material){
  let lastX=Infinity,lastZ=Infinity
  function update(active,x,z,force){
    if(!force&&Math.hypot(lastX-x,lastZ-z)<12)return
    lastX=x;lastZ=z
    const candidates=[]
    for(const group of active.values()){
      const {shell19:shell,relief19:relief}=group
      if(!shell)continue
      const {i,j}=group.userData
      if(Math.hypot(x-i*300-150,z-j*300-150)>470)continue
      for(const f of shell.geometry.userData.fronts19){
        const dx=x-f.x,dz=z-f.z
        const d=dz*f.ux-dx*f.uz
        if(d<-.6)continue
        const along=T.MathUtils.clamp(dx*f.ux+dz*f.uz,0,f.w)
        const distance=Math.hypot(dx-along*f.ux,dz-along*f.uz)
        const keep=relief?.faces.includes(f)
        if(distance<(keep?93:76))candidates.push({group,f,cost:distance-(keep?13:0)})
      }
    }
    candidates.sort((a,b)=>a.cost-b.cost)
    const batches=new Map()
    let remaining=1100
    for(const {group,f} of candidates){
      const units=f.cols*f.floors
      if(units>remaining)continue
      remaining-=units
      if(!batches.has(group))batches.set(group,[])
      batches.get(group).push(f)
    }
    for(const group of active.values()){
      const {shell19:shell,relief19:relief}=group
      const faces=batches.get(group)
      if(!faces&&!relief)continue
      if(relief&&faces?.length===relief.faces.length&&faces.every(f=>relief.faces.includes(f)))continue
      const index=shell.geometry.index
      if(relief){
        for(const f of relief.faces)index.array.set(f.indices,f.start)
        group.remove(relief.mesh);relief.mesh.geometry.dispose()
        delete group.relief19
      }
      if(faces){
        const mesh=new T.Mesh(reliefGeometry19(faces),material)
        mesh.name='Residential facades'
        mesh.castShadow=mesh.receiveShadow=true
        for(const f of faces)index.array.fill(f.indices[0],f.start,f.start+6)
        group.add(mesh);group.relief19={mesh,faces}
      }
      index.needsUpdate=true
    }
  }
  return update
}

export const reliefPaint19=`
  if(series== -7. || series== -8. || series== -9. || series== -12.){
    float pixel19=max(fw.x,fw.y);
    vec2 local19=facade+vec2(31.*housing.z,0.);
    vec2 patch19=local19*.57;
    float mottling19=sin(patch19.x+.2*sin(patch19.y*4.))*.018+sin(patch19.y*3.1+patch19.x*.91)*.012;
    vec3 plaster19=diffuseColor.rgb*(1.+mottling19+.083*(grit-.5)*(1.-smoothstep(.01,.05,pixel19)));
    if(series== -8. || series== -12.){
      vec2 brick19=facade/(series== -8.?vec2(.26,.079):vec2(.46,.23));
      brick19.x+=.5*mod(floor(brick19.y),2.);
      vec2 edge19=abs(fract(brick19)-.5);
      float seam19=max(smoothstep(.453,.497,edge19.x),smoothstep(.399,.492,edge19.y));
      vec3 v19=fract(floor(brick19).xyx*vec3(.1031,.103,.0973));
      v19+=dot(v19,v19.yzx+31.32);
      float unit19=fract((v19.x+v19.y)*v19.z);
      float fade19=1.-smoothstep(.014,.074,pixel19);
      plaster19*=1.+fade19*(.26*(unit19-.5)-.33*seam19);
    }
    if(series== -9.){
      vec2 j19=abs(fract(facade/vec2(3.45,3.15))-.5);
      float line19=max(smoothstep(.488,.498,j19.x),smoothstep(.488,.498,j19.y));
      plaster19*=1.-.25*line19*(1.-smoothstep(.03,.11,pixel19));
    }
    diffuseColor.rgb=plaster19;
  }
  if(series== -10.){
    vec2 half19=housing.yw;
    float room19=housing.z;
    vec2 ray19=eyeInBay.xy/max(.12,abs(eyeInBay.z));
    vec2 rim19=half19-abs(facade);
    float pixel19=max(fw.x,fw.y);
    float frame19=smoothstep(.038,.061+pixel19,min(rim19.x,rim19.y));
    float cloud19=smoothstep(-.09,.32,-ray19.y+.048*sin(1.3*building.x+.9*building.y));
    float edge19=smoothstep(.1,.7,abs(ray19.x));
    vec3 sky19=mix(vec3(.044,.078,.087),vec3(.28,.407,.493),cloud19);
    vec2 behind19=facade+vec2(ray19.x,-ray19.y)*.26;
    float fold19=.87+.12*cos(64.*behind19.x)*(1.-smoothstep(.007,.049,pixel19));
    float fabric19=smoothstep(.32,.39,abs(behind19.x)/half19.x-.49*room19);
    float shade19=smoothstep(.42,.47,behind19.y/half19.y-.56+.96*room19*room19);
    vec3 cloth19=mix(vec3(.255,.208,.175),vec3(.445,.435,.381),room19)*fold19;
    vec3 roomTone19=mix(vec3(.032,.042,.054),cloth19,max(shade19,fabric19)*.81);
    float ao19=.57+.43*smoothstep(.014,.166,min(half19.y-facade.y,rim19.x));
    vec3 frameColour19=room19<.16?vec3(.29,.265,.21):vec3(.77,.77,.717);
    vec3 pane19=mix(roomTone19,sky19,.32+.42*edge19);
    diffuseColor.rgb=mix(frameColour19,pane19,frame19)*ao19;
    totalEmissiveRadiance+=frame19*ao19*((1.-dusk)*sky19*.21+
      dusk*step(.59,room19)*vec3(.78,.461,.195)*(.54+.33*fold19));
  }
`
