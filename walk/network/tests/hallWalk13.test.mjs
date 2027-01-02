import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {city,ground,inside,walkStep,underpassFloor,pass} from '../../src/geo.js'
import {landmark} from '../../src/landmarks.js'
import {gardenSites} from '../tools/network/garden11.js'
import {blocksPark} from '../tools/network/park12.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import {circuit} from '../tools/network/stops11.js'
import {hallWalk13 as walk,path,stops,distances} from '../tools/network/hallWalk13.js'
import source from '../data/hallWalk13.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}
import park from '../data/park12.json' with {type:'json'}

const delta=.20,radius=.32
const sections=[]
for(let k=1;k<path.length;k++){
  const [x,z]=path[k-1],[a,b]=path[k]
  const n=Math.ceil(Math.hypot(a-x,b-z)/delta)
  for(let j=0;j<n;j++)sections.push([x+(a-x)*j/n,z+(b-z)*j/n])
}
sections.push(path.at(-1))
function within([x,z],rings){
  return inside(x,z,rings[0])&&!rings.slice(1).some(r=>inside(x,z,r))
}

test('Source legs are either consecutive outdoor vertices or passages inside pedestrian relation 190920',()=>{
  assert.equal(source.sha256,marked.source.sha256)
  const graph=createFootGraph(readFileSync(new URL('../data/outdoor.bin',import.meta.url)))
  const known=new Set()
  graph.pairs((a,b)=>known.add(a*graph.n+b))
  assert.equal(path.length-1,source.legs.length)
  assert.equal(source.legs.filter(l=>l.edge).length,8)
  for(const [i,leg] of source.legs.entries()){
    if(!leg.edge){assert.equal(leg.area,190920);continue}
    const [a,b]=leg.edge
    assert.ok(known.has(Math.min(a,b)*graph.n+Math.max(a,b)))
    assert.deepEqual(graph.coord(a),path[i])
    assert.deepEqual(graph.coord(b),path[i+1])
    assert.ok([689427282,1448201430].includes(leg.way))
    assert.notEqual(leg.nodes[0],leg.nodes[1])
  }
  assert.ok(source.minBoundary>1.5)
})

test('Seven views keep the original targets. Only lawn positions move. Distance controls direction without jumps',()=>{
  assert.equal(stops.length,7)
  assert.deepEqual(stops.filter(s=>s.shift>.001).map(s=>s.id),['hall-end','hall-east'])
  assert.ok(Math.abs(walk.total-212.40357)<.001)
  assert.equal(distances[0],0);assert.equal(distances.at(-1),walk.total)
  for(const [i,stop] of stops.entries()){
    const [id,,original,zoom]=circuit[i]
    assert.equal(stop.id,id)
    assert.equal(stop.distance,distances[i])
    if(i)assert.ok(distances[i]-distances[i-1]>10)
    const sample=walk.sample(stop.distance)
    assert.deepEqual(sample.position,path[stop.index])
    assert.deepEqual(sample.pose.slice(2),original.slice(2))
    assert.equal(sample.zoom,zoom)
    assert.equal(sample.stop.id,id)
    if(stop.shift)assert.ok(city.grass.some(r=>within(original,r)))
  }
  let last=walk.sample(0)
  for(let i=1;i<=Math.ceil(walk.total/delta);i++){
    const s=walk.sample(i*delta)
    assert.ok(s.pose.every(Number.isFinite))
    assert.ok(Math.hypot(s.position[0]-last.position[0],s.position[1]-last.position[1])<=delta+.00001)
    assert.ok(Math.acos(Math.cos(s.yaw-last.yaw))<.032)
    assert.ok(Math.abs(s.pitch-last.pitch)<.025)
    last=s
  }
  assert.deepEqual(walk.sample(-5),walk.sample(0))
  assert.deepEqual(last,walk.sample(walk.total))
})

test('20 cm cuts across the 64 cm corridor stay on stone. Actual movement succeeds in both directions',t=>{
  const paved=city.paved.find(r=>within(path[0],r))
  const near=p=>p.some((x,i)=>!(i%2)&&Math.hypot(x+60,p[i+1]-382)<115)
  const lawns=city.grass.filter(r=>near(r[0]))
  const roads=[]
  for(const [kind,width,,r] of city.roads)if(kind>=2&&near(r))
    for(let i=2;i<r.length;i+=2)roads.push([r[i-2],r[i-1],r[i]-r[i-2],r[i+1]-r[i-1],width/2])
  let minRoad=Infinity,maxRise=0
  for(const [ox,oz] of [[0,0],...Array.from({length:8},(_,i)=>[radius*Math.cos(i*Math.PI/4),radius*Math.sin(i*Math.PI/4)])]){
    let prev
    for(const [a,b] of sections){
      const x=a+ox,z=b+oz,y=underpassFloor(x,z)
      assert.ok(within([x,z],paved)&&pass(x,z))
      assert.ok(!lawns.some(r=>within([x,z],r)))
      if(prev){
        const [u,v,h]=prev
        assert.ok(Math.hypot(x-u,z-v)<=delta+.00001)
        assert.equal(walkStep(u,v,h,x,z),y)
        assert.equal(walkStep(x,z,y,u,v),h)
        assert.ok(!blocksPark(u,v,x,z)&&!blocksPark(x,z,u,v))
        maxRise=Math.max(maxRise,Math.abs(y-h))
      }
      prev=[x,z,y]
      for(const [u,v,dx,dz,w] of roads){
        const f=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
        minRoad=Math.min(minRoad,Math.hypot(u+dx*f-x,v+dz*f-z)-w)
      }
    }
  }
  assert.ok(minRoad>8&&maxRise<.05)
  t.diagnostic(JSON.stringify({sections:sections.length,samples:sections.length*9,minRoad,maxRise}))
})

test('Town Hall meshes, steps and planters stay clear of the walking volume, including the reverse leg',t=>{
  // Match the dimensions and placement in src/blocks.js. Mesh bounding boxes
  // in the Hall frame conservatively include all their opaque triangles.
  const model=landmark('hall',38.91,25.04)
  model.position.set(-58.54,ground(-58.54,382.75),382.75)
  model.rotation.y=-2.66965;model.updateMatrixWorld(true)
  const inverse=model.matrixWorld.clone().invert(),boxes=[]
  model.traverse(o=>{
    if(!o.isMesh)return
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    const box=o.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld))
    if(box.min.y<3&&box.max.y>-.5)boxes.push(box)
  })
  let closest=Infinity
  for(const [x,z] of sections){
    const p=new T.Vector3(x,underpassFloor(x,z),z).applyMatrix4(inverse)
    for(const {min,max} of boxes){
      if(max.y<p.y-.04||min.y>p.y+2.08)continue
      closest=Math.min(closest,Math.hypot(Math.max(0,min.x-p.x,p.x-max.x),Math.max(0,min.z-p.z,p.z-max.z)))
    }
  }
  assert.ok(boxes.length>100&&closest>radius+delta/2)
  // Central sight lines hit the actual mesh. This only checks the landmark,
  // not occlusion by animated crowds in the complete WebGL scene.
  for(const {id,pose,zoom} of stops){
    const [x,z,h,u,v,t]=pose
    const eye=new T.Vector3(x,ground(x,z)+h,z),target=new T.Vector3(u,ground(u,v)+t,v)
    const ray=new T.Raycaster(eye,target.clone().sub(eye).normalize())
    const first=ray.intersectObject(model,true)[0]
    assert.ok(first?.distance>2.5,id)
    if(id==='hall-spire'){
      const cam=new T.PerspectiveCamera(55,1.5,.18,1370)
      cam.zoom=zoom;cam.updateProjectionMatrix()
      cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld()
      const dials=model.getObjectsByProperty('name','hall-clock')
      assert.ok(dials.some(dial=>{
        const p=dial.getWorldPosition(new T.Vector3()).project(cam)
        return Math.abs(p.x)<.9&&Math.abs(p.y)<.9&&Math.abs(p.z)<1
      }))
    }
  }
  t.diagnostic(JSON.stringify({boxes:boxes.length,closest}))
})

test('Street lamps, benches, garden beds, tree stems and mapped sculptures have room at every section',async t=>{
  const {promenade}=await import('../../src/leafLight.js')
  const visitors=[]
  const add=(kind,points,r)=>{for(const [x,z] of points)if(Math.hypot(x+60,z-382)<75)visitors.push({kind,x,z,r})}
  add('lamp',[...city.lamps,...promenade],.25)
  add('bench',city.benches,1.05)
  // Include every authored stem candidate from drawMap, even suppressed ones.
  const stems=city.trees.slice()
  for(let i=0;i<9;i++)stems.push([-67+i*5.8,414-i*2.9],[-61+i*5.8,427-i*2.9])
  for(let i=0;i<7;i++)stems.push([-31+i*3.9,359+i*7.7])
  for(let i=0;i<6;i++)stems.push([i===4?-101.8:-127+i*6,i===4?331.4:308+i*6])
  add('stem',stems,.45)
  for(const site of gardenSites){
    add('bench',site.bench,1.06)
    add('bin',site.bin,.30)
    for(const row of site.bed)add('bed',[row],.80*(row[3]??1))
  }
  for(const rows of Object.values(park.tiles))for(const [kind,x,z] of rows)
    if(kind<3)add(['bench','bin','bed'][kind],[[x,z]],[1.08,.3,1.09][kind])
  // OSM artwork nodes. Occupancy radii are allowances, not a sculpture survey.
  add('sculpture',[[-82.56,366.13]],1.8) // 4394543644
  add('sculpture',[[-29.90,369.57]],2.5) // 457503484
  add('sculpture',[[-66.95,400.26]],1.35) // 9659025217
  const clearance={}
  for(const [a,b] of sections)for(const {x,z,r,kind} of visitors){
    const d=Math.hypot(x-a,z-b)-r
    clearance[kind]=Math.min(clearance[kind]??Infinity,d)
    assert.ok(d>radius+delta/2,kind+' near '+[a,b])
  }
  t.diagnostic(JSON.stringify(clearance))
})

test('Seeded trees outside the 26 m exclusion zone cannot start on the route',()=>{
  // drawMap(true) samples a whole pixel of a 4096 px atlas. For a conservative
  // bound, include all points of every pixel touching a grass polygon. Only
  // the two local lawns overlap the expanded square bounds.
  const size=2*city.r/4096
  const lawns=city.grass.filter(r=>r[0].some((x,i,p)=>!(i%2)&&Math.hypot(x+60,p[i+1]-382)<60))
  assert.ok(lawns.length>=2)
  const nearby=new Set()
  for(const [x,z] of sections)for(let i=Math.floor(x/size)-1;i<=Math.floor(x/size)+1;i++)
    for(let j=Math.floor(z/size)-1;j<=Math.floor(z/size)+1;j++)nearby.add(i+','+j)
  const candidates=[]
  for(const key of nearby){
    const [i,j]=key.split(',').map(Number)
    const rect=new T.Box2(new T.Vector2(i*size,j*size),new T.Vector2((i+1)*size,(j+1)*size))
    const center=rect.getCenter(new T.Vector2())
    if(Math.hypot(center.x+58,center.y-383)+size/Math.SQRT2<26)continue
    const touch=([p])=>{
      if(inside(center.x,center.y,p))return true
      for(let j=2;j<p.length;j+=2){
        const ax=p[j-2],az=p[j-1],dx=p[j]-ax,dz=p[j+1]-az
        const f=Math.max(0,Math.min(1,((center.x-ax)*dx+(center.y-az)*dz)/(dx*dx+dz*dz||1)))
        if(Math.hypot(ax+f*dx-center.x,az+f*dz-center.y)<=size/Math.SQRT2)return true
      }
      return false
    }
    if(lawns.some(touch))candidates.push(rect)
  }
  for(const [x,z] of sections)for(const rect of candidates){
    const free=rect.distanceToPoint(new T.Vector2(x,z))
    assert.ok(free>radius+.33+delta/2,'tree envelope '+[x,z,free])
  }
})
