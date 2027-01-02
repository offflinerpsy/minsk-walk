import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildEdge,installEdge,reach} from '../src/riverEdge.js'
import {city,crossingBase,pass,surface} from '../src/geo.js'

const {layout,stone,masonryStart,blocks,local,anchors,foliage}=buildEdge()
const {marks,frame,start,end}=layout

test('Deck junction intersects its own sidewalk rail footprint. Distant coping goes below ground',()=>{
  const [,width,,[a,b,x,z]]=city.roads.find(r=>r[7]===25738208)
  const [X,Z]=frame(start).axis
  const offset=((X-a)*(b-z)+(Z-b)*(x-a))/Math.hypot(x-a,z-b)
  assert.ok(offset<width/2&&offset>width/2-.045)
  assert.ok(start< -1.7&&start> -1.75)
  assert.equal(blocks[0][0],start)
  assert.equal(blocks.at(-1)[1],end)
  assert.ok(frame(end).top<crossingBase(...reach.slice(-2))-.03)
  for(let i=1;i<blocks.length;i++)assert.ok(Math.abs(blocks[i][0]-blocks[i-1][1]-.018)<1e-8)
  for(const t of marks.slice(1,-1)){
    const i=marks.indexOf(t)
    assert.ok(Math.hypot(...frame(t).axis.map((v,k)=>v-reach[2*i+k]))<.046)
    const delta=(a,b)=>frame(b).axis.map((v,k)=>(v-frame(a).axis[k])/(b-a))
    for(const s of [t-1.2,t,t+1.2]){
      const l=delta(s-.001,s),r=delta(s,s+.001)
      assert.ok(Math.hypot(l[0]-r[0],l[1]-r[1])<.0001)
    }
  }
})

test('GPU precision, closed solid courses and continuous backing with opposing half edges',()=>{
  const edges=new Map(),p=new Float32Array(stone)
  for(let i=masonryStart;i<p.length;i+=9){
    const v=[0,3,6].map(j=>new T.Vector3().fromArray(p,i+j))
    assert.ok(new T.Triangle(...v).getArea()>1e-8)
    for(let j=0;j<3;j++){
      const a=v[j].toArray().join(),b=v[(j+1)%3].toArray().join()
      const key=a<b?a+' '+b:b+' '+a
      const pair=edges.get(key)??[0,0]
      pair[Number(a<b)]++
      edges.set(key,pair)
    }
  }
  assert.ok([...edges.values()].every(([a,b])=>a===1&&b===1))
  assert.equal(local.length,p.length)
  assert.equal(anchors.length,foliage.length)
})

test('Each recessed seam meets a solid back through the waterline',()=>{
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(stone.slice(masonryStart),3))
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
  for(let i=1;i<blocks.length;i++){
    const {at,top}=frame((blocks[i-1][1]+blocks[i][0])/2)
    for(const level of [-.65,-.61,-.3,top-.08]){
      const origin=new T.Vector3(...at(-.45,level))
      const ray=new T.Raycaster(origin,new T.Vector3(...at(0,level)).sub(origin).normalize(),0,.40)
      const hit=ray.intersectObject(mesh)[0]
      assert.ok(hit&&Math.abs(hit.distance-.377)<.005)
    }
  }
})

test('Views from reachable ground hit the masonry directly',()=>{
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(stone,3))
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
  for(const [x,z,h,X,Z,H] of [[441.2,55.66,1.68,443.305,55.471,.03],[466.8,37.65,1.68,463.685,37.925,.078],[516.5,-32.2,1.68,517.762,-36.423,.085]]){
    assert.ok(pass(x,z))
    const eye=new T.Vector3(x,surface(x,z)+h,z),target=new T.Vector3(X,surface(X,Z)+H,Z)
    const hit=new T.Raycaster(eye,target.clone().sub(eye).normalize()).intersectObject(mesh)[0]
    assert.ok(hit.faceIndex>=masonryStart/9&&hit.point.distanceTo(target)<.15)
  }
})

test('Only two batches. Grass roots and depth pass share the eye uniform',()=>{
  const scene=new T.Scene()
  installEdge(scene)
  assert.equal(scene.children.length,2)
  const [wall,grass]=scene.children
  const patch=(m,id)=>{
    const s={...T.ShaderLib[id],uniforms:{}}
    m.onBeforeCompile(s)
    return s
  }
  assert.match(patch(wall.material,'lambert').fragmentShader,/jointShade/)
  const main=patch(grass.material,'lambert'),shadow=patch(grass.customDepthMaterial,'depth')
  assert.match(main.vertexShader,/thinEdge/)
  assert.match(shadow.vertexShader,/thinEdge/)
  assert.equal(main.uniforms.bankEye,shadow.uniforms.bankEye)
  const camera=new T.PerspectiveCamera()
  camera.position.set(441,2,55)
  camera.updateMatrixWorld()
  grass.onBeforeShadow(null,grass,camera)
  assert.deepEqual(main.uniforms.bankEye.value,camera.position)
})
