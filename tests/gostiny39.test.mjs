import test from 'node:test'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import * as T from 'three'
import {visitFor} from '../src/visitData.js'
import {city, surface, pass, inside, blockedSurface} from '../src/geo.js'
import {front} from '../src/fronts.js'
import {gostinyShopApron} from '../src/map.js'
import {addLife} from '../src/life.js'
import {stillLens} from '../src/visitSpots.js'
const v=visitFor('gostiny-dvor')
const distance=(x,z,p)=>{
  let best=Infinity
  for(let j=2;j<p.length;j+=2){const dx=p[j]-p[j-2],dz=p[j+1]-p[j-1],k=Math.max(0,Math.min(1,((x-p[j-2])*dx+(z-p[j-1])*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,Math.hypot(x-p[j-2]-k*dx,z-p[j-1]-k*dz))}
  return best
}
test('Gostiny: five eye-level stops on public ground, outside mapped road edges, buildings and lawns',()=>{
  assert.equal(v.views.length,5)
  for(const view of v.views){const [x,z,h]=view.pose
    assert.equal(h,1.77); assert.ok(!view.interior)
    assert.ok(city.roads.filter(([k])=>k>=2).every(([,w,,p])=>distance(x,z,p)-w/2>.35),view.title)
    for(let n=0;n<16;n++){const u=x+.35*Math.cos(n*Math.PI/8),w=z+.35*Math.sin(n*Math.PI/8)
      assert.ok(pass(u,w)&&!blockedSurface(u,w)&&Number.isFinite(surface(u,w)))
      assert.ok(!city.grass.some(([shell,...holes])=>inside(u,w,shell)&&!holes.some(p=>inside(u,w,p))))}
  }
})
test('Portico and domed façade belong to two different mapped envelopes; glass, recesses and balcony returns are solid features',()=>{
  const street=front(25387321), promenade=front(25387237)
  const named=(g,n)=>g.children.filter(o=>o.name===n)
  const caps=named(street,'gostiny-end-dome'),shafts=named(promenade,'gostiny-portico-column')
  assert.equal(caps.length,2);assert.equal(shafts.length,4)
  assert.equal(named(street,'gostiny-portico-column').length,0);assert.equal(named(promenade,'gostiny-end-dome').length,0)
  const [a,b,c,d]=shafts.map(o=>o.position.x).sort((a,b)=>a-b)
  assert.ok(c-b>b-a && c-b>d-c);assert.ok(shafts.every(o=>o.position.z>4))
  assert.ok(caps.every(o=>{const b=new T.Box3().setFromObject(o);return b.min.y>13&&b.max.y>15&&b.max.y<17}))
  assert.equal(named(street,'gostiny-shop-pane').length,21)
  assert.ok(street.children.some(o=>o.scale.z>1.4 && o.scale.x<.1 && o.position.y>4),'side rail in depth')
  assert.equal(city.buildings.find(b=>b[0]===25387321)[6].split(' ').at(-1),'4')
  assert.equal(city.buildings.find(b=>b[0]===25387237)[6].split(' ').at(-1),'10')
})
test('Open comparison windows are never converted to a passage; no locator to an invented interior',()=>{
  const unique=new Set(v.views.map(s=>s.match));assert.equal(unique.size,5)
  assert.ok(v.views.every(s=>s.pose[2]<2&&!s.interior))
  assert.ok(v.photos.find(p=>p.photo==='photos/gostiny-dvor.jpg').caption.includes('04.08.2018'))
  assert.ok(v.photos.find(p=>p.photo===v.views[4].match).caption.includes('11.01.2022'))
  assert.ok(gostinyShopApron(-117,320))
  assert.ok(!gostinyShopApron(-62,376) && !gostinyShopApron(-53,219))
})
test('Exhibit traffic filtering is local to its own view, leaving walkers and ordinary traffic unchanged',()=>{
  const scene=new T.Scene(),tick=addLife(scene,city,surface),buses=scene.getObjectByName('MAZ-203 / Paintwork')
  const arr=m=>Array.from(m.instanceMatrix.array.subarray(0,m.count*16)),snapshot=()=>scene.children[0].children.map(m=>[m.name,arr(m)])
  let removed=false
  for (const s of v.views.filter(s=>s.clearTrafficWithin)){
    const lens=stillLens(s.pose),[x,z]=s.pose
    for(const sec of [31.8,42,63,89,139.5]){
      tick(sec,lens);const before=snapshot(),people=arr(scene.getObjectByName('Jackets')),beforeN=buses.count
      tick(sec,lens,s.clearTrafficWithin)
      removed||=buses.count<beforeN
      for(let i=0;i<buses.count;i++){const k=i*16,a=buses.instanceMatrix.array;assert.ok(Math.hypot(a[k+12]-x,a[k+14]-z)>s.clearTrafficWithin)}
      assert.deepEqual(arr(scene.getObjectByName('Jackets')),people);tick(sec,lens);assert.deepEqual(snapshot(),before)
    }
  }
  assert.ok(removed,'at least one real passing bus is removed by the scoped filter')
})

test('Oblique south turn screens part of the far dome behind the near bay; the full street view separates them',()=>{
  const samples=execFileSync(process.execPath,['tools/check-gostiny-overlap.mjs'],{encoding:'utf8'}).trim().split('\n').map(x=>JSON.parse(x))
  const turn=samples[2], overview=samples[3]
  assert.equal(turn.capVertexCount,200)
  assert.ok(turn.farCapVerticesBehindNearEnd>0 && turn.farCapVerticesBehindNearEnd<turn.capVertexCount)
  assert.equal(overview.farCapVerticesBehindNearEnd,0)
})

test('Paired photos resolve four single upper balconies, alternating lower flanks and the wider central balcony',()=>{
  const facade=front(25387321)
  for(const [tier,axes] of [['upper',[-8,-4,4,8]],['lower',[-6,0,6]]]){
    const slabs=facade.children.filter(o=>o.name==='gostiny-'+tier+'-balcony')
    assert.deepEqual(slabs.map(o=>o.position.x),axes.map(i=>i*2.55))
    for(const slab of slabs){
      assert.ok(slab.position.y===(tier==='upper'?8.69:4.69))
      assert.ok(slab.scale.z>1.7)
      const rails=facade.children.filter(o=>Math.abs(o.position.y-slab.position.y-.98)<.001&&o.scale.z>1.4&&Math.abs(o.position.x-slab.position.x)<slab.scale.x/2)
      assert.equal(rails.length,2)
    }
  }
})
test('Approach sees a single outward-facing bevel for the balcony, door and arched attic, and portico ranks have separate finishes',()=>{
  const f=front(25387237),corner=f.getObjectByName('gostiny-bevel-door-window-balcony')
  assert.ok(corner&&corner.children.some(o=>o.geometry.type==='CylinderGeometry'))
  f.position.set(-66.7,0,301.13);f.rotation.y=2.079;f.updateMatrixWorld(true)
  const eye=v.views[0].pose
  const orig=corner.getWorldPosition(new T.Vector3()),direction=corner.getWorldDirection(new T.Vector3())
  assert.ok(new T.Vector3(eye[0]-orig.x,0,eye[1]-orig.z).normalize().dot(direction)>.90)
  const shafts=f.children.filter(o=>o.name==='gostiny-portico-column')
  assert.equal(shafts.filter(o=>o.userData.porticoLimestone).length,4)
  assert.ok(f.children.some(o=>o.userData.porticoLimestone&&o.geometry.type==='LatheGeometry'))
  const wall=f.children.find(o=>o.scale.x===10.9)
  assert.ok(wall.material.color.r<shafts[0].material.color.r*.6)
})
