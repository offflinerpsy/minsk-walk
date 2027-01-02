import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {parkBorder16,footfall16} from '../tools/network/parkLife16.js'
import {createPark,blocksPark} from '../tools/network/park12.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {createUnderstory,grove} from '../tools/network/understory14.js'
import {parkWalk} from '../tools/network/stops12.js'
import inventory from '../data/park12.json' with {type:'json'}

const pose=id=>parkWalk.find(r=>r[0]===id)[2]
const inverse=([,u,v,t],x,z)=>[Math.cos(t)*(x-u)-Math.sin(t)*(z-v),Math.sin(t)*(x-u)+Math.cos(t)*(z-v)]
const mock=(material,template=T.ShaderLib.lambert)=>{
  const s={vertexShader:template.vertexShader,fragmentShader:template.fragmentShader,uniforms:{}}
  material.onBeforeCompile(s)
  return s
}
const getRows=(x,z)=>Object.values(inventory.tiles).flat().filter(([k,u,v])=>k<3&&Math.hypot(u-x,v-z)<9)
test('drifts are stable, asymmetric and inside existing clearance, including neighbouring connectors',()=>{
  const forms=new Set()
  for(const kind of [0,2])for(let seed=0;seed<128;seed++){
    const row=[kind,0,0,0],bin=[1,-1.38,-.1],seat=[0,1.56,-2,0,'',0,3]
    const layout=()=>{
      const out=[]
      parkBorder16(row,[row,bin,seat],seed,(type,x,z,a,r,d,h)=>{
        if(type!=='tuft')return
        assert.ok(d<=r&&Math.hypot(x,z)+r<=1.46)
        assert.ok(Math.hypot(x+1.38,z+.1)>=.26+r)
        assert.ok(Math.abs(x-1.56)>=.66+r||z>=1+r)
        assert.ok(kind===2?Math.abs(x)>=.84+r||Math.abs(z)>=.52+r:
          (Math.abs(x)>=1.12+r||z<=-.53-r||z>=.62+r)&&(Math.abs(x)>=.66+r||z<=0))
        out.push([x,z,r,h])
      })
      return out
    }
    const run=layout()
    assert.deepEqual(run,layout())
    assert.ok(run.length>0)
    assert.ok(!run.some(([x,z],i)=>run.some(([u,v],j)=>i!==j&&Math.abs(x+u)<.0001&&Math.abs(z-v)<.0001)))
    forms.add(JSON.stringify(run))
  }
  assert.equal(forms.size,256)
})

test('Tivali marks end on grass, Loshitsa joins all four modules in bench coordinates',()=>{
  const bytes=readFileSync(new URL('../data/outdoor.bin',import.meta.url))
  const edges=createStreetEdges(new T.Scene(),{},bytes)
  const scene=new T.Scene(),update=createPark(scene,edges),matrix=new T.Matrix4()
  const [x,z]=pose('tivali'),seat=getRows(x,z).find(r=>r[0]===0)
  edges(x,z);update(x,z)
  const shade=scene.getObjectByName('Minsk park shade'),tint=new T.Color()
  const marks=[]
  for(let i=0;i<shade.count;i++){
    shade.getColorAt(i,tint)
    if(![0x937548,0xa78d5b,0x907146].includes(tint.getHex()))continue
    shade.getMatrixAt(i,matrix)
    const p=shade.geometry.attributes.position
    for(let j=0;j<p.count;j++){
      const q=new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(matrix)
      assert.equal(edges.height(q.x,q.z),0)
    }
    const [u,,v]=matrix.elements.slice(12)
    marks.push(inverse(seat,u,v)[1])
  }
  assert.ok(marks.length>6 && Math.max(...marks)>1.5)
  assert.equal(blocksPark(x,z,...pose('tivali').slice(3,5)),false)
  footfall16(0,0,0,17,{height:()=>0},()=>assert.fail('no mark without a path'))
  const [X,Z]=pose('loshitsa'),paved=getRows(X,Z).find(r=>r[0]===0)
  edges(X,Z);update(X,Z)
  const mesh=scene.getObjectByName('Minsk park paving'),shader=mock(mesh.material)
  assert.match(shader.fragmentShader,/track16=.*band16\*path16/)
  const {apron16:a,walk16:b}=mesh.geometry.attributes
  let n=0
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    const [u,,v]=matrix.elements.slice(12)
    if(Math.hypot(u-paved[1],v-paved[2])>3)continue
    n++
    assert.ok(Math.abs(b.getX(i)-paved[6])<.0001)
    for(const x of [-.5,.5])for(const z of [-.5,.5]){
      const q=new T.Vector3(x,0,z).applyMatrix4(matrix)
      const [A,B]=inverse(paved,q.x,q.z)
      const [xx,zz]=a.getZ(i)<0?[z,-x]:[x,z]
      assert.ok(Math.abs(A-a.getX(i)-xx*Math.abs(a.getZ(i)))<.0005)
      assert.ok(Math.abs(B-a.getY(i)-zz*a.getW(i))<.0005)
    }
  }
  assert.equal(n,4)
  update.dispose();edges.dispose()
})

test('Botanical swaps occur beyond the fade band, including herbs at 46 m and sapling shadows',()=>{
  const scene=new T.Scene(),update=createUnderstory(scene),[x,z]=pose('botanical')
  assert.equal(grove(x,z).length,192)
  update(x,z)
  const [soil,herbs,trees]=scene.children
  const normal=mock(trees.material),leaf=mock(herbs.material),depth=mock(trees.customDepthMaterial,T.ShaderLib.depth)
  assert.ok(depth.vertexShader.includes('transformed*=fade16'))
  assert.ok(leaf.vertexShader.includes('min(42.,radius16)'))
  assert.equal(normal.uniforms.radius16,depth.uniforms.radius16)
  const {eye16,radius16}=normal.uniforms
  const points=m=>new Set(Array.from({length:m.count},(_,i)=>m.instanceMatrix.array[i*16+12]+','+m.instanceMatrix.array[i*16+14]))
  let old=points(soil),short=points(herbs),swaps=0,grass=0
  for(let i=1;i<=64;i++){
    const u=x+.5*i
    update(u,z)
    assert.deepEqual(eye16.value.toArray(),[u,z])
    const current=points(soil),low=points(herbs)
    for(const [prev,next,end,small] of [[old,current,radius16.value,false],[short,low,Math.min(42,radius16.value),true]]){
      for(const point of new Set([...prev,...next])){
        if(prev.has(point)===next.has(point))continue
        const [a,b]=point.split(',').map(Number)
        assert.ok(Math.hypot(a-u,b-z)>=end-.001)
        if(small)grass++
        else swaps++
      }
    }
    old=current;short=low
  }
  assert.ok(swaps>0&&grass>0)
  update.dispose()
})
