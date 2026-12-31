// Regression for the marker on OSM bench 11181054247. These are local geometry
// assertions, not a field survey or a substitute for a real browser return.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Vector2, Vector3 } from 'three'
import { city, ground, rand } from '../src/geo.js'
import { roadHeight } from '../src/curbs.js'
import { locations, placeSpots, stillLens } from '../src/visitSpots.js'
import { visitFor } from '../src/visitData.js'

test('the rounded view 4 marker picks the front of the middle backrest slat', t => {
  const v = visitFor('gorky-alleys'), spot = locations[v.id][4][0]
  const i = city.benches.findIndex(([x, z]) => x === 1040.5 && z === 182.3)
  assert.equal(i, 640)
  const [bx, bz] = city.benches[i], by = roadHeight(bx, bz), rng = rand(475)
  let a
  for (let j = 0; j <= i; j++) a = rng() * Math.PI
  const c = Math.cos(a), s = Math.sin(a)
  const local = p => new Vector3((p.x-bx)*c-(p.z-bz)*s,p.y-by,(p.x-bx)*s+(p.z-bz)*c)
  const [x,z,h] = spot.at, modelPin = local(new Vector3(x,ground(x,z)+h,z))
  assert.ok(modelPin.distanceTo(new Vector3(0,.776,-.236)) < 2e-6, 'middle slat near face, not seat')
  const boxes = []
  function part(name,u,y,v,w,b,d) {
    const box = new Box3().setFromCenterAndSize(new Vector3(u,y,v),new Vector3(w,b,d))
    boxes.push([name,box])
  }
  for (let j=-2;j<=2;j++) part('seat',0,.475,j*.106,1.78,.048,.095)
  for (let j=0;j<3;j++) part('back'+j,0,.65+.126*j,-.239-.018*j,1.78,.099,.042)
  for (const j of [-.67,.67]) {
    part('support',j,.42,0,.06,.062,.54)
    part('support',j,.068,0,.088,.055,.48)
    part('support',j,.65,-.29,.048,.568,.056)
    for(const v of [-.177,.177]) part('leg',j,.246,v,.06,.35,.055)
  }

  // Use the production marker's integer CSS coordinates rather than a ray to
  // spot.at. Stage sizes are the CSS layout for these full window profiles.
  const oldDoc=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>oldDoc ? Object.defineProperty(globalThis,'document',oldDoc) : delete globalThis.document)
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({
    style:{},dataset:{},setAttribute(){},append(){},
  })}})
  for (const [W,H] of [[390,363],[918,875]]) for (const gl of [true,false]) {
    let pin
    const host={clientWidth:W,clientHeight:H,replaceChildren(){},append(el){pin=el}}
    const cam=stillLens(v.views[3].pose)
    const w=gl?W:Math.min(W,H*1.6), h=gl?H:w/1.6
    if(gl) {
      cam.aspect=w/h
      cam.fov=Math.min(97,Math.max(55,2*Math.atan(.735/cam.aspect)*180/Math.PI))
      cam.updateProjectionMatrix()
    }
    placeSpots(host,v,3,gl?cam:null,()=>{},()=>{})
    assert.ok(pin,'marker visible')
    const u=(parseInt(pin.style.left)-W/2)*2/w, vv=-(parseInt(pin.style.top)-H/2)*2/h
    const rc=new Raycaster()
    rc.setFromCamera(new Vector2(u,vv),cam)
    const ray=rc.ray.clone(), o=local(ray.origin)
    ray.direction.copy(local(ray.at(1,new Vector3())).sub(o).normalize())
    ray.origin.copy(o)
    const hits=boxes.flatMap(([name,box])=>{
      const hit=ray.intersectBox(box,new Vector3())
      return hit ? [{name,hit,d:hit.distanceTo(o)}] : []
    }).sort((a,b)=>a.d-b.d)
    assert.equal(hits[0]?.name,'back1')
    assert.ok(Math.abs(hits[0].hit.z+.236)<1e-6)
  }
})
