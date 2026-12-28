import test from 'node:test'
import assert from 'node:assert/strict'
import { pass, walkStep, surface, islandSpan, lengthOfSpan } from '../src/geo.js'
import { entryStone as stone, plantedInMemorialApproach } from '../src/islandFootprint.js'
import { visits } from '../src/visitData.js'
import { oldTown } from '../src/trail.js'

test('Six exterior eye-level cameras on walkable ground, with the chapel and reverse shore distinct', () => {
  const v=visits.find(v=>v.id==='island')
  assert.equal(v.views.length,6)
  for (const {pose,interior} of v.views) {
    assert.ok(!interior && pose[2] > 1.5 && pose[2] < 1.9)
    assert.ok(pass(pose[0],pose[1]), 'unwalkable camera '+pose)
  }
  assert.ok(v.views[0].pose[3]<v.views[0].pose[0] && v.views[5].pose[3]>v.views[5].pose[0])
  const credit=v.photos.find(p=>p.id==='island-landing-axis')
  assert.equal(credit.credit,'Omri Westmark / Explanders.com')
  assert.ok(credit.authorUrl.startsWith('https://explanders.com/'))
  assert.equal(oldTown.stops.at(-1).id,'island')
  assert.equal(oldTown.marks.at(-1),oldTown.length)
})
test('Both bridge seams in both directions, on left, centre and right', () => {
  const [x,z,X,Z]=islandSpan[3], L=lengthOfSpan, u=(X-x)/L, v=(Z-z)/L
  for(const off of [-.82,0,.82])for(const back of [false,true]){
    const start=back?L+3.083:-3.167, end=back?-3.167:L+3.083
    const n=Math.ceil(Math.abs(end-start)/.12), at=t=>[x+u*t-v*off,z+v*t+u*off]
    let [a,b]=at(start),h=surface(a,b)
    for(let i=1;i<=n;i++){
      const [c,d]=at(start+(end-start)*i/n),floor=walkStep(a,b,h,c,d)
      assert.notEqual(floor,null);assert.ok(Math.abs(floor-h)<.095,'step '+(floor-h))
      assert.equal(floor,surface(c,d)); a=c;b=d;h=floor
    }
  }
})
test('Entry stone outside mapped route; lawn and planting correction local',()=>{
  assert.ok(!pass(stone.x,stone.z))
  for (let i=oldTown.length-24;i<=oldTown.length;i+=.1) assert.ok(pass(...oldTown.sample(i)))
  assert.equal(plantedInMemorialApproach(-130,-315),true)
  assert.equal(plantedInMemorialApproach(-65,-290),false)
})

import * as T from 'three'
import { inside, city, inRiver, ground, project } from '../src/geo.js'
import { roadHeight } from '../src/curbs.js'
import { locations, stillLens } from '../src/visitSpots.js'
import { chapelCentre } from '../src/islandFootprint.js'
test('Stone is on the original mapped lawn, after the bridge and right of its axis',()=>{
  const [x,z,X,Z]=islandSpan[3], u=(X-x)/lengthOfSpan, v=(Z-z)/lengthOfSpan
  const [px,pz]=project(53.9098765,27.5549485)
  assert.ok(Math.hypot(px-stone.x,pz-stone.z)<.001)
  const along=(stone.x-X)*u+(stone.z-Z)*v,right=-(stone.x-X)*v+(stone.z-Z)*u
  assert.ok(along>14&&along<16 && right>2&&right<3)
  const contains=p=>inside(stone.x,stone.z,p[0]) && !p.slice(1).some(r=>inside(stone.x,stone.z,r))
  assert.ok(city.grass.some(contains) && !city.paved.some(contains))
  assert.deepEqual(locations.island[3][0].at.slice(0,2),[stone.x,stone.z])
})
test('Rise is real and local, lower stone lawn and level plinth follow the same floor grid',()=>{
  const h=ground(...chapelCentre),base=ground(...islandSpan[3].slice(2)),low=ground(stone.x,stone.z)
  assert.ok(h-base>2 && h-base<3.2 && low>base && low<h-1.5)
  for(let a=0;a<2*Math.PI;a+=.1)assert.ok(Math.abs(ground(chapelCentre[0]+Math.cos(a)*4.37,chapelCentre[1]+Math.sin(a)*4.37)-h)<.001)
  for(let x=-170;x<-130;x+=.8)for(let z=-338;z<-307;z+=.8) {
    assert.ok(Math.abs(roadHeight(x,z)-ground(x,z))<1e-10)
    if(ground(x,z)>1.2)assert.ok(!inRiver(x,z))
  }
})
test('Bridge crest and fork frame the stone to right of and below the chapel without terrain occlusion',()=>{
  const guide=visits.find(v=>v.id==='island')
  for(const view of [1,2]){
    const pose=guide.views[view].pose,camera=stillLens(pose)
    const world=(x,z,h)=>new T.Vector3(x,surface(x,z)+h,z)
    const rock=world(stone.x,stone.z,stone.h*.64),chapel=world(...chapelCentre,6)
    const p=rock.clone().project(camera),q=chapel.clone().project(camera)
    assert.ok(p.x>q.x+.025&&p.y<q.y-.05)
    for(const t of [rock,chapel]) {
      const point=new T.Vector3()
      for(let k=1;k<100;k++){
        point.lerpVectors(camera.position,t,k/100)
        assert.ok(point.y>surface(point.x,point.z)+.03)
      }
    }
  }
})
import { R, samples } from '../src/geo.js'
import { refineIsland } from '../src/islandTerrain.js'
test('Rendered island triangles support footsteps; platform rim stays level, city mesh has no overlap',()=>{
  const base=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2)
  const ref=refineIsland(base,new T.Scene(),new T.MeshBasicMaterial())
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  let n=0
  for(let x=-166.75;x < -122;x+=1.35)for(let z=-335.37;z < -307;z+=1.67){
    ray.set(new T.Vector3(x,12,z),down)
    const hit=ray.intersectObject(ref)[0]
    assert.ok(hit && Math.abs(hit.point.y-ground(x,z))<2e-6,'floor '+[x,z])
    n++
  }
  assert.ok(n>500)
  const cell=(Math.floor((chapelCentre[1]+R)/12.5)*(samples-1)+Math.floor((chapelCentre[0]+R)/12.5))*6
  assert.ok(base.index.array.slice(cell,cell+6).every(i=>i===0))
  base.dispose();ref.geometry.dispose();ref.material.dispose()
})
