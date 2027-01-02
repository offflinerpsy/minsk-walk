import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {statue} from '../src/kupalaParkLayout.js'
import {ground} from '../src/geo.js'
import {mantle} from '../src/additions/kupala-casting.js'
import {installKupalaPark} from '../src/additions/kupala-park.js'
import scan from '../docs/kupala13.json' with {type:'json'}

const scene=new T.Scene()
installKupalaPark(scene)
scene.updateMatrixWorld(true)
const [x,z]=statue,origin=new T.Vector3(x,ground(x,z)+1.04,z)
const part=name=>scene.getObjectByName('kupala-'+name)
const local=xyz=>new T.Vector3(...xyz).add(origin)
const hand=new T.Box3().setFromObject(part('right-hand')).getCenter(new T.Vector3()).sub(origin)
const cape=mantle(),positions=cape.attributes.position

test('R13 mantle is a closed, connected two-sided solid without separate hanging strips',()=>{
 const indices=cape.index.array,edges=new Set(),links=new Map()
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=Array.from(indices.slice(i,i+3),j=>new T.Vector3().fromBufferAttribute(positions,j))
  assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14)
  for(let j=0;j<3;j++){
   const u=indices[i+j],v=indices[i+(j+1)%3]
   assert.ok(!edges.has(u+','+v))
   edges.add(u+','+v)
   if(!links.has(u))links.set(u,[])
   links.get(u).push(v)
  }
 }
 for(const [u,vs] of links)for(const v of vs)assert.ok(edges.has(v+','+u))
 const reached=new Set([0])
 for(const v of reached)for(const u of links.get(v))reached.add(u)
 assert.equal(reached.size,positions.count)
 assert.equal(positions.count-edges.size/2+indices.length/3,2)
})

test('R13 grip clears the cuff, keeps the shaft under the fingers and reduces the lean',t=>{
 const shaft=part('cane').geometry.attributes.position
 const point=i=>new T.Vector3().fromBufferAttribute(shaft,i).sub(origin)
 const end=point(6),top=point(9)
 const tilt=(a,b)=>T.MathUtils.radToDeg(a.clone().sub(b).angleTo(new T.Vector3(0,1,0)))
 assert.ok(end.distanceTo(new T.Vector3(...scan.before.shaftTip))<.0001)
 assert.ok(tilt(top,end)<4.1&&tilt(top,end)>3.9)
 assert.ok(top.y<hand.y)
 const eye=local([-.966,.73,3.8])
 let count=0
 for(const h of [1.59,1.62,1.65,1.68,1.71,1.74])for(const u of [-.68,-.65,-.62]){
  const ray=new T.Raycaster(eye,local([u,h,.62]).sub(eye).normalize())
  const hit=ray.intersectObjects(scene.children)[0]?.object.name
  assert.ok(['kupala-right-hand','kupala-park-515449'].includes(hit),[h,u,hit].join(' '))
  if(hit==='kupala-right-hand')count++
 }
 assert.ok(count>=12)
 t.diagnostic(JSON.stringify({handSamples:count,length:top.distanceTo(end),lean:tilt(top,end)}))
})

test('R13 hand and hem are closer to each of the three independent photo landmarks',t=>{
 let lowest=0
 for(let i=1;i<positions.count;i++)if(positions.getY(i)<positions.getY(lowest))lowest=i
 const hem=new T.Vector3().fromBufferAttribute(positions,lowest)
 for(const ref of scan.references){
  const camera=new T.PerspectiveCamera(29,ref.preview[0]/ref.preview[1],.1,100)
  camera.position.set(...ref.eye);camera.lookAt(0,1.67,0);camera.updateMatrixWorld()
  const y=v=>new T.Vector3(...v).project(camera).y
  const plate=y([0,.072,0]),crown=y([0,3.28,0])
  const ratio=v=>(y(v)-plate)/(crown-plate)
  const [head,grip,edge,feet]=ref.y
  const target=[(feet-grip)/(feet-head),(feet-edge)/(feet-head)]
  const before=[ratio(scan.before.rightHandBoundsCenter),ratio(scan.before.lowerHem)]
  const after=[ratio(hand.toArray()),ratio(hem.toArray())]
  for(let j=0;j<2;j++)assert.ok(Math.abs(after[j]-target[j])<Math.abs(before[j]-target[j]))
  t.diagnostic(JSON.stringify({id:ref.id,target,before,after}))
 }
})
