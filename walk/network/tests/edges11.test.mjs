import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ground,R} from '../../src/geo.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {streetWidths} from '../tools/network/stripe-mesh.js'

const data=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)))
const map={...data('map-display'),marked:data('crossing-stripes'),edges11:data('edges11')}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0002,a+' ≠ '+b)

test('West crossing 204146145 lowers both edges and adjoining paving without losing asphalt',()=>{
  const scene=new T.Scene(),update=createStreetEdges(scene,map)
  const [x,z]=map.marked.zebra.find(r=>r.id===204146145).points[1]
  assert.equal(update(0,0),0)
  const count=update(x,z)
  assert.ok(count>0&&count<=49)
  assert.equal(update(x,z),count)
  const angle=Math.atan2(194,56.3),u=Math.cos(angle),v=Math.sin(angle)
  const sample=(d,h)=>update.height(x-v*d+u*h,z+u*d+v*h)
  const w=streetWidths.find(([k])=>k==='road')[1]/2
  for(const sign of [-1,1]){
    for(const t of [0,6]){
      near(sample(sign*(w-.2),t),.009)
      near(sample(sign*(w+.09),t),t ? .137 : .012)
      near(sample(sign*(w+1.1),t),t ? .125 : .012)
      near(sample(sign*(w+2.6),t),0)
    }
    const mid=sample(sign*(w+1),2.4)
    assert.ok(mid>.05&&mid<.10)
  }
  const disposed=[]
  for(const m of scene.children)m.geometry.addEventListener('dispose',()=>disposed.push(m))
  update(0,0)
  assert.equal(disposed.length,count)
  update.dispose()
  assert.equal(scene.children.length,0)
})

test('No raised paving through a four-way OSM junction',()=>{
  const scene=new T.Scene(),update=createStreetEdges(scene,map)
  const x=-7725.5,z=2765.9
  update(x,z)
  let arms=0
  for(const [name] of streetWidths)for(const line of map.base[name]){
    const [p,q]=line[0][0]===x&&line[0][1]===z?line:[line.at(-1),line.at(-2)]
    if(p[0]!==x||p[1]!==z)continue
    arms++
    for(let k=0;k<=20;k++)near(update.height(x+(q[0]-x)*k/20,z+(q[1]-z)*k/20),.009)
  }
  assert.equal(arms,4)
  update.dispose()
})

test('Terrain follows the clamped DEM, including cells next to the core',()=>{
  const scene=new T.Scene(),update=createStreetEdges(scene,map)
  update(R,100)
  let n=0
  for(const m of scene.children){
    const {position:p,finish:f}=m.geometry.attributes
    for(let k=0;k<p.count;k+=3){
      const x=(p.getX(k)+p.getX(k+1)+p.getX(k+2))/3
      const z=(p.getZ(k)+p.getZ(k+1)+p.getZ(k+2))/3
      assert.ok(Math.max(Math.abs(x),Math.abs(z))>=R)
      if(f.getX(k)!==0)continue
      const y=(p.getY(k)+p.getY(k+1)+p.getY(k+2))/3
      near(y-ground(x,z),.009)
      n++
    }
  }
  assert.ok(n>100)
  update.dispose()
})

test('Museum of the Book walking arrival has sharp graph paving outside road corridors',()=>{
  const scene=new T.Scene(),update=createStreetEdges(scene,map,readFileSync(new URL('../data/outdoor.bin',import.meta.url)))
  const x=5825.85,z=-2766.66
  update(x,z)
  const m=scene.getObjectByName('Minsk paths 19,-10')
  assert.ok(m)
  const ray=new T.Raycaster(new T.Vector3(x,ground(x,z)+1,z),new T.Vector3(0,-1,0))
  near(1-ray.intersectObject(m,false)[0].distance,.004)
  near(update.height(x,z),.004)
  update.dispose()
  assert.equal(scene.children.length,0)
})

test('R11 terrain stamps omit the coloured underpainting but retain the road mask for zebra bars',async t=>{
  const {coverageLayer}=await import('../tools/network/virtual-3d-cells.js')
  const scene=new T.Scene(),colors=new Set(),old=globalThis.document
  const ctx={fillRect(){},setTransform(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},
    fill(){colors.add(this.fillStyle)},stroke(){colors.add(this.strokeStyle)},setLineDash(){}}
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  t.after(()=>{globalThis.document=old})
  const cells=coverageLayer(scene,{tiles:{}},{map,graphData:null})
  cells(-7802,2496)
  assert.ok(scene.getObjectByName('OSM zebra'))
  cells(5749,-2890)
  cells(-5053,-3447)
  for(const c of ['#d6caad','#af8065','#76777a','#c9c0b0','#ddd9cd'])assert.ok(!colors.has(c),c)
  cells.dispose()
})

test('Street surfaces use the existing material catalogue and track sky changes without reloading textures',()=>{
  const scene=new T.Scene(),update=createStreetEdges(scene,map)
  update(-5072.7,-3427.8)
  const m=scene.getObjectByName('Minsk streets -17,-12').material
  const shader={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader,vertexShader:T.ShaderLib.lambert.vertexShader}
  m.onBeforeCompile(shader)
  for(const id of ['Asphalt','Slab'])for(const kind of ['Color','Normal'])
    assert.ok(shader.uniforms['mws'+id+kind])
  assert.ok(shader.fragmentShader.includes('roadAggregate(p,cloud'))
  for(const intensity of [1.36,.155]){
    scene.background=new T.Texture()
    scene.backgroundIntensity=intensity
    scene.backgroundRotation.y=intensity*1.5
    m.onBeforeRender()
    assert.equal(shader.uniforms.sky11.value,scene.background)
    assert.equal(shader.uniforms.intensity11.value,intensity)
    assert.equal(shader.uniforms.rotation11.value,scene.backgroundRotation.y)
    scene.background.dispose()
  }
  update.dispose()
})
