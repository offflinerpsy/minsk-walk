// SPDX-License-Identifier: MIT
import * as T from 'three'
import {plantAround} from './planting13.js'
const {cos,sin,abs,hypot}=Math

function stream(seed){
  let state=Math.imul(seed^0x671b9327,2246822519)>>>0
  return ()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
}

// Keep the original shrubs. Replace isolated, opposing clumps with short
// tapering drifts following one side of a bed, or the back and sides of a seat.
export function parkBorder16(row,nearby,seed,put){
  const [kind,x,z,yaw]=row,c=cos(yaw),s=sin(yaw),rand=stream(seed)
  plantAround(row,nearby,seed,(type,...args)=>{if(type==='shrub')put(type,...args)})
  function sprout(a,b,r,h,angle){
    if(hypot(a,b)+r>1.46)return
    if(kind===2?(abs(a)<r+.84&&abs(b)<r+.52):
      (abs(a)<r+1.12&&b>-.53-r&&b<.62+r)||(abs(a)<r+.66&&b>0))return
    const X=x+c*a+s*b,Z=z-s*a+c*b
    for(const obstacle of nearby){
      if(obstacle===row)continue
      const [k,u,v,t,,,length]=obstacle,dx=X-u,dz=Z-v
      const A=abs(dx*cos(t)-dz*sin(t)),B=dx*sin(t)+dz*cos(t)
      if(k===1?dx*dx+dz*dz<(r+.26)**2:
          k===2?A<r+.84&&abs(B)<r+.52:
          (A<r+1.12&&B>-.53-r&&B<.62+r)||
          (length&&A<r+.66&&B>0&&B<length+r))return
    }
    put('tuft',X,Z,yaw+angle,r,r*(.52+.43*rand()),h,Math.floor(rand()*65536))
  }
  function drift(a,b,angle,side,n,scale){
    const phase=6.28*rand()
    let along=-.073*(n-1)
    for(let j=0;j<n;j++){
      const peak=sin(Math.PI*(j+.5)/n)
      const r=scale*(.075+.118*peak)*(.72+.28*rand())
      const away=side*(.024+r+.042*rand()+.043*(1+sin(phase+j*1.33)))
      const A=a+cos(angle)*along-sin(angle)*away
      const B=b+sin(angle)*along+cos(angle)*away
      sprout(A,B,r,.21+.82*peak*(.48+.52*rand()),angle+.95*(rand()-.5))
      along+=.09+rand()*.139
    }
  }
  const side=rand()<.5?1:-1
  if(kind===2){
    drift(.58*(rand()-.5),.52,0,1,6+Math.floor(rand()*4),1.16)
    drift(.84*side,.31*(rand()-.5),Math.PI/2,-side,3+Math.floor(rand()*4),.96)
    if(rand()<.71)drift(-.49*side,-.52,0,-1,3,.77)
  }else{
    drift(1.12*side,.32,Math.PI/2,-side,4,.80)
    drift(-1.12*side,-.12,Math.PI/2,side,3,.69)
    drift(.67*side,-.53,0,-1,3,.86)
  }
}

// A front-facing bench without slabs may be separated from the actual path
// by plain grass. Check a narrow fan to stop the wear before the first lip.
// The marks are instances of the existing feathered ground contact, no collider.
export function footfall16(x,z,yaw,seed,edges,contact){
  if(!edges?.height)return
  const c=cos(yaw),s=sin(yaw),rand=stream(seed+13)
  const point=(a,b)=>[x+c*a+s*b,z-s*a+c*b]
  let end=.24
  for(;end<3.4;end+=.08){
    if([-.4,0,.4].some(a=>edges.height(...point(a,end))>.001))break
  }
  if(end<.8||end>=3.4)return
  end-=.09
  const sway=(rand()-.5)*.21
  function mark(a,b,w,d,color){
    const [u,v]=point(a,b)
    contact(u,v,yaw,w,d,.008,color)
  }
  mark(0,.38,.79,.37,0x937548)
  const count=Math.ceil((end-.28)/.24)
  for(let i=0;i<count;i++){
    const t=(i+.5)/count,b=.28+(end-.28)*t
    const a=sway*sin(Math.PI*t)+.07*(rand()-.5)
    const d=Math.min(.26+.1*rand(),end-b)
    mark(a,b,.46-.19*t+.08*rand(),d,0xa78d5b)
    mark(a+(i%2?1:-1)*(.14+.1*rand()),b,.13+.07*rand(),d*.8,0x907146)
  }
}

// Local slab coordinates are turned by 90 degrees on the seat modules.
// Convert all pieces to the same bench frame before evaluating the worn strip.
export function wornSlabs16(mesh){
  const data=new T.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count*4),4)
  mesh.geometry.setAttribute('apron16',data)
  mesh.geometry.setAttribute('walk16',new T.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count*2),2))
  mesh.material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 apron16; attribute vec2 walk16; varying vec4 foot16;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 local16=apron16.z<0.?vec2(position.z,-position.x):position.xz;
      foot16=vec4(apron16.xy+local16*abs(apron16.zw),walk16);
    `)
    s.fragmentShader='varying vec4 foot16;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float across16=abs(foot16.x+.063*sin(foot16.y*4.3+foot16.w));
      float seat16=1.-smoothstep(.25,.84,foot16.y);
      float band16=1.-smoothstep(.06,.48+.29*seat16,across16);
      float path16=1.-smoothstep(foot16.z-.31,foot16.z,foot16.y);
      float track16=smoothstep(-.17,.39,foot16.y)*band16*path16;
      float dust16=sin(foot16.x*32.+foot16.y*5.+foot16.w)*sin(foot16.y*17.-foot16.x*9.);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.68,.55)+.081*dust16,track16);
    `)
  }
}

// Selection still occurs in four-metre steps. Interpolate its outer cutoff over
// the next step. Two steps of reserve hide both evictions and new arrivals.
export function woodlandFade16(){
  const eye={value:new T.Vector2()},radius={value:70}
  let from=70,to=70,prior=Infinity
  function move(x,z,step,selected){
    eye.value.set(x,z)
    radius.value=T.MathUtils.lerp(from,to,Math.min(1,step/4))
    if(selected){
      const edge=selected.length===192?Math.sqrt(selected.at(-1).d):78
      to=Math.max(0,edge-8)
      from=step>5||Math.abs(edge-prior)>5?to:radius.value
      radius.value=from
      prior=edge
    }
  }
  function bind(material,herbs=false){
    material.customProgramCacheKey=()=>herbs?'herbs16':'woodland16'
    material.onBeforeCompile=s=>{
      s.uniforms.eye16=eye
      s.uniforms.radius16=radius
      s.vertexShader='uniform vec2 eye16; uniform float radius16;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float end16=${herbs?'min(42.,radius16)':'radius16'};
        float fade16=1.-smoothstep(end16-16.,end16,distance(eye16,instanceMatrix[3].xz));
        transformed*=fade16;
      `)
    }
    return material
  }
  return {move,bind}
}
