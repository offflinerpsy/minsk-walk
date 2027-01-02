import {entrances19} from './facadeEntrances19.js'
import {roof19,streamRelief19,reliefPaint19,style19} from './facade19.js'
import {entry15} from './entry15.js'
import {frontage,baySize,cladding,baseFinish,fenestration12} from './fronts12.js'
import {bindStreetLight} from './light12.js'
import {bindGround} from '../../../src/minskMaterials.js'
import {districtZebras,paintGeometry,streetWidths} from './stripe-mesh.js'
import * as T from 'three'
import { city, ground, R } from '../../../src/geo.js'
import { createFootGraph } from './virtual-route.mjs'

const side = 300, tile = x => Math.floor(x/side)
const core = (i,j) => i>=-R/side && i<R/side && j>=-R/side && j<R/side
const key = (i,j) => i+','+j

// Bin source features once, including a gutter for strokes straddling a seam.
// Footpaths are graph edges, with no lines joining separate components.
function indexLayers(map,graphData) {
  const bins = new Map()
  function index(layer, points, pad=0) {
    let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
    for(const [x,z] of points){
      a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z)
    }
    for(let i=tile(a-pad);i<=tile(c+pad);i++)for(let j=tile(b-pad);j<=tile(d+pad);j++){
      if(core(i,j))continue
      const id=key(i,j)
      if(!bins.has(id))bins.set(id,{})
      const bin=bins.get(id)
      ;(bin[layer]??=[]).push(points)
    }
  }
  for(const layer of ['park','lake','river','lane','road','main']){
    for(const path of map.base[layer]??map[layer]??[])index(layer,path,10)
  }
  // The R11 vector meshes own streets, paths and cycleways. Keep road axes
  // above for paintGeometry, but never put a second, filtered edge below them.
  if(map.edges11){
    for(const bin of bins.values())bin.vectorStreets=true
    return bins
  }
  for(const {points} of map.marked?.bikePaths??[])index('bike',points,2)
  for(const {points} of map.marked?.bikeCrossings??[])index('cycle',points,2)
  const bytes=typeof graphData==='string' ? Uint8Array.from(atob(graphData),c=>c.charCodeAt(0)) : graphData
  const graph=createFootGraph(bytes)
  graph.pairs((a,b)=>index('foot',[graph.coord(a),graph.coord(b)],2))
  return bins
}

function stamp(x,z,layers) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=384
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#adb58b'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  const scale=canvas.width/side
  ctx.setTransform(scale,0,0,scale,-x*scale,-z*scale)
  ctx.lineCap=ctx.lineJoin='round'
  function paint(name,color,w=0) {
    const features=layers?.[name]
    if(!features)return
    ctx.beginPath()
    ctx.fillStyle=ctx.strokeStyle=color
    for(const path of features){
      ctx.moveTo(...path[0])
      for(let n=1;n<path.length;n++)ctx.lineTo(...path[n])
      if(!w){ctx.closePath();ctx.fill();ctx.beginPath()}
    }
    if(w){ctx.lineWidth=w;ctx.stroke()}
  }
  paint('park','#819954')
  paint('lake','#548892')
  paint('river','#548892',7)
  if(!layers?.vectorStreets){
    paint('foot','#d6caad',2.1)
    paint('bike','#af8065',2.4)
    for(const [name,w] of streetWidths){
      paint(name,'#c9c0b0',w+1.8)
      paint(name,'#76777a',w)
    }
    ctx.setLineDash([3,5])
    paint('main','#ddd9cd',.38)
    ctx.setLineDash([])
    paint('cycle','#af8065',1.9)
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

export function terrainCell(i,j) {
  // Match the 12.5 m central DEM triangles and the north-at-top texture layout.
  const g=new T.PlaneGeometry(side,side,24,24).rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let k=0;k<p.count;k++){
    const x=p.getX(k)+(i+.5)*side,z=p.getZ(k)+(j+.5)*side
    p.setXYZ(k,x,ground(x,z),z)
  }
  g.computeVertexNormals()
  return g
}

const facade=[0xe5d8be,0xe3e0d5,0xd9c2ac,0xcacac3,0xd9cea6,0xbcc5c6]
const detailedIDs=new Set(city.buildings.map(b=>b[0]))

// One indexed mesh per cell, wall UVs in metres, negative V reserved for roofs.
export function shellGeometry(rows) {
  const pos=[],uv=[],rgb=[],idx=[],detail=[],color=new T.Color()
  // districtDetail = family, metres above local grade, two optional door bay indices.
  // Negative families are projection surfaces without windows.
  function add(x,y,z,u,v,family=0,level=0,doorA=-2,doorB=-2) {
    pos.push(x,y,z);uv.push(u,v);rgb.push(color.r,color.g,color.b)
    detail.push(family,level,doorA,doorB)
  }
  const accents=cladding,fronts19=[]
  for(const [id,h,source,kind,outline] of rows??[]) {
    if(detailedIDs.has(id))continue
    const ring=[]
    let low=Infinity,high=-Infinity
    for(let n=0;n<outline.length;n+=2){
      const x=outline[n]*.1,z=outline[n+1]*.1,y=ground(x,z)
      low=Math.min(low,y);high=Math.max(high,y)
      ring.push(new T.Vector2(x,z))
    }
    if(ring.length<3)continue
    const top=high+h, bottom=low-.45
    if(!T.ShapeUtils.isClockWise(ring)) ring.reverse()
    const start=pos.length/3
    color.set(kind===2 ? 0x818688 : id%5 ? 0x8a817b : 0x995e4d)
    for(const p of ring)add(p.x,top,p.y,0,-1,-1)
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(ring,[]))idx.push(start+a,start+c,start+b)

    // Explicit classes use OSM building tags. No change to
    // building footprints, navigation, storey counts or catalogue entrances.
    const family=frontage(id,kind,h)
    const floors=kind===2 ? 0 : Math.max(1,Math.round(h/3.15))
    const widths=ring.map((a,i)=>a.distanceTo(ring[(i+1)%ring.length]))
    const longest=Math.max(...widths)
    const residential=family>0&&family<=5
    const surveyed=residential?entrances19[id]:undefined
    if(residential)roof19({id,h,source,ring,widths,top,add,idx,color,vertex:()=>pos.length/3})
    const fronts=family?widths.map((w,i)=>i).filter(i=>widths[i]>=16&&widths[i]>=longest*.76)
      .sort((a,b)=>widths[b]-widths[a]).slice(0,2):[]
    for(let n=0;n<ring.length;n++){
      const a=ring[n],b=ring[(n+1)%ring.length],k=pos.length/3
      const w=widths[n], cols=w<2.5?0:Math.max(1,Math.round(w/baySize[family]))
      const v=floors*(top-bottom)/h
      const doors=[]
      if(!surveyed&&fronts.includes(n)){
        if(w>52&&fronts.length===1)doors.push(Math.floor(cols*.26),Math.floor(cols*.74))
        else doors.push(Math.floor(cols*.5))
      }
      color.set(kind===2 ? 0xb9bab4 : family>5 ? baseFinish[family-6] : residential ? style19(id,floors).tint : facade[id%facade.length])
      const left=ground(a.x,a.y),right=ground(b.x,b.y)
      add(a.x,top,a.y,0,0,family,top-left,...doors)
      add(b.x,top,b.y,cols,0,family,top-right,...doors)
      add(b.x,bottom,b.y,cols,v,family,bottom-right,...doors)
      add(a.x,bottom,a.y,0,v,family,bottom-left,...doors)
      const wallStart=idx.length
      idx.push(k,k+2,k+1,k,k+3,k+2)
      // Use actual shared OSM entrance nodes on low-rise apartment blocks.
      // Hide the old window in the affected bay, including at distant LOD.
      const reserved=[]
      const ux=w?(b.x-a.x)/w:0,uz=w?(b.y-a.y)/w:0,bay=cols?w/cols:0
      if(surveyed?.length&&cols&&w>=2.5){
        const put=(l,r,y,Y,d,tint)=>{
          const i=pos.length/3
          color.set(tint)
          for(const [u,v] of [[l,y],[r,y],[r,Y],[l,Y]])add(a.x+ux*u-uz*d,v,a.y+uz*u+ux*d,0,0,-3)
          idx.push(i,i+1,i+2,i,i+2,i+3)
        }
        for(const [,X,Z] of surveyed){
          const dx=X/100-a.x,dz=Z/100-a.y,at=dx*ux+dz*uz
          if(Math.abs(dx*uz-dz*ux)>.22||at<.94||at>w-.94)continue
          const grade=ground(X/100,Z/100)
          for(let col=0;col<cols;col++){
            if(Math.abs((col+.5)*bay-at)>1.05+bay*.29||reserved.includes(col))continue
            reserved.push(col)
            put(col*bay,(col+1)*bay,bottom,top-h+h/floors,.023,cladding[family-1])
          }
          put(at-.805,at+.805,grade,grade+2.41,.047,0xd4d3c6)
          put(at-.731,at+.731,grade,grade+2.329,.059,0x233139)
          put(at-.672,at+.672,grade+.07,grade+2.257,.073,cladding[family-1])
          put(at-.603,at+.603,grade+1.762,grade+2.192,.081,0x323e44)
          put(at+.278,at+.319,grade+.071,grade+2.251,.092,0x30353a)
          put(at+.16,at+.192,grade+.927,grade+1.212,.11,0xe4ddc9)
          projection(at,grade+2.521,Math.min(1.21,at,w-at),.814,.129,true)
        }
      }
      if(residential&&w>=4.4&&cols&&h/floors>=2.6&&cols*floors<=720){
        fronts19.push({id,x:a.x,z:a.y,ux:(b.x-a.x)/w,uz:(b.y-a.y)/w,w,top,bottom,left,right,h,floors,cols,
          doors,family,reserved,start:wallStart,indices:idx.slice(wallStart,wallStart+6)})
      }
      if(!family||w<14)continue
      // Side-on and overhead silhouettes need real depth. Each projection shares
      // the tile mesh, including its front trim and the two balcony end screens.
      function projection(at,y,r,depth,height,canopy){
        const m=pos.length/3,accent=accents[family-1]
        function corner(side,d,y1,u,v1,type){
          const t=at+side*r
          add(a.x+ux*t-uz*d,y1,a.y+uz*t+ux*d,u,v1,type)
        }
        color.set(canopy?0x666969:0xb2aba0)
        corner(-1,0,y,0,0,-1);corner(-1,depth,y,0,1,-1)
        corner(1,depth,y,1,1,-1);corner(1,0,y,1,0,-1)
        idx.push(m,m+1,m+2,m,m+2,m+3)
        color.set(accent)
        for(let t=0;t<4;t++){
          const d=t===0||t===3?0:depth,side=t<2?-1:1
          const type=canopy?-1:-2
          corner(side,d,y+height,t,1,type);corner(side,d,y,t,0,type)
          const j=m+4+t*2
          if(t)idx.push(j-2,j-1,j+1,j-2,j+1,j)
        }
      }
      for(const door of doors){
        const at=bay*(door+.5),grade=left+(right-left)*at/w
        if(family>5){
          const x=a.x+at*ux,z=a.y+at*uz
          const roof=family===10?Math.max(left,right)+2.72:ground(x,z)+2.64
          entry15({id,family,x,z,ux,uz,bay,roof,add,color,idx,vertex:()=>pos.length/3})
          if(family!==10)projection(at,roof,family===8?3.8:1.45,family===8?2.38:1.06,.17,true)
        }else projection(at,grade+2.64,1.45,1.06,.17,true)
      }
      if(family>5){
        // Reuse one indexed shell. Projecting blades and lintels cast real shadows.
        if(family===6){
          for(let q=1;q<cols;q++){
            const grade=left+(right-left)*q/cols
            projection(bay*q,grade+.34,.072,.27,top-grade-.36,true)
          }
        }else if(family===10){
          projection(w*.5,Math.max(left,right)+2.72,w*.49,.94,.25,true)
        }else if(family===8||family===9){
          for(let f=1;f<floors;f++)projection(w*.5,top-f*h/floors+.05,w*.498,.18,.12,true)
        }else if(family===7)projection(w*.5,top-.31,w*.499,.39,.21,true)
        continue
      }
      if(floors<3||w<longest*.38)continue
      const step=family===3?5:6
      for(let col=1+(id%3);col<cols-1;col+=step){
        if(doors.includes(col))continue
        const at=bay*(col+.5)
        for(let f=1;f<floors;f++)
          projection(at,high+f*h/floors,Math.min(1.47,bay*.41),.87,1.02,false)
      }
    }
  }
  if(!pos.length)return null
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('districtDetail',new T.Float32BufferAttribute(detail,4))
  g.userData.fronts19=fronts19
  g.setIndex(idx);g.computeVertexNormals()
  return g
}

function groundFinish(map,scene) {
  map.anisotropy=4
  const material=new T.MeshLambertMaterial({map})
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 metres;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n metres=position.xz;')
    s.fragmentShader=`
      varying vec2 metres;
      float outerGrain(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float outerNoise(vec2 p) {
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(outerGrain(i),outerGrain(i+vec2(1,0)),u.x),
          mix(outerGrain(i+vec2(0,1)),outerGrain(i+vec2(1)),u.x),u.y);
      }
    `+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 base=diffuseColor.rgb;
      float ratio=base.r/max(.001,base.g);
      float grass=1.-smoothstep(.943,.974,ratio);
      float dry=smoothstep(.08,.18,base.g-base.b);
      float paved=smoothstep(1.023,1.055,ratio)*(1.-smoothstep(1.24,1.5,ratio));
      float road=(1.-smoothstep(.19,.31,base.g))*(1.-smoothstep(.02,.065,abs(base.g-base.b)));
      vec2 p=metres;
      float pixel=max(length(dFdx(p)),length(dFdy(p)));
      float fine=1.-smoothstep(.022,.17,pixel);
      float grit=(outerGrain(floor(p*53.))-.5)*fine;
      float patchNoise=outerNoise(p*.42)-.5;
      float fleck=outerNoise(p*vec2(4.5,6.7))-.5;
      // The lawn uses the shared, metre-scaled grass scans. Blend two
      // orientations to avoid a visible grid at walking and flight heights.
      float broad=outerNoise(p*.078)-.5;
      vec2 lawn=p+vec2(.17,-.11)*patchNoise;
      vec3 leaf=mix(mwGrass(lawn),mwGrass(mat2(.78,.63,-.63,.78)*lawn*.79),
                    .34+.24*broad);
      vec3 turf=mix(vec3(.125,.209,.076),vec3(.215,.287,.117),dry);
      turf*=mix(vec3(1.),leaf,.81);
      turf*=1.+broad*.16+patchNoise*.15+fleck*.09+grit*.07;
      turf*=vec3(1.+.11*patchNoise,1.,1.-.10*patchNoise);
      vec2 slab=p/vec2(.62,.38);
      slab.x+=.5*mod(floor(slab.y),2.);
      vec2 q=abs(fract(slab)-.5);
      vec2 joint=smoothstep(vec2(.468),vec2(.499),q);
      float grout=max(joint.x,joint.y)*(1.-smoothstep(.022,.22,pixel));
      vec3 stone=vec3(.58,.524,.44)*(1.+.15*grit+.07*patchNoise-.27*grout+
        (outerGrain(floor(slab))-.5)*.14*(1.-smoothstep(.16,.55,pixel)));
      vec3 asphalt=vec3(.167,.17,.178)*(1.+grit*.36+patchNoise*.18+fleck*.13);
      vec3 result=mix(base,asphalt,road);
      float lawnMask=grass*smoothstep(.045,.095,base.g-base.b);
      result=mix(result,turf,lawnMask);
      result=mix(result,stone,paved);
      float farMix=smoothstep(.34,2.8,pixel);
      diffuseColor.rgb=mix(result,base,mix(.19+.59*farMix,.05+.28*farMix,lawnMask));
    `)
    bindGround(s)
    bindStreetLight(s,scene,true)
  }
  return material
}

// Single shared tree mesh. Only mapped natural=tree nodes get an instance.
// Crown and trunk proportions are estimates. Positions are in decimetres.
function treeTemplate() {
  const positions=[],colors=[]
  const color=new T.Color()
  function part(geo,tint) {
    const g=geo.index ? geo.toNonIndexed() : geo
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      positions.push(p.getX(i),p.getY(i),p.getZ(i))
      color.set(tint).multiplyScalar(.58+.49*p.getY(i))
      colors.push(color.r,color.g,color.b)
    }
  }
  part(new T.CylinderGeometry(.011,.022,.65,6).translate(0,.29,0),0x6f5140)
  part(new T.IcosahedronGeometry(1,1).scale(.237,.345,.223).translate(0,.64,0),0x668943)
  part(new T.IcosahedronGeometry(1,0).scale(.175,.21,.195).translate(.121,.51,.063),0x759747)
  part(new T.IcosahedronGeometry(1,0).scale(.162,.206,.17).translate(-.103,.57,-.11),0x547633)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return {geometry,material:new T.MeshLambertMaterial({vertexColors:true})}
}

function plant(template,rows) {
  const trees=new T.InstancedMesh(template.geometry,template.material,rows.length)
  const dummy=new T.Object3D()
  rows.forEach(([id,a,b],n)=>{
    const x=a/10,z=b/10
    dummy.position.set(x,ground(x,z),z)
    dummy.rotation.y=(id%97)*.065
    dummy.scale.setScalar(6.3+(id%61)*.09)
    dummy.updateMatrix()
    trees.setMatrixAt(n,dummy.matrix)
  })
  trees.name='OSM natural=tree'
  trees.castShadow=trees.receiveShadow=true
  return trees
}

export function walls() {
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const dusk={value:0}
  material.userData.dusk=dusk
  material.onBeforeCompile=s=>{
    s.uniforms.dusk=dusk
    const io='varying vec2 facade; varying vec3 eyeInBay; varying vec2 building; varying vec4 housing;\n'
    s.vertexShader='attribute vec4 districtDetail;\n'+io+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      facade=uv; housing=districtDetail;
      vec3 eye=cameraPosition-position;
      vec3 along=vec3(normal.z,0.,-normal.x);
      eyeInBay=vec3(-dot(eye,along),eye.y,dot(eye,normal));
      building=position.xz;
    `)
    s.fragmentShader='uniform float dusk;\n'+io+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 fw=max(vec2(.0012),fwidth(facade));
      vec2 p=fract(facade)-.5, halfSize=vec2(.218,.252);
      float series=floor(housing.x+.5);
      float floorHeight=housing.y;
      float bayNumber=floor(facade.x);
      bool housingWall=series>.5;
      bool entry=housingWall && (abs(bayNumber-housing.z)<.1 || abs(bayNumber-housing.w)<.1);
      if(housingWall){
        if(series==1.)halfSize=vec2(.268,.253);
        if(series==2.)halfSize=vec2(.201,.282);
        if(series==3.)halfSize=vec2(.282,.231);
        if(series==4.)halfSize=vec2(.245,.26);
        if(series==5.)halfSize=vec2(.211,.237);
        if(series==6.)halfSize=vec2(.479,.369);
        if(series==7.)halfSize=vec2(.242,.25);
        if(series==8.)halfSize=vec2(.28,.326);
        if(series==9.)halfSize=vec2(.372,.308);
        if(series==10.)halfSize=vec2(.466,.394);
        if(series<=5. && mod(bayNumber+series,4.)<.5)halfSize.x*=.84;
        if(entry && floorHeight>3. && series!=6. && series!=10.)halfSize=vec2(.143,.31);
      }
      vec2 q=abs(p);
      vec2 hole=1.-smoothstep(halfSize-fw,halfSize+fw,q);
      float pane=hole.x*hole.y*(1.-smoothstep(.15,.57,max(fw.x,fw.y)));
      float grit=fract(sin(dot(floor(vec2(facade.y*125.,building.x*33.+building.y*33.)),vec2(6.2,42.357)))*2745.);
      vec3 finish=diffuseColor.rgb*(1.+.086*(grit-.5)*(1.-smoothstep(.002,.007,fw.x)));
      if(housingWall){
        // Plinth, ledge, painted stairwell panels, pilasters and thin slab joints.
        vec3 tone=series==1.?vec3(.43,.66,.69):series==2.?vec3(.89,.54,.38):
          series==3.?vec3(.42,.57,.75):series==4.?vec3(.92,.72,.48):vec3(.59,.73,.5);
        float stripe=entry?1.:1.-step(.5,mod(bayNumber+series,6.));
        float seamX=1.-smoothstep(.002,.008+fw.x,.5-q.x);
        float seamY=1.-smoothstep(.003,.009+fw.y,.5-q.y);
        float visibleJoint=1.-smoothstep(.012,.07,max(fw.x,fw.y));
        finish*=mix(vec3(1.),tone,stripe*.8);
        finish*=1.-visibleJoint*(.17*seamX+.21*seamY);
        finish*=1.-.16*smoothstep(.38,.5,q.y)*step(facade.y,.5);
        float plinth=1.-smoothstep(.56,.64,floorHeight);
        finish=mix(finish,vec3(.094,.104,.109)+finish*.23,plinth);
        finish*=1.-.23*(1.-smoothstep(.018,.05,abs(floorHeight-.61)));
        if((entry&&floorHeight<2.96)||floorHeight<.7)pane=0.;
      }
      if(series<-.5)pane=0.;
      if((series==6. || series==10.) && !entry && floorHeight>.32 && floorHeight<.7)pane=hole.x*hole.y;
      vec2 reveal=1.-smoothstep(halfSize+.014-fw,halfSize+.014+fw,q);
      vec3 wallPaint=mix(finish,finish*.72,reveal.x*reveal.y);
      // Go through a 23 cm masonry return before hitting the sash. The ray
      // then crosses a second plane behind the glass for curtains and blinds.
      float pitch14=series==6.?2.46:series==7.?3.10:series==8.?3.48:series==9.?4.09:series==10.?3.94:3.45;
      vec2 slope=eyeInBay.xy/max(.1,abs(eyeInBay.z))/vec2(pitch14,3.15);
      vec2 rear=p+.23*slope;
      vec2 clear=1.-smoothstep(halfSize-fw,halfSize+fw,abs(rear));
      float glassArea=clear.x*clear.y;
      vec2 frameEdge=1.-smoothstep(halfSize-.017-fw,halfSize-.017+fw,abs(rear));
      float frame=frameEdge.x*frameEdge.y*
        smoothstep(.004,.012+fw.x,abs(rear.x-.043))*
        smoothstep(.003,.012+fw.y,abs(rear.y+.105));
      if(series==1. || series==3. || series==9.){
        frame=frameEdge.x*frameEdge.y*
          smoothstep(.005,.013+fw.x,abs(abs(rear.x)-halfSize.x*.36))*
          smoothstep(.004,.012+fw.y,abs(rear.y+.127));
      }else if(series==2. || series==5.){
        frame=frameEdge.x*frameEdge.y*smoothstep(.004,.014+fw.x,abs(rear.x));
      }
      float unit=fract(sin(dot(floor(facade),vec2(7.12,21.93)))*457.72);
      vec2 curtain=rear+.58*slope;
      float closed=smoothstep(.042,.085,abs(curtain.x)+.27*unit-.22);
      float shades=1.-smoothstep(-.01,.025,curtain.y+.32-.28*unit);
      float fold=.86+.12*sin(159.*curtain.x)*(1.-smoothstep(.003,.017,fw.x));
      float skyLight=smoothstep(-.13,.22,slope.y);
      vec3 glass=mix(vec3(.035,.048,.061),vec3(.138,.225,.33),skyLight)*(.66+.56*unit);
      glass=mix(glass,vec3(.22,.202,.178)*fold,max(closed,shades)*.67);
      float recessAO=smoothstep(-.256,-.181,rear.y);
      vec3 casing=mix(vec3(.48,.454,.407),glass,frame)*(.56+.44*recessAO);
      vec3 jamb=finish*mix(.35,.84,step(.22,rear.y));
      diffuseColor.rgb=mix(wallPaint,mix(jamb,casing,glassArea),pane);
      if(series<-.5){
        diffuseColor.rgb=finish;
        if(series== -2.){
          // Low parapet, panel ribs and rail cap, including short returns.
          float rib=1.-smoothstep(.02,.07+fw.x*8.,abs(fract(facade.x*8.)-.5));
          float trim=smoothstep(.92,.96,facade.y)+1.-smoothstep(.11,.15,facade.y);
          diffuseColor.rgb=mix(finish*(.93-.17*rib),vec3(.34,.36,.35),trim);
        }
      }
      ${fenestration12}
      ${reliefPaint19}
      if(entry && series<=5. && floorHeight<2.96){
        float dx=q.x,y=floorHeight;
        float outer=(1.-smoothstep(.317,.327+fw.x,dx))*(1.-smoothstep(2.57,2.61,y));
        float door=(1.-smoothstep(.236,.247+fw.x,dx))*(1.-smoothstep(2.29,2.34,y));
        float lite=(1.-smoothstep(.182,.196+fw.x,dx))*smoothstep(.82,.88,y)*(1.-smoothstep(2.12,2.17,y));
        vec3 steel=mix(vec3(.046,.069,.082),vec3(.096,.18,.224),lite);
        steel*=.48+.52*smoothstep(.004,.014+fw.x,abs(p.x-.063));
        float pull=(1.-smoothstep(.007,.014+fw.x,abs(p.x-.027)))*(1.-smoothstep(.16,.18,abs(y-1.05)));
        vec3 portal=mix(finish*.52,mix(steel,vec3(.58,.55,.46),pull),door);
        diffuseColor.rgb=mix(diffuseColor.rgb,portal,outer);
        totalEmissiveRadiance+=dusk*lite*vec3(.16,.094,.035);
      }
      if(series<=5.)totalEmissiveRadiance+=dusk*step(.71,unit)*pane*glassArea*frame*
        vec3(.53,.296,.098)*(.5+.47*fold)*(1.-shades*.55);
    `)
  }
  return material
}

export function coverageLayer(scene,shell,{map,graphData}) {
  let bins=null,previous=null
  const active=new Map(),wall=walls(),tree=treeTemplate()
  const relief19=streamRelief19(wall)
  const stripes=districtZebras(map.marked?.zebra??[])
  const paint=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  function release(group) {
    scene.remove(group)
    for(const mesh of group.children){
      if(mesh.isInstancedMesh){mesh.dispose();continue}
      mesh.geometry.dispose()
      if(mesh.material!==wall&&mesh.material!==paint){
        mesh.material.map.dispose()
        mesh.material.map.image.width=mesh.material.map.image.height=1
        mesh.material.dispose()
      }
    }
  }
  function update(x,z) {
    const a=tile(x),b=tile(z),current=key(a,b)
    if(current===previous){relief19(active,x,z,false);return active.size}
    for(const [id,g] of active)if(Math.max(Math.abs(g.userData.i-a),Math.abs(g.userData.j-b))>3){
      release(g);active.delete(id)
    }
    for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){
      if(core(i,j))continue
      const id=key(i,j)
      if(active.has(id))continue
      bins??=indexLayers(map,graphData)
      const group=new T.Group()
      group.name='Minsk '+id
      group.userData={i,j}
      const material=groundFinish(stamp(i*side,j*side,bins.get(id)),scene)
      const terrain=new T.Mesh(terrainCell(i,j),material)
      terrain.receiveShadow=true
      group.add(terrain)
      const g=shellGeometry(shell.tiles[id])
      if(g){
        const buildings=new T.Mesh(g,wall)
        buildings.castShadow=buildings.receiveShadow=true
        group.add(buildings);group.shell19=buildings
      }
      const bands=stripes.get(id)
      if(bands){
        const geo=paintGeometry(bands,bins.get(id)??{})
        if(geo){
          const signs=new T.Mesh(geo,paint)
          signs.receiveShadow=true
          signs.name='OSM zebra'
          group.add(signs)
        }
      }
      const trees=shell.trees?.tiles?.[id]
      if(trees?.length)group.add(plant(tree,trees))
      scene.add(group)
      active.set(id,group)
    }
    relief19(active,x,z,true)
    previous=current
    return active.size
  }
  update.light=phase=>{wall.userData.dusk.value=phase===2 ? 1 : phase===1 ? .38 : 0}
  update.dispose=()=>{
    for(const group of active.values())release(group)
    active.clear();paint.dispose();wall.dispose();tree.geometry.dispose();tree.material.dispose();bins=null;previous=null
  }
  return update
}
