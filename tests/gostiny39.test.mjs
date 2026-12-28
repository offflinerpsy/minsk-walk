import test from 'node:test'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import * as T from 'three'
import {visitFor} from '../src/visitData.js'
import {city, surface, ground, R, samples, pass, inside, blockedSurface} from '../src/geo.js'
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

test('Portico: four complete base footprints bear on two distinct plinths with no lintel closing the stair',()=>{
  const g=front(25387237);g.updateMatrixWorld(true)
  const tagged=n=>g.children.filter(o=>o.name===n)
  const plinths=tagged('gostiny-pair-plinth'), bases=tagged('gostiny-column-base')
  assert.equal(plinths.length,2); assert.equal(bases.length,4)
  const down=new T.Vector3(0,-1,0)
  for(const base of bases){
    const b=new T.Box3().setFromObject(base)
    for(const dx of [-.545,0,.545])for(const dz of [-.545,0,.545]){
      const ray=new T.Raycaster(new T.Vector3(base.position.x+dx,b.min.y+.01,base.position.z+dz),down)
      const hit=ray.intersectObjects(plinths,false)[0]
      assert.ok(hit&&Math.abs(hit.point.y-b.min.y)<.00001,'plinth must meet every tested base corner')
    }
  }
  assert.ok(plinths.every(o=>{const bounds=new T.Box3().setFromObject(o);return bounds.max.x<-1.25||bounds.min.x>1.25}),'central passage stays open')
})

test('Portico: eight solid consecutive treads and terrain-following toes across all three front edges',()=>{
  const g=front(25387237), down=new T.Vector3(0,-1,0)
  const toes=g.children.filter(o=>['gostiny-pair-plinth','gostiny-stair-tread'].includes(o.name))
  const stairs=toes.filter(o=>o.name==='gostiny-stair-tread')
  assert.equal(stairs.length,8);g.updateMatrixWorld(true)
  const bs=stairs.map(o=>new T.Box3().setFromObject(o))
  for(let i=1;i<bs.length;i++){assert.ok(Math.abs(bs[i].max.z-bs[i-1].min.z)<1e-5);assert.ok(Math.abs(bs[i].max.y-bs[i-1].max.y-.18)<1e-5)}
  assert.ok(bs.at(-1).min.z<=1.97,'top landing meets recessed door')
  // Derive actual triangle surface (not bilinear interpolation) using barycentric interpolation
  // on the same height raster and diagonal used by landscape.js.
  const building=city.buildings.find(b=>b[0]===25387237)
  const baseY=surface(building.cx,building.cz),c=Math.cos(2.079),s=Math.sin(2.079)
  const world=(x,z)=>[-66.70+c*x+s*z,301.13-s*x+c*z]
  const step=2*R/(samples-1), y=(x,z)=>{
    const ax=Math.floor((x+R)/step)*step-R,bz=Math.floor((z+R)/step)*step-R,u=(x-ax)/step,v=(z-bz)/step
    const [A,B,C,D]=[[0,0],[1,0],[0,1],[1,1]].map(([i,j])=>ground(ax+i*step,bz+j*step))
    return (u+v<=1?A*(1-u-v)+B*u+C*v:B*(1-v)+C*(1-u)+D*(u+v-1))-baseY
  }
  for(const solid of toes){
    const b=new T.Box3().setFromObject(solid);solid.material=solid.material.clone();solid.material.side=T.DoubleSide
    for(let k=0;k<=40;k++)for(const z of [b.min.z+.002,(b.min.z+b.max.z)/2,b.max.z-.002]){
      const x=T.MathUtils.lerp(b.min.x+.002,b.max.x-.002,k/40)
      const h=y(...world(x,z)),hits=new T.Raycaster(new T.Vector3(x,4,z),down).intersectObject(solid)
      assert.ok(hits.at(-1)?.point.y < h-.03,'stone must extend through mesh at every sample')
      assert.ok(hits[0]?.point.y>h,'stone emerges from terrain')
    }
  }
})
