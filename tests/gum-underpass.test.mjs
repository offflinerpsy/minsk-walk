import test from 'node:test'
import assert from 'node:assert/strict'
import evidence from '../docs/evidence/gum-underpass/station-join.json' with { type: 'json' }
import * as T from 'three'
import { buildCorridor } from '../src/underpassModel.js'
import { exits, gumCorridors, pathBetween, inspectionViews, sidewalkAnchor } from '../src/gumUnderpass.js'
import { halfWidth, treadBounds } from '../src/underpasses.js'
import { surface, ground, samples, R, underpassFloor, walkStep, pass } from '../src/geo.js'
import { cutStairs } from '../src/underpassTerrain.js'
import { avenue, plaza } from '../src/trail.js'

const sorted = (x) => [...x].sort((a,b) => a-b)
function *samplesOf(path, stride) {
  yield path[0]
  for (let i=1;i<path.length;i++) {
    const [x,z] = path[i-1], [u,v] = path[i]
    const n = Math.ceil(Math.hypot(u-x,v-z)/stride)
    for (let j=1;j<=n;j++) yield [x+(u-x)*j/n,z+(v-z)*j/n]
  }
}
function testPath(path, stride, expected, stats) {
  let prev, depth=0
  for (const [x,z] of samplesOf(path,stride)) {
    const floor = prev ? walkStep(...prev,x,z) : surface(x,z)
    const want = expected(x,z)
    assert.ok(floor !== null && Math.abs(floor-want) < 1e-7, JSON.stringify({previous:prev,here:[x,z],floor,want}))
    if(prev) stats.maxRise = Math.max(stats.maxRise, Math.abs(floor-prev[2]))
    stats.steps++
    prev=[x,z,floor]
    depth=Math.max(depth,surface(x,z)-floor)
  }
  assert.equal(prev[2], surface(...prev.slice(0,2)))
  return depth
}
test('six street exits, every pair in both directions at two step scales and three offsets', () => {
  assert.deepEqual(sorted(exits.map(e=>+e.id)),[28473428,53039877,109372948,25444973,281771022,1454668464].sort((a,b)=>a-b))
  const stats={steps:0,maxRise:0,runs:0}
  for (const a of exits) {
    for (const b of exits) if(a!==b) {
      for(const lane of [-0.66,0,0.66]) for(const step of [0.10,0.36]) {
        const d=testPath(pathBetween(a,b,lane),step,underpassFloor,stats)
        assert.ok(d>3.7)
        stats.runs++
      }
    }
    assert.ok(pass(...sidewalkAnchor(a)))
  }
  assert.equal(stats.runs,180)
  assert.ok(stats.maxRise<0.34)
  console.log('GUM routes',JSON.stringify(stats))
})

test('street crossings do not snap underground; parapets block tangential and diagonal motion', () => {
  let denied=0,streetCrossings=0
  for (const {c,s} of exits) for(const q of [.2,.5,.77]) {
    const d=s.edge+s.sign*s.run*q
    for(const side of [-1,1]) for(const offset of [-.16,0,.16]) {
      const p=c.xy(d,side*(halfWidth-.34))
      assert.equal(walkStep(...p,underpassFloor(...p),...c.xy(d+offset,side*(halfWidth-.1))),null)
      const out=c.xy(d,side*(halfWidth+.6))
      assert.equal(walkStep(...out,surface(...out),...c.xy(d+offset,side*(halfWidth+.33))),null)
      denied+=2
    }
    const cross=(c.down+c.length-c.up)/2
    const line=[c.xy(cross,-4),c.xy(cross,4)]
    const stats={steps:0,maxRise:0}
    assert.equal(testPath(line,.10,surface,stats),0)
    assert.equal(testPath(line.toReversed(),.10,surface,stats),0)
    streetCrossings+=2
  }
  assert.equal(denied,216)
  console.log('GUM levels',JSON.stringify({denied,streetCrossings}))
})

function actualTerrain() {
  const g=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i),p.getZ(i)))
  cutStairs(g)
  // Retain precisely the emitted terrain triangles in this local rectangle.
  // This is a query acceleration only; positions and triangle indices are not altered.
  const ii=g.index.array,local=[]
  for(let i=0;i<ii.length;i+=3) {
    const tri=[ii[i],ii[i+1],ii[i+2]]
    if(tri.every(j=>p.getX(j)<50)||tri.every(j=>p.getX(j)>230)||
       tri.every(j=>p.getZ(j)<595)||tri.every(j=>p.getZ(j)>810)) continue
    local.push(...tri)
  }
  g.setIndex(local)
  const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
  m.name='actual-terrain'
  return m
}

test('rendered stair treads carry the virtual feet; actual lintels and ceiling clear the eyes', () => {
  const meshes=gumCorridors.map(c=>buildCorridor(c,{value:0},[]))
  for(const m of meshes){m.material.side=T.DoubleSide;m.updateMatrixWorld(true)}
  const terrain=actualTerrain()
  const ray=new T.Raycaster()
  const hit=(x,y,z,dy,objects)=>{
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,dy,0))
    return ray.intersectObjects(objects,false)[0]
  }
  const eye=1.77
  let feet=0, maxPenetration=0, maxGap=0, minEyeReserve=Infinity, openSky=0, retainedRoof=0, joins=0
  for (const {c,s,id} of exits) {
    const q=new Set()
    for(let i=0;i<=s.count;i++){
      const [a,b]=treadBounds(s,i)
      for(const f of [.16,.51,.89]) q.add(a+(b-a)*f)
    }
    for(const t of [-.25,s.run-.01,s.run+.01,s.run+.63,s.run+.85,s.run+2.4]) q.add(t)
    for(const t of q) for(const r of [-1.76,-1.66,-1.2,-1.1,-.66,0,.66,1.1,1.2,1.66,1.76]) {
      const [x,z]=c.xy(s.edge+s.sign*t,r)
      const floor=underpassFloor(x,z)
      const foot=hit(x,floor+.22,z,-1,[...meshes,terrain])
      assert.ok(foot,id+' missing ground')
      const delta=foot.point.y-floor
      maxPenetration=Math.max(maxPenetration,delta)
      maxGap=Math.max(maxGap,-delta)
      // Public terrain is a triangulated interpolation; the analytic surface at
      // a pavement seam may differ by a few mm. Paving in a shared hall may be 6 mm higher.
      assert.ok(Math.abs(delta)<.012,JSON.stringify({id,t,r,delta}))
      feet++
      // Cast from shin height. Casting only from eye height could miss a
      // slab whose underside is already below the observer's head.
      const up=hit(x,floor+.2,z,1,[...meshes,terrain])
      if (up) {
        const reserve = up.distance + .2 - eye
        minEyeReserve=Math.min(minEyeReserve,reserve)
        assert.ok(reserve>=.70,id+' clearance under '+up.object.name)
      }
      if(t>.12&&t<s.run-.12) {
        // This tests only the terrain cut; local conditional furniture must not
        // be mistaken for today's real canopy.
        assert.equal(hit(x,floor+eye,z,1,[terrain]),undefined,id+' terrain fills the opening')
        openSky++
      }
      if(t>s.run) {
        assert.ok(hit(x,floor+eye,z,1,[terrain]),id+' missing carriageway above the hall')
        retainedRoof++
      }
    }
  }
  for(const c of gumCorridors) for(const [d,side] of c.gaps) {
    for(const offset of [-.2,0,.2]){
      for(const r of [1.68,1.9,2.12,2.4]){
        const [x,z]=c.xy(d+offset,side*r), floor=underpassFloor(x,z)
        const down=hit(x,floor+.25,z,-1,meshes)
        const up=hit(x,floor+eye,z,1,meshes)
        assert.ok(down && Math.abs(down.point.y-floor)<.012)
        assert.ok(up&&up.distance>=.7)
        joins++
      }
    }
  }
  console.log('GUM triangles',JSON.stringify({feet,maxPenetration,maxGap,minEyeReserve,openSky,retainedRoof,joins}))
})

test('existing plaza and avenue end points and exact underpass seams stay in place', () => {
  assert.deepEqual([plaza.path[0],plaza.path.at(-1)],[[-521.12,1312.04],[-600,1204]])
  assert.equal(plaza.stops[0].id,'independence')
  assert.equal(plaza.stops.at(-1).id,'red-church')
  assert.equal(avenue.stops[0].id,'independence')
  assert.equal(avenue.stops.at(-1).id,'october')
  assert.deepEqual([avenue.path[0],avenue.path.at(-1)],[[-731,1312],[306,512]])
  assert.equal(inspectionViews.length,18)
  const i=avenue.from,j=avenue.to
  assert.deepEqual(avenue.path[i], exits[0].c.xy(-4))
  assert.deepEqual(avenue.path[j], exits[1].c.xy(exits[1].c.length+4))
})

// Public OSM lines in an isolated review fixture; do not publish them as a
// joined trail. Uncovered station approaches remain explicitly unresolved.
test('the mapped Red Church connector works in both directions, but the station tunnels are not represented', () => {
  const {plazaToAvenue: link, avenue1: station} = evidence.review
  assert.deepEqual(link.start,plaza.path.at(-1))
  assert.deepEqual(link.end,avenue.path[avenue.stops.find(s=>s.id==='red-church').index])
  const route=[link.start,...link.coords,link.end], stats={steps:0,maxRise:0}
  assert.equal(testPath(route,.10,surface,stats),0)
  assert.equal(testPath(route.toReversed(),.10,surface,stats),0)
  assert.ok(stats.steps>=1000)
  let unsupported=0
  for(let seg=0;seg<station.edgeWays.length;seg++) {
    if(!station.under.includes(station.edgeWays[seg]))continue
    for(const p of [...samplesOf(station.coords.slice(seg,seg+2),.10)].slice(1)) {
      assert.ok(Math.abs(underpassFloor(...p)-surface(...p))<1e-7)
      unsupported++
    }
  }
  assert.equal(unsupported,1018)
  console.log('GUM route joins',JSON.stringify({localConnectorSamples:stats.steps, stationUndergroundUnrepresented:unsupported}))
})

test('checked OpenStreetMap approach endpoints agree with the fitted openings', { concurrency: false }, async () => {
  const { default: checked } = await import('../docs/evidence/gum-underpass/checked-osm.json', {with:{type:'json'}})
  const {project} = await import('../src/geo.js')
  let maxApproachOffset = 0
  for (const { c, s, id } of exits) {
    const model = c.xy(s.edge), way = checked.ways[id]
    const offsetFrom = (ll) => {
      const point=project(...ll)
      return Math.hypot(model[0]-point[0],model[1]-point[1])
    }
    const distance = Math.min(...[way.latlon[0],way.latlon.at(-1)].map(offsetFrom))
    assert.equal(way.tags.highway,'steps')
    assert.equal(way.tags.handrail,'yes')
    assert.equal(way.tags.access,undefined)
    assert.equal(way.tags.covered,undefined)
    assert.ok(distance<1)
    if(way.tags.step_count) assert.equal(s.count,Number(way.tags.step_count))
    maxApproachOffset=Math.max(maxApproachOffset,distance)
  }
  console.log('GUM OSM refresh',JSON.stringify({matchedExits:6,maxApproachOffset}))
})
