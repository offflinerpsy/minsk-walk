import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bakeLandmark,landmarkMaterial,museumMatteFinish} from '../src/blocks.js'
import {makeElevation} from '../src/oldfront.js'
import {neighbourElevation,neighbourRoofFaces} from '../src/bogdanovichDetails.js'
import {city} from '../src/geo.js'
import {visitFor} from '../src/visitData.js'

test('the emitted museum plaque vertices are matte 256, while window/place finish bytes retain their identities',()=>{
  const sc=new T.Scene(),m=landmarkMaterial({value:null},{value:2},{value:0})
  const g=makeElevation('museum',18.79);bakeLandmark(sc,g,m)
  const {finishType:f,color}=sc.children[0].geometry.attributes,ink=new T.Color(0xe6d9bd)
  const panel=[]
  for(let i=0;i<f.count;i++)if([ink.r-color.getX(i),ink.g-color.getY(i),ink.b-color.getZ(i)].every(v=>Math.abs(v)<1e-6))panel.push(f.getX(i))
  assert.equal(panel.length,36);assert.equal(museumMatteFinish,256);assert.ok(panel.every(v=>v===256))
  assert.ok(f.array instanceof Uint16Array && !f.normalized)
  assert.equal(m.userData.museumLamps.length,2)
  assert.ok(m.userData.museumLamps[0].distanceTo(m.userData.museumLamps[1])>3)
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <emissivemap_fragment>'}
  m.onBeforeCompile(shader)
  assert.match(shader.vertexShader,/finishType>255\.5 \? 0\./)
  const wash=shader.fragmentShader.match(/if\(liteSeed>255\.5\) \{([\s\S]*?)\n  else \{/)[1]
  assert.match(wash,/museumLamps/);assert.match(wash,/reflectedLight\.directDiffuse/);assert.doesNotMatch(wash,/reflect\(|texture2D\(|totalEmissiveRadiance/)
  const tmp=new T.Group();for(const n of [0,254,255]){
    const b=new T.Mesh(new T.BoxGeometry(),new T.MeshLambertMaterial());b.userData.avenueFinish=n;tmp.add(b)
  }
  bakeLandmark(sc,tmp,m)
  const other=sc.children[1].geometry.attributes.finishType
  assert.ok(other.array instanceof Uint8Array)
  assert.deepEqual([...new Set(other.array)],[0,254,255])
})

test('9A has a cut-through gable, recessed sash and porous railing, not glazing or a rectangle stuck to the roof',()=>{
 const n=city.buildings.find(b=>b[0]===25327515),r=n[1][0];let g,w
 for(let i=0;i<r.length-2;i+=2){const dx=r[i+2]-r[i],dz=r[i+3]-r[i+1];w=Math.hypot(dx,dz);g=neighbourElevation(n[0],w,dx/w,dz/w);if(g?.getObjectByName('9a-perforated-gable'))break}
 g.updateMatrixWorld(true)
 const pick=(x,y)=>new T.Raycaster(new T.Vector3(x,y,3),new T.Vector3(0,0,-1)).intersectObjects(g.children).filter(h=>h.object.name.startsWith('9a-'))
 const wall=pick(-1.8,9.55)[0],window=pick(-.4,9.55)[0]
 assert.equal(wall.object.name,'9a-perforated-gable');assert.equal(window.object.name,'9a-opening-back')
 assert.ok(window.distance-wall.distance>.245 && window.distance-wall.distance<.28)
 const cut=wall.object.geometry.parameters.shapes
 assert.equal(cut.holes.length,3);assert.ok(g.children.filter(m=>m.name==='9a-front-baluster').length===7)
 assert.equal(g.children.filter(m=>m.name==='9a-rail-front').length,1,'keep rear open to the recess')
 const [verts,faces]=neighbourRoofFaces(n[0],n[5]),apex=verts.at(-1)
 assert.equal(verts.length,n[5][0].length+1);assert.equal(faces.length,n[5][1].length+1)
 assert.equal(faces.filter(f=>f.includes(verts.length-1)).length,2)
 assert.ok(Math.abs(apex[2]*.54-4.0284)<.001)
 assert.equal(neighbourRoofFaces(123,n[5]),n[5])
 assert.match(visitFor('bogdanovich').views[0].detail,/балкон под треугольным фронтоном/)
})
