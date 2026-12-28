import test from 'node:test'
import assert from 'node:assert/strict'
import { city, pass, inside } from '../src/geo.js'
import { visitFor } from '../src/visitData.js'
import { locations } from '../src/visitSpots.js'
import { museumID, makeElevation } from '../src/oldfront.js'
import { neighbourElevation } from '../src/bogdanovichDetails.js'
const museum=visitFor('bogdanovich')
test('7А and 9А are separate surveyed footprints, every viewpoint is outdoors at eye level',()=>{
  const main=city.buildings.find(b=>b[0]===museumID), neighbour=city.buildings.find(b=>b[0]===25327515)
  assert.match(main[6],/7А$/);assert.match(neighbour[6],/9А$/);assert.equal(museum.views.length,7)
  for (const {pose:[x,z,h],interior} of museum.views) {
    assert.equal(interior,undefined);assert.ok(pass(x,z));assert.ok(!inside(x,z,main[1][0])&&!inside(x,z,neighbour[1][0]));assert.ok(h>=1.60&&h<=1.75)
  }
})
test('the along-balconies camera is clear of the thick retaining edge of 9А',()=>{
  const [x,z]=museum.views[3].pose
  const a=[-34.6,-127.2], b=[-54.3,-136.2], dx=b[0]-a[0],dz=b[1]-a[1]
  const clearance=((x-a[0])*dz-(z-a[1])*dx)/Math.hypot(dx,dz)-2.36
  assert.ok(clearance>2.0, 'camera clearance '+clearance)
})
test('all seven exterior chapters have a labelled guide link outside the photograph, and an exactly recoverable photo',()=>{
  assert.equal(museum.views[1].match,'photos/bogdanovich.jpg')
  assert.equal(museum.views[6].match,'gallery/bogdanovich-return.jpg')
  for (let i=0;i<museum.views.length;i++) {
    const s=locations.bogdanovich[i+1][0];assert.equal(s.guide,true);assert.ok(s.to!==i+1 && museum.views[s.to-1])
    const f=museum.photos.find(p=>p.photo===museum.views[i].match)
    assert.match(f.date,/^\d{4}-\d{2}-\d{2}$/);assert.match(f.original,/^https:\/\/upload.wikimedia.org\//)
    assert.ok(f.credit&&f.processing&&f.licenseUrl)
  }
  assert.deepEqual(museum.videos.map(v=>new URL(v.url).searchParams.get('t')),['245','255','265','276'])
})
test('only three photographed facades of the independent 9А way get its new relief',()=>{
  const b=city.buildings.find(b=>b[0]===25327515), ring=b[1][0];let count=0
  for(let i=0;i<ring.length-2;i+=2) {
    const dx=ring[i+2]-ring[i],dz=ring[i+3]-ring[i+1],w=Math.hypot(dx,dz),u=dx/w,v=dz/w
    if(neighbourElevation(b[0],w,u,v))count++
    assert.equal(neighbourElevation(museumID,w,u,v),null)
  }
  assert.equal(count,3)
  assert.ok(makeElevation('museum',18.79).children.some(m=>m.geometry.type==='RingGeometry'))
})
