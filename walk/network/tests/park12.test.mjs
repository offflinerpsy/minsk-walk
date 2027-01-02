import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {city,ground} from '../../src/geo.js'
import {blocksPark,createPark} from '../tools/network/park12.js'
import {gardenSites} from '../tools/network/garden11.js'
import {createFootGraph} from '../tools/network/virtual-route.mjs'
import inventory from '../data/park12.json' with {type:'json'}
import greenery from '../data/green11.json' with {type:'json'}

const read=name=>readFileSync(new URL('../data/'+name,import.meta.url))
const graph=createFootGraph(read('outdoor.bin'))
const radius=[1.03,.25,1.04,0]
const cameras=[
  ['n4694054394',-4614.11,-1280.39,-4612.35,-1288.67],
  ['n11374555743',-5486.01,5477.46,-5484.47,5468.32],
  ['n10908320565',411.29,7382.2,420.87,7379.59],
  ['w115911841',3774.2,-772.6,3778.05,-777.4]
]
const rows=Object.values(inventory.tiles).flat()

test('WASD sweeps oriented benches, bins and beds, permits escape and ignores flocks',()=>{
  function rotated([x,z,yaw]){
    const p=(a,b)=>[x+a*Math.cos(yaw)+b*Math.sin(yaw),z-a*Math.sin(yaw)+b*Math.cos(yaw)]
    assert.equal(blocksPark(...p(-1.3,0),...p(1.3,0)),true)
    assert.equal(blocksPark(...p(-.95,.55),...p(.95,.55)),false)
    assert.equal(blocksPark(...p(.91,.51),...p(.91,.41)),true)
    assert.equal(blocksPark(...p(0,0),...p(0,.09)),false)
  }
  rotated(rows.find(row=>row[4]==='n4694054247').slice(1))
  rotated(gardenSites[0].bench[0])
  for(const kind of [1,2]){
    const key=kind===1?'bin':'bed'
    for(const [x,z] of [rows.find(r=>r[0]===kind).slice(1),gardenSites[0][key][0]]){
      assert.ok(blocksPark(x-1.32,z,x,z))
      assert.equal(blocksPark(x,z,x+.08,z),false)
    }
  }
  const [,u,v]=rows.find(row=>row[0]===3)
  assert.equal(blocksPark(u-.2,v,u+.2,v),false)
})

test('all fixtures clear graph segments, roads, greenery and R11 furniture',()=>{
  assert.equal(inventory.sha256,greenery.sha256)
  const counts={},bins=new Map()
  const hash=(i,j)=>i*1e4+j,cell=x=>Math.floor(x/20)
  const cameraDistances=cameras.map(()=>Infinity)
  function clear(x,z,a,b,w,graphOnly=false){
    const dx=a-x,dz=b-z,dd=dx*dx+dz*dz||1
    for(let i=cell(Math.min(x,a)-w-1.1);i<=cell(Math.max(x,a)+w+1.1);i++)
      for(let j=cell(Math.min(z,b)-w-1.1);j<=cell(Math.max(z,b)+w+1.1);j++){
        const bin=bins.get(hash(i,j))
        if(!bin)continue
        for(const [k,u,v] of bin){
          if(graphOnly&&k===3)continue
          const f=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/dd))
          if((u-x-f*dx)**2+(v-z-f*dz)**2<(radius[k]+w)**2-1e-6)
            assert.fail('clearance at '+[k,u,v]+' near '+[x,z,a,b])
        }
      }
  }
  for(const [key,tile] of Object.entries(inventory.tiles))for(const row of tile){
    const [k,x,z,yaw,ref,mode]=row
    assert.equal(key,[x,z].map(v=>Math.floor(v/inventory.cell)).join(','))
    assert.ok(Number.isFinite(yaw)&&[0,1,2].includes(mode)&&[0,1,2,3].includes(k))
    assert.match(ref,mode===2?/^w\d+$/:/^[nwr]\d+$/)
    if(k===0)assert.ok(Math.max(Math.abs(x),Math.abs(z))>2400)
    const name=['bench','bin','bed','flock'][k]+mode
    counts[name]=(counts[name]??0)+1
    clear(x,z,x,z,radius[k]+.18)
    const h=hash(cell(x),cell(z))
    if(!bins.has(h))bins.set(h,[])
    bins.get(h).push(row)
  }
  assert.deepEqual(counts,inventory.counts)
  assert.ok(counts.bench0>1500&&counts.bin0>700&&counts.bed0>25&&inventory.coveredPolygons>250)
  for(const [x,z] of city.benches)clear(x,z,x,z,1.5)
  for(const {center:[x,z]} of gardenSites)clear(x,z,x,z,42)
  for(const [key,packed] of Object.entries(greenery.tiles)){
    const [a,b]=key.split(',').map(Number),bytes=Buffer.from(packed,'base64')
    for(let i=0;i<bytes.length;i+=3){
      const x=a*greenery.cell+bytes[i]/2,z=b*greenery.cell+bytes[i+1]/2
      clear(x,z,x,z,.83)
    }
  }
  graph.pairs((i,j)=>{
    const [x,z]=graph.coord(i),[a,b]=graph.coord(j)
    clear(x,z,a,b,1.48,true)
    assert.equal(blocksPark(x,z,a,b),false)
    for(let n=0;n<cameras.length;n++){
      const [,u,v]=cameras[n],dx=a-x,dz=b-z
      const f=Math.max(0,Math.min(1,((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz||1)))
      cameraDistances[n]=Math.min(cameraDistances[n],(u-x-f*dx)**2+(v-z-f*dz)**2)
    }
  })
  assert.ok(cameraDistances.every(d=>d<.01**2))
  const map=JSON.parse(read('map-display.json'))
  for(const [layer,w] of [['main',9],['road',6.1],['lane',4.75],['river',4]])
    for(const line of map.base[layer])for(let i=1;i<line.length;i++)clear(...line[i-1],...line[i],w)
})

test('local batches project into walk views, follow the terrain and release resources',()=>{
  const scene=new T.Scene(),update=createPark(scene,{height:()=>0})
  const camera=new T.PerspectiveCamera(55,1.5,.18,1370),matrix=new T.Matrix4()
  const original=new Map()
  for(const [ref,x,z,a,b] of cameras){
    assert.ok(rows.some(([k,u,v,,id])=>k===0&&ref===id&&Math.hypot(u-x,v-z)<15))
    camera.position.set(x,ground(x,z)+1.68,z)
    camera.lookAt(a,ground(a,b)+.63,b)
    camera.updateMatrixWorld(true)
    const total=update(x,z,0)
    assert.ok(scene.children.length<=10)
    const projected=new Set()
    let triangles=0,count=0
    for(const m of scene.children){
      const name=m.name.split(' ').at(-1)
      const kind={bench:0,bin:1,bed:2,poppy:2,salvia:2,pigeons:3,paving:4,shrub:5,tuft:6,shade:7}[name]
      assert.ok(Number.isInteger(kind)&&m.isInstancedMesh)
      if(!original.has(name))original.set(name,m)
      assert.equal(original.get(name),m)
      assert.equal(m.castShadow,kind<4||kind===5)
      assert.equal(m.receiveShadow,kind!==7)
      assert.equal(m.visible,m.count>0)
      if(!m.visible)continue
      triangles+=m.geometry.index.count/3*m.count
      count+=kind>=4?0:kind===3?m.count/16:m.count
      if(kind<3){
        const p=m.geometry.attributes.position
        for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=radius[kind])
      }
      let visible=false
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix)
        assert.ok(matrix.elements.every(Number.isFinite))
        if(kind===4)for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
          const q=new T.Vector3(u,0,v).applyMatrix4(matrix)
          assert.ok(Math.abs(q.y-ground(q.x,q.z)-.019)<.012,'paving grade '+[q.x,q.z])
        }
        const p=new T.Vector3().setFromMatrixPosition(matrix)
        if(kind<3)p.y+=kind===0?.5:.3
        p.project(camera)
        if(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1)visible=true
      }
      if(visible)projected.add(kind)
    }
    for(const kind of [0,1,2,3,5,6,7])assert.ok(projected.has(kind),ref+' '+kind)
    if(ref===cameras[0][0])assert.ok(projected.has(4))
    assert.equal(total,count)
    assert.ok(triangles<=103848)
    const birds=scene.getObjectByName('Minsk park pigeons'),first=birds.instanceMatrix.array.slice()
    const seat=scene.getObjectByName('Minsk park bench'),version=seat.instanceMatrix.version
    update(x,z,0)
    assert.deepEqual(birds.instanceMatrix.array,first)
    update(x+.2,z,1.5)
    assert.notDeepEqual(birds.instanceMatrix.array,first)
    assert.equal(seat.instanceMatrix.version,version)
    assert.equal(update(0,0,1),0)
    assert.ok(scene.children.every(m=>!m.visible))
  }
  let disposed=0
  for(const m of scene.children)m.geometry.addEventListener('dispose',()=>disposed++)
  update.dispose();update.dispose()
  assert.equal(disposed,original.size)
  assert.equal(scene.children.length,0)
  assert.equal(update(cameras[0][1],cameras[0][2]),0)
})
