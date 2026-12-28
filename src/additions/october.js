// Original survey-free geometry: slab, four-sided stone and metal details,
// not photos pasted into the scene. No inscriptions copied or invented.
import * as T from 'three'
import { siteXY,siteUV,palaceFrame,zero,stairs,outsideV,stairTop } from '../octoberSite.js'
const materials=new Map()
function mesh(parent, name, geometry, colour){
  if(!materials.has(colour))materials.set(colour,new T.MeshLambertMaterial({color:colour}))
  const m=new T.Mesh(geometry,materials.get(colour)); m.name=name;parent.add(m);return m
}
function solid(parent,name,x,h,z,w,dy,d,colour){
  const m=mesh(parent,name,new T.BoxGeometry(w,dy,d),colour);m.position.set(x,h,z);return m
}
function relief(parent,name,x,h,z,r,depth,colour){
  const m=mesh(parent,name,new T.CylinderGeometry(r,r,depth,20),colour);m.position.set(x,h,z)
  m.rotation.x=Math.PI/2;return m
}
function tread(g,i,terrain,y0){
  const run=stairs.run/stairs.count,near=outsideV-run*i,far=near+run, points=[],indices=[],
    y=(u,step)=>stairTop(u,step,terrain)-y0
  // Each vertex comes from the same terrain and rise function as walkStep.
  // Piecewise transverse samples capture dem slope; vertical faces reach the
  // previous tread (and the terrain underneath the entire lowest riser).
  const n=90
  for(let j=0;j<=n;j++){
    const u=-stairs.half+2*stairs.half*j/n,top=y(u,i),bottom=i===1?terrain(...siteXY(u,far))-y0-.18:y(u,i-1)
    points.push(u,top,near,u,top,far,u,bottom,far)
    if(j){const k=j*3;indices.push(k-3,k-2,k,k-2,k+1,k, k-2,k-1,k+1,k-1,k+2,k+1)}
  }
  for(const u of [-stairs.half,stairs.half]){
    const k=points.length/3,top=y(u,i),low=Math.min(terrain(...siteXY(u,near)),terrain(...siteXY(u,far)))-y0-.18
    points.push(u,top,near,u,top,far,u,low,near,u,low,far)
    const sides=[k,k+1,k+2,k+2,k+1,k+3];if(u<0)sides.reverse();indices.push(...sides)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals()
  return mesh(g,'october-tread-'+i,geo,i%2?0xbaafa4:0xb5aaa1)
}
export function addForecourt(g,terrain){
  const y0=terrain(palaceFrame.x,palaceFrame.z)
  for(let i=1;i<=stairs.count;i++)tread(g,i,terrain,y0)
  const marker=new T.Group(), [u,v]=siteUV(zero.x,zero.z)
  marker.name='october-zero';marker.position.set(u,terrain(zero.x,zero.z)-y0,v);g.add(marker)
  // Bronze directional pavement at the foot of the pyramid sits flush with
  // local terrain. Stone thickness extends down to meet the sloping ground.
  const soil=(a,b)=>terrain(...siteXY(u+a,v+b))-y0-marker.position.y
  // This small patch of the forecourt has a single local paving slope.
  // Make the slab tops, the mortar in the 20-mm seams and the lowest ring
  // from one plane; a tilted Box rotates its edges and leaves open joints.
  const du=(soil(.25,0)-soil(-.25,0))/.50,dv=(soil(0,.25)-soil(0,-.25))/.50
  const plane=(x,z)=>.028+du*x+dv*z // mortar top in marker space
  function pave(name,x,z,size,top,colour){
    const geo=new T.BoxGeometry(size,.21,size),pos=geo.getAttribute('position')
    for(let i=0;i<pos.count;i++)
      pos.setY(i,pos.getY(i)-.105+plane(pos.getX(i)+x,pos.getZ(i)+z)+top)
    geo.computeVertexNormals()
    mesh(marker,name,geo,colour).position.set(x,0,z)
  }
  pave('october-joint-bed',0,0,3.58,0,0x595852)
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)
    pave('october-apron',a*.72,b*.72,.70,.002,(a+b)%2===0?0x6e6c69:0x74716b)
  for(const [level,radius,height,colour] of [[.057,1.37,.10,0x63584b],[.125,1.17,.075,0x82725b],[.18,.98,.07,0x554737]]){
    const geo=new T.CylinderGeometry(radius,radius,height,8,1,false,Math.PI/8)
    if(radius===1.37){
      const pos=geo.getAttribute('position')
      for(let i=0;i<pos.count;i++)if(pos.getY(i)<0)
        pos.setY(i,plane(pos.getX(i),pos.getZ(i))-level-.00005)
      geo.computeVertexNormals()
    }
    mesh(marker,'october-octagonal-foot',geo,colour).position.y=level
  }
  for(const a of [-1.37,1.37])for(const b of [-1.37,1.37]){
    const y=soil(a,b)
    solid(marker,'october-bollard-base',a,y+.10,b,.28,.24,.28,0x8c8176).rotation.y=Math.PI/4
    const head=mesh(marker,'october-bollard-cap',new T.CylinderGeometry(.028,.20,.17,4,1,false,0),0xa19585)
    head.position.set(a,y+.29,b)
  }
  const apex=mesh(marker,'october-granite',new T.ConeGeometry(1.14,zero.height,4,1,false,Math.PI/4),0xb59b8e)
  apex.position.y=.22+zero.height/2
  const high=new T.Vector3(0,.22+zero.height,0)
  for(const a of [-1,1])for(const b of [-1,1]){
    const foot=new T.Vector3(.80*a,.22,.80*b),delta=high.clone().sub(foot)
    const band=mesh(marker,'october-rib',new T.CylinderGeometry(.025,.044,delta.length(),5),0x5b4c3c)
    band.position.copy(foot).lerp(high,.5);band.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())
  }
  for(let i=0;i<4;i++){
    const side=new T.Group();side.rotation.y=i*Math.PI/2;marker.add(side)
    const plate=new T.Group();plate.position.set(0,.42,.50);plate.rotation.x=-1.015;side.add(plate)
    const edge=relief(plate,'october-medallion-edge',0,0,.011,.175,.036,0x6e7062);edge.scale.x=1.11
    const core=relief(plate,'october-medallion',0,0,.037,.146,.026,0x514f43);core.scale.x=1.11
  }
  return marker
}
