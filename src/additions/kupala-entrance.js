import * as T from 'three'
import map from '../../data/kupala-crossing-osm.json' with { type: 'json' }

// Estimate, not a survey. These are short, visible entrance details only.
// The supplied 2026 panorama observation identifies two stone-edged beds,
// red paving bands and a white balustrade with a square plinth.
// Positions use the mapped grass tongues, paths and existing OSM lamp anchor.
export const comparisonCamera=[645.7653,274.5771], comparisonHeading=316.558184*Math.PI/180
function frame(p,u){
 const l=Math.hypot(...u), x=u[0]/l,z=u[1]/l
 return {at:(d,n)=>[p[0]+d*x+n*(-z),p[1]+d*z+n*x],
  local:(a,b)=>[(a-p[0])*x+(b-p[1])*z,-(a-p[0])*z+(b-p[1])*x]}
}
export const entranceFrame=frame(comparisonCamera,[Math.sin(comparisonHeading),-Math.cos(comparisonHeading)])
// The band mask is shared by tests and by the terrain shader. There is no
// second geometry or raised overlay on the walking surface.
export const entranceBands=[[15.82,16.08,-4.45,-2.65],[17.27,17.53,-4.45,-2.65]]
export function entranceBandAt(x,z){
 const [d,n]=entranceFrame.local(x,z)
 return entranceBands.some(([a,b,c,e])=>d>=a-1e-8&&d<=b+1e-8&&n>=c-1e-8&&n<=e+1e-8)
}
const [originX,originZ]=comparisonCamera,headingSin=Math.sin(comparisonHeading),headingCos=Math.cos(comparisonHeading)
export const entranceBandShader=`
    // Terracotta inlay: colour the existing paved terrain, preserving its
    // mortar and grain. Derivative-based edges stay flat at grazing angles.
    vec2 bandDelta=vec2(m.x,-m.y)-vec2(${originX},${originZ});
    vec2 bandUV=vec2(dot(bandDelta,vec2(${headingSin},${-headingCos})),dot(bandDelta,vec2(${headingCos},${headingSin})));
    vec2 bandPixel=max(fwidth(bandUV),vec2(.001));
    if(kupala && col.r>.29 && col.r>col.b*1.14){
      float alongBand=0.;
      ${entranceBands.map(([a,b,c,e])=>`alongBand=max(alongBand,(smoothstep(${a}-bandPixel.x,${a}+bandPixel.x,bandUV.x)*(1.-smoothstep(${b}-bandPixel.x,${b}+bandPixel.x,bandUV.x)))*(smoothstep(${c}-bandPixel.y,${c}+bandPixel.y,bandUV.y)*(1.-smoothstep(${e}-bandPixel.y,${e}+bandPixel.y,bandUV.y))));`).join('\n      ')}
      diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.48,.39),alongBand*(1.-smoothstep(.12,.48,max(bandPixel.x,bandPixel.y))));
    }
 `
export const entranceBeds=[[17,22.5,-7.6,-6.35],[16.8,21.9,-.15,1.2]]
export const lampAnchor=map.nodes[1179370613].xz
// Existing edge of the park's mapped lawn, parallel to the avenue. This is a
// deliberately short model segment; the full extent and post spacing are unknown.
export const entranceRail=frame(lampAnchor,[858.5-637.9,64.8-255.6]), railLength=9.9
const person=.29,railHalf=.25,lampHalf=.43,postHalf=.28505 // 0.285 m pier half-width plus Float32 tolerance
const postStations=[3.3,6.6,9.9]
const contains=(d,n,a,b,c,e,m=0)=>d>=a-m&&d<=b+m&&n>=c-m&&n<=e+m
export function parkEntranceBlocked(x,z){
 if(x<620||x>650||z<245||z>275)return false
 const [d,n]=entranceFrame.local(x,z)
 if(entranceBeds.some(B=>contains(d,n,...B,person)))return true
 const [s,v]=entranceRail.local(x,z)
 // Every pier has a projecting cap and footing. The last pier extends
 // beyond the last span, so reserve the same body clearance around it.
 return contains(s,v,0,railLength,-railHalf,railHalf,person)||
        postStations.some(p=>contains(s,v,p-postHalf,p+postHalf,-postHalf,postHalf,person))||
        contains(s,v,-lampHalf,lampHalf,-lampHalf,lampHalf,person)
}

export function installParkEntrance(root,base){
 const g=new T.Group();g.name='kupala-entrance-estimate';root.add(g)
 const stone=new T.MeshStandardMaterial({color:0xaaa49a,roughness:.94,side:T.DoubleSide})
 const rail=new T.MeshStandardMaterial({color:0xdfddd1,roughness:.86,side:T.DoubleSide})
 const soil=new T.MeshStandardMaterial({color:0x51463a,roughness:1,side:T.DoubleSide})
 const mesh=(name,geometry,material)=>{const m=new T.Mesh(geometry,material);m.name=name;m.castShadow=m.receiveShadow=true;g.add(m);return m}
 // Terrain following rectangular strips (not floating boxes), triangulated
 // every half metre. Low stone and flush paint follow the exact local datum.
 function strip(name,F,a,b,c,d,low,high,material){
  const ps=[],ix=[],N=Math.max(1,Math.ceil((b-a)/.45))
  for(let i=0;i<=N;i++){
   const s=a+(b-a)*i/N
   for(const h of [high,low])for(const n of [c,d]){const [x,z]=F(s,n);ps.push(x,base(x,z)+h,z)}
  }
  for(let i=0;i<N;i++){const j=i*4,k=j+4
   ix.push(j,j+1,k,j+1,k+1,k,j,k,j+2,k,k+2,j+2,j+1,j+3,k+1,k+1,j+3,k+3)
  }
  ix.push(0,2,1,1,2,3,4*N,4*N+1,4*N+2,4*N+1,4*N+3,4*N+2)
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));geo.setIndex(ix);geo.computeVertexNormals();return mesh(name,geo,material)
 }
 const bed=entranceFrame.at
 for(const [i,B] of entranceBeds.entries()){
  const [a,b,c,d]=B,w=.12
  strip('entrance-bed-'+i+'-soil',bed,a+w,b-w,c+w,d-w,-.012,.052,soil)
  for(const [j,R] of [[a,b,c,c+w],[a,b,d-w,d],[a,a+w,c+w,d-w],[b-w,b,c+w,d-w]].entries())
   strip('entrance-bed-'+i+'-edge-'+j,bed,...R,-.025,.12,stone)
  // Low generic ground cover. Plant species, colour and season are not inferred.
  const geo=new T.IcosahedronGeometry(1,0),mat=new T.MeshStandardMaterial({color:0xffffff,roughness:1})
  const count=Math.max(1,Math.floor((b-a-.5)/.22))*4,plants=new T.InstancedMesh(geo,mat,count)
  plants.name='entrance-bed-'+i+'-cover';plants.receiveShadow=true;g.add(plants)
  const matrix=new T.Matrix4(),color=new T.Color(),rows=count/4
  for(let k=0;k<count;k++){const row=Math.floor(k/4),col=k%4,d0=a+.25+(b-a-.5)*(row+.5)/rows,n0=c+.22+(d-c-.44)*(col+.5)/4
   const [x,z]=bed(d0,n0),r=.085+.025*Math.sin(k*19.37+i*2.3);matrix.makeScale(r,.055,r*.82);matrix.setPosition(x,base(x,z)+.074,z);plants.setMatrixAt(k,matrix)
   color.setHex(k%5===0?0x627244:k%2===0?0x596f3e:0x75854b);plants.setColorAt(k,color)
  }
 }
 // The two terracotta bands are inlaid in the terrain shader rather than
 // separate raised plates. Neither tactile paving nor a surveyed pattern.
 const along=entranceRail.at
 // Plinth over the already mapped lamppost. Retain the existing light.
 for(const [i,[w,l,h]] of [[.86,-.03,.12],[.65,.12,.65],[.76,.65,.74]].entries())
  strip('entrance-lamp-plinth-'+i,along,-w/2,w/2,-w/2,w/2,l,h,rail)
 const lathedInstances=(name,F,stations,profile,material)=>{
  const m=new T.InstancedMesh(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),10),material,stations.length),M=new T.Matrix4()
  m.name=name;m.castShadow=m.receiveShadow=true;g.add(m)
  stations.forEach((d,i)=>{const [x,z]=F(d,0);M.makeTranslation(x,base(x,z),z);m.setMatrixAt(i,M)})
  return m
 }
 const spindleStations=[],urnStations=[]
 const baluster=[[.075,.15],[.075,.19],[.045,.23],[.062,.30],[.09,.40],[.055,.51],[.047,.57],[.073,.62],[.073,.65]]
 for(let i=0;i<3;i++){
  const a=i*3.3+.43,b=(i+1)*3.3-.28
  // Fit the connecting stone into the adjacent shaft (12 mm overlap);
  // the lamp's plinth has different widths at low and top elevations.
  // Keep the original baluster rhythm: only close the material joints.
  const left=i*3.3,right=postStations[i],overlap=.012
  const baseA=left+(i===0?.325:.225)-overlap,capA=left+(i===0?.38:.225)-overlap,end=right-.225+overlap
  strip('entrance-rail-lower-'+i,along,baseA,end,-.24,.24,-.02,.16,rail)
  strip('entrance-rail-cap-'+i,along,capA,end,-.25,.25,.65,.76,rail)
  for(let j=0;j<9;j++)spindleStations.push(a+(b-a)*(j+.5)/9)
  const p=postStations[i]
  for(const [j,[w,h0,h1]]of [[.55,-.03,.1],[.45,.1,.83],[.57,.83,.95]].entries())
   strip('entrance-rail-post-'+i+'-'+j,along,p-w/2,p+w/2,-w/2,w/2,h0,h1,rail)
  // Small classical urn silhouettes, following the published architectural
  // photograph; the dimensions and exact number are not measured.
  urnStations.push(p)
 }
 lathedInstances('entrance-balusters',along,spindleStations,baluster,rail)
 lathedInstances('entrance-urns',along,urnStations,[[.14,.95],[.14,.99],[.11,1.04],[.15,1.08],[.24,1.20],[.25,1.31],[.17,1.37],[.23,1.42],[.23,1.47]],rail)
 return g
}
