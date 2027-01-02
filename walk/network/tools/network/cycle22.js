import {ground} from '../../../src/geo.js'
import site from '../../data/cycle22.json' with {type:'json'}
export const legs22=site.ways.slice(1,4)
export function hasCycle22(marked){
 return [1,3].every(k=>marked?.bikeDesignatedCrossings?.some(w=>w.id===site.ways[k]&&w.tags.segregated==='yes'&&w.tags['crossing:markings']==='yes'))&&[0,2,4].every(k=>marked.bikePaths?.some(w=>w.id===site.ways[k]&&w.tags.segregated==='yes'))
}
function junction(ways,k,origin,u,v){
 const {segs}=ways.find(w=>w.id===site.ways[k])
 const prev=segs.find(s=>Math.hypot(s.b[0]-origin[0],s.b[1]-origin[1])<.1)
 if(!prev)return
 const next=segs[segs.indexOf(prev)+1]
 if(!next)return
 const side=Math.sign((-prev.v*u+prev.u*v)*(k?-1:1))
 function edge(s,end){
  const p=end?s.b:s.a,r=end?s.right:s.left
  return [p[0]+side*r[0],p[1]+side*r[1]]
 }
 function project([x,z]){
  x-=origin[0];z-=origin[1]
  return [x*u+z*v,x*v-z*u]
 }
 const [a,b,c]=[edge(prev,false),edge(prev,true),edge(next,true)].map(project)
 return {corner:b[1],at(t){
  const q=(t-b[1])*(a[1]-b[1])>0?a:c
  return b[0]+(q[0]-b[0])*(t-b[1])/(q[1]-b[1])
 }}
}
export function cycleAlignment22(ways){
 const [x,z]=site.points[0],[a,b]=site.points.at(-1)
 const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length
 const north=junction(ways,0,[x,z],u,v),south=junction(ways,4,[a,b],u,v)
 if(!north||!south)return
 const start=t=>north.at(t),end=t=>length+south.at(t)
 const point=(d,t)=>[x+u*d+v*t,z+v*d-u*t]
 return {start,end,point,north,south}
}
export function appendCycle22({point,start,end,north,south},edges,positions,paint,indices){
 const traces=[],asphalt=(d,t)=>Math.abs(edges.height(...point(d,t))-.009)<.0003
 const cuts=[-1.2,-.9,-.6,-.3,0,.3,.6,.9,1.2,north.corner,south.corner].sort((a,b)=>a-b)
 const sample=cuts.filter((t,i)=>!i||t-cuts[i-1]>.00001)
 for(const t of sample){
  const banks=[]
  for(const [i,lo,hi] of [[0,8,13],[1,21,25],[2,26,30],[3,39,43]]){
   let a=lo,b=hi
   if(asphalt(a,t)!==!!(i%2)||asphalt(b,t)===!!(i%2))return
   for(let k=0;k<14;k++){
    const m=(a+b)/2
    if(asphalt(m,t)===!!(i%2))a=m
    else b=m
   }
   banks.push((a+b)*.5)
  }
  traces.push({t,banks})
 }
 const first=positions.length/3
 function strip(A,B,code,repeat=0,steps=1,bevel=false,mid=0){
  const n=traces.length
  for(let i=0;i<=steps;i++){
   const row=positions.length/3
   for(const q of traces){
    const d=A(q)*(1-i/steps)+B(q)*i/steps
    const [x,z]=point(d,q.t)
    const h=edges.height(Math.fround(x),Math.fround(z))
    const support=q.banks.includes(d)?.012:Math.max(h,.004)
    const lift=bevel&&i!==0&&i!==steps?.004:0
    positions.push(x,ground(x,z)+support+.009+lift,z)
    const distance=code===0?d-mid+20:repeat?d-A(q):d
    paint.push(q.t,distance,2.4,Math.abs(h-.009)<.0003?1:0,code===0?40:repeat,code===0?i/steps*.84:code)
   }
   if(i)for(let j=row;j<row+n-1;j++)indices.push(j-n,j,j+1,j-n,j+1,j+1-n)
  }
 }
 const spans=[]
 function road(i){
  const A=q=>q.banks[i],B=q=>q.banks[i+1]
  const a=Math.max(...traces.map(A)),b=Math.min(...traces.map(B))
  const count=Math.floor((b-a-.08)/.84),base=(a+b-count*.84)*.5
  strip(A,()=>base,-4)
  for(let k=0;k<count;k++){
   const s=base+k*.84
   strip(()=>s,()=>s+.84,0,0,2,false,(a+b)*.5)
  }
  strip(()=>base+.84*count,B,-4)
  spans.push({a,b,base,count})
 }
 strip(q=>start(q.t),q=>q.banks[0],-3,9,48)
 road(0)
 for(let k=0;k<12;k++){
  const at=(q,i)=>q.banks[1]+(q.banks[2]-q.banks[1])*i/12
  strip(q=>at(q,k),q=>at(q,k+1),-2,0,8,true)
 }
 road(2)
 strip(q=>q.banks[3],q=>end(q.t),-3,6,32)
 return {first,end:positions.length/3,spans,traces}
}
export const cyclePaint22=`
 vec2 axis22=normalize(vec2(2.26,48.39));
 vec2 relative22=cycleXZ-vec2(369.46,3855.81);
 float side22=abs(dot(relative22,vec2(axis22.y,-axis22.x)));
 float at22=dot(relative22,axis22);
 if(!ride&&side22<1.2&&((at22>.4&&at22<2.)||(at22>46.25&&at22<48.)))borderM=0.;
 if(squareM < -1.5){
  if(squareM > -2.5){
   float grain22=fract(sin(dot(floor(vec2(lane.x/.3,lane.y/.4)),vec2(21.79,53.13)))*634.4);
   float edge22=abs(fract(lane.x/.3+.5)-.5)*.30;
   float joint22=1.-smoothstep(.004,.008+pixelM*.5,edge22);
   baseM=vec3(.302,.175,.129)*mix(vec3(1.),chips,.56)*(.86+.26*grain22-.52*joint22*(1.-smoothstep(.02,.09,pixelM)));
  }else if(squareM > -3.5)baseM=vec3(.175,.184,.182)*mix(vec3(1.),chips,.78);
  if(squareM > -3.5)borderM=1.-smoothstep(.027,.029+pixelM,abs(distM-.09));
 }
`
export function controls22(near,project,paved){
 const crossings=[],markers=[]
 for(const i of [1,4]){
  const [x,z]=site.points[i],dx=i===1?-1:1
  const q=near(x,z).filter(s=>s.w===13&&s.u*dx>.97).map(s=>project(x,z,s)).sort((a,b)=>a.r-b.r)[0]
  if(!q||q.r>.15)return
  const {u,v}=q.s
  q.control22=site.nodes[i]
  crossings.push(q)
  for(const sign of [-1,1]){
   const X=q.x+3.15*u-sign*v*7.47,Z=q.z+3.15*v+sign*u*7.47
   if(paved(X,Z,.52))return
   markers.push({x:X,z:Z,u,v,phase:0,control22:q.control22,across:[sign*v,-sign*u],button:[-u,-v]})
  }
 }
 return {crossings,markers}
}
export function lanes22(s){
 return s.w===13&&Math.hypot(s.x-370.2,s.z-3872.7)<.15&&s.u<-.99
}
export function stencil22(shader){
 shader.vertexShader='varying vec3 dot22;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  dot22=vec3(position.xy,length(instanceMatrix[2].xyz));
 `)
 shader.fragmentShader=`
  varying vec3 dot22;
  float line22(vec2 p,vec2 a,vec2 b){
   return length(p-a-(b-a)*clamp(dot(p-a,b-a)/dot(b-a,b-a),0.,1.));
  }
 `+shader.fragmentShader.replace('#include <color_fragment>',`
  #include <color_fragment>
  if(dot22.z>1.5){
   vec2 p=dot22.xy;
   float gait=step(2.5,dot22.z);
   float limb=min(line22(p,vec2(-.044,-.06),vec2(-.06-.17*gait,-.337)),line22(p,vec2(.044,-.06),vec2(.06+.16*gait,-.337)));
   float arms=min(line22(p,vec2(-.076,.124),vec2(-.146-.117*gait,-.07+.084*gait)),line22(p,vec2(.076,.124),vec2(.146+.117*gait,-.07+.084*gait)));
   float trunk=line22(p,vec2(0.,-.06),vec2(-.034*gait,.116));
   float skull=length(p-vec2(-.054*gait,.296));
   float sdf=min(min(limb-.041,arms-.035),min(trunk-.094,skull-.081));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008,.013,.014),smoothstep(-.014,.014,sdf)*(1.-smoothstep(.42,.48,length(p))));
  }
 `)
}

