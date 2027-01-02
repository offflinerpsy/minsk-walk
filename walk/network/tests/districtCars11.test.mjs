import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {inventory,aspect} from '../tools/network/signals11.js'
import {createDistrictCars,districtMotion} from '../tools/network/districtCars11.js'
import map from '../data/map-display.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}

test('District vehicles brake continuously, wait on red, and roll out on green',()=>{
  for(const phase of [0,1]){
    const run={length:85,phase,seed:716}
    function position(p){
      let state
      districtMotion(run,p+phase*16,(d,alpha,braking)=>{state={d,alpha,braking}})
      return state
    }
    const steps=[19,20,21,22,23].map(p=>position(p).d)
    const speeds=steps.slice(1).map((x,i)=>x-steps[i])
    assert.ok(speeds[0]>speeds[1]&&speeds[1]>speeds[2]&&speeds[2]>speeds[3])
    assert.equal(speeds[3],0)
    for(let p=22;p<32;p+=.25){
      assert.equal(aspect(p+phase*16,phase),0)
      assert.deepEqual(position(p),{d:80,alpha:1,braking:true})
    }
    assert.equal(position(0).d,position(31.9).d)
    assert.ok(position(.5).d>80&&position(.5).d<position(1).d)
    assert.equal(position(.5).braking,false)
  }
})

test('Cars on R11 district lenses stay on asphalt, off crossings, and outside camera clearance',()=>{
  const data={...map,marked},inv=inventory(data),scene=new T.Scene()
  const update=createDistrictCars(scene,()=>inv,data)
  const group=scene.getObjectByName('District cars'),matrix=new T.Matrix4()
  const children=group.children.slice()
  let disposed=0
  children.forEach(m=>m.addEventListener('dispose',()=>disposed++))
  const points=[]
  for(const [x,z] of [[-5072.7,-3427.8],[-7803.85,2489.8],[-5091,-3389]]){
    const crossings=inv.crossings.filter(p=>Math.hypot(x-p.x,z-p.z)<260)
    const count=update(x,z,4.2)
    assert.ok(count>2&&count<=42)
    console.log({x,z,count})
    for(let t=0;t<32;t+=.5){
      const n=update(x,z,t)
      assert.equal(group.getObjectByName('Rolling rims').count,n*2)
      assert.equal(group.getObjectByName('Headlamps').count,n)
      for(const name of ['Estate','Sedan']){
        const body=group.getObjectByName(name)
        for(let i=0;i<body.count;i++){
          body.getMatrixAt(i,matrix)
          const p=matrix.elements,a=p[12],b=p[14]
          assert.ok(Math.hypot(x-a,z-b)>5.99)
          for(const q of crossings)assert.ok(Math.hypot(a-q.x,b-q.z)>7.99)
          for(const dx of [-1,1])for(const dz of [-2.2,2.2])
            assert.ok(inv.paved(a+dx*p[0]+dz*p[8],b+dx*p[2]+dz*p[10]))
          points.push([a,b])
        }
      }
    }
  }
  assert.ok(points.length>900)
  assert.equal(update(0,0,0),0)
  assert.ok(children.every(m=>!m.visible&&m.count===0))
  update.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(disposed,children.length)
})

test('A separate cycle track cuts off the car animation before the cycle crossing',()=>{
  const s={x:5000,z:5000,u:1,v:0,d:230,w:7.2}
  const inv={segments:[s],near:()=>[s],markers:[],crossings:[]}
  const data={marked:{bikePaths:[{points:[[5105,4990],[5105,5010]]}]}}
  const scene=new T.Scene(),update=createDistrictCars(scene,()=>inv,data)
  const positions=new Set()
  for(let i=0;i<60;i++){
    update(5050,5020,i/4)
    for(const m of scene.children[0].children.filter(m=>['Sedan','Estate'].includes(m.name))){
      for(let j=0;j<m.count;j++){
        const x=m.instanceMatrix.array[j*16+12]
        assert.ok(Math.abs(x-5105)>4.9)
        positions.add(x)
      }
    }
  }
  assert.ok(positions.size>50)
  update.dispose()
})
