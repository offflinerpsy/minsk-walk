import * as T from 'three'
import { entryStone as s } from './islandFootprint.js'
import { roadHeight } from './curbs.js'

// Uneven lower flanks and the near-flat top are visible in the wide views.
// No lettering, icon, wreaths or people are reconstructed from photographs.
export function entranceStone() {
  const points=[], colors=[], corners=10, base=new T.Color('#a08b7b')
  const rings=[[-.12,.93],[.14,.99],[.57,1],[.78,.96],[.93,.81],[.99,.57]]
  const ring = (level,i) => {
    const [h,k]=rings[level],a=(i%corners)*Math.PI*2/corners+.09
    const side = v=>Math.sign(v)*Math.pow(Math.abs(v),.64)
    const x=side(Math.cos(a)), z=side(Math.sin(a))
    const noise=1+.05*Math.sin(2*a+.7*h)+.028*Math.cos(4*a-h)
    return [s.rx*(k*x*noise-.20*h),s.h*h+(level>2?.04*x+.025*z:0),s.rz*(k*z*noise+.04*h)]
  }
  const add=(a,b,c,i)=>{
    points.push(...a,...b,...c);const k=.95+.09*Math.sin(4*i)
    for(let j=0;j<3;j++)colors.push(base.r*k,base.g*k,base.b*k)
  }
  for(let i=0;i<corners;i++){
    for(let n=1;n<rings.length;n++){
      const a=ring(n-1,i),b=ring(n-1,i+1),c=ring(n,i+1),d=ring(n,i)
      add(a,d,c,i+.2*n);add(a,c,b,i+.2*n+.01)
    }
    add(ring(5,i),[-.14,s.h+.016,0],ring(5,i+1),i)
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  mat.onBeforeCompile=sh=>{
    sh.vertexShader='varying vec3 rockLocal;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockLocal=position;')
    sh.fragmentShader='varying vec3 rockLocal;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 grainCell=floor(rockLocal*135.);float speck=fract(sin(dot(grainCell,vec3(75.11,93.44,37.49)))*4337.37);
      float sharp=1.-smoothstep(.003,.034,max(length(dFdx(rockLocal)),length(dFdy(rockLocal))));
      diffuseColor.rgb*=1.+(speck-.5)*.46*sharp;`)
  }
  const m=new T.Mesh(geom,mat);m.name='Entrance boulder · approximate silhouette';m.castShadow=true;m.receiveShadow=true
  m.position.set(s.x,roadHeight(s.x,s.z)-.04,s.z)
  return m
}
