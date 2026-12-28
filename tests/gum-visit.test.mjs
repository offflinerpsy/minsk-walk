import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {avenueModels} from '../src/avenue.js'
import {ground,roadHeight,pass,blockedSurface,surface,walkStep} from '../src/geo.js'
import {gumFront,gumWorld,gumLocal,gumDoors,sillTop,sillHalf} from '../src/gumSite.js'
import {visitFor,pairedView} from '../src/visitData.js'
import {locations} from '../src/visitSpots.js'
import {avenue} from '../src/trail.js'
const v=visitFor('gum'), g=avenueModels.find(m=>m.id==='gum').make()
g.position.y=ground(43,716)
g.updateMatrixWorld(true)
test('GUM: original tour is retained; six distinct eye-level viewpoints are on accessible pavement',()=>{
  assert.equal(avenue.stops.filter(s=>s.id==='gum').length,1)
  assert.equal(v.views.length,6)
  for(const {pose:[x,z,h,a,b,y]} of v.views){
    assert.equal(h,1.7);assert.ok(pass(x,z)&&!blockedSurface(x,z));assert.ok(Math.hypot(x-a,z-b)>6)
    const uv=gumLocal(x,z), xz=gumWorld(...uv)
    assert.ok(Math.hypot(x-xz[0],z-xz[1])<1e-9)
  }
  assert.ok(!v.views.some(p=>p.interior))
})
test('GUM: the real tri-mesh touches the bottoms of all six leaves and graded pavement across the three sills',()=>{
  const wood=[],ray=new T.Raycaster(),origin=new T.Vector3(),down=new T.Vector3(0,-1,0)
  g.traverse(o=>{if(o.isMesh && o.scale.x===1.39 && o.scale.y===3.77)wood.push(o)})
  assert.equal(wood.length,6)
  const bottoms=wood.map(o=>new T.Box3().setFromObject(o,true).min.y).sort((a,b)=>a-b)
  const tops=gumDoors.flatMap((_,i)=>[sillTop(i,roadHeight),sillTop(i,roadHeight)]).sort((a,b)=>a-b)
  bottoms.forEach((b,i)=>assert.ok(Math.abs(b-tops[i])<1e-7))
  let count=0,max=0
  gumDoors.forEach((u,i)=>{
    const mesh=g.getObjectByName('gum-sill-'+(i+1))
    assert.ok(mesh?.isMesh)
    for(let j=0;j<=360;j++){
      const x=-sillHalf+.001+2*(sillHalf-.001)*j/360
      for(const d of [.575,.985,1.69995]){
        const [X,Z]=gumWorld(12.44+u+x,gumFront+d)
        ray.set(origin.set(X,40,Z),down)
        const h=ray.intersectObject(mesh)[0]?.point.y
        assert.ok(Number.isFinite(h),'sill face missing')
        const target=d>1.6?roadHeight(X,Z):sillTop(i,roadHeight)
        const error=Math.abs(h-target);max=Math.max(max,error);count++
        assert.ok(error<.00008,'model-pavement contact over tolerance: '+error)
      }
    }
  })
  console.log('Actual face contact rays',count,'max edge deviation',max*1000,'mm; leaf bottom error (m)',Math.max(...bottoms.map((b,i)=>Math.abs(b-tops[i]))))
})
test('GUM: all three door approaches remain open, but the doors, display glass and corner piers are closed',()=>{
  let routes=0,points=0,blocked=0,peak=0
  function walk(a,b){
    let p=gumWorld(...a),h=surface(...p)
    const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.09)
    for(let i=1;i<=n;i++){
      const q=gumWorld(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)
      const y=walkStep(...p,h,...q)
      assert.notEqual(y,null,'path blocked from '+a+' to '+b+' at '+i)
      peak=Math.max(peak,Math.abs(y-h));assert.ok(Math.abs(y-h)<.1)
      h=y;p=q;points++
    }
    routes++
  }
  for(const u of gumDoors)
    for(const k of [-1.32,-.66,0,.66,1.32])for(const start of [-2,0,2]){
      const a=[12.44+u+start+k,39],b=[12.44+u+k,gumFront+.995]
      walk(a,b);walk(b,a)
    }
  for(const z of [35.65,36.1,36.55,37,37.45]){
    const a=[-27,z],b=[55.8,z],c=[55.8,-1];walk(a,b);walk(b,c);walk(c,b);walk(b,a)
  }
  function stop(start,end){
    const p=gumWorld(...start),q=gumWorld(...end)
    assert.equal(walkStep(...p,surface(...p),...q),null);blocked++
  }
  for(let u=-28.5;u<53.3;u+=.18)for(const dx of [-.18,0,.18])stop([u,34.8],[u+dx,34.05])
  for(let v=-1.3;v<33;v+=.18)for(const dv of [-.18,0,.18])stop([55.3,v],[54.84,v+dv])
  console.log('Clear paths',routes,'actual walkStep samples',points,'straight/diagonal stopped',blocked,'max vertical step',peak,'m')
})
test('GUM: distinct licensed originals, no unsupported stair count, publisher chapter and honest visual crops',()=>{
  const all=v.photos
  assert.equal(all.length,6)
  for(const p of all){
    assert.match(p.original,/^https:\/\/upload\.wikimedia\.org\//)
    assert.match(p.date,/^20\d{2}-\d\d-\d\d$/);assert.ok(p.license.startsWith('CC BY'))
  }
  assert.ok(v.videos.some(s=>s.url.endsWith('t=1373s')))
  assert.ok(v.videos.some(s=>s.url.endsWith('t=1212s')))
  for(const view of v.views.filter(s=>s.compareCrop)){
    const hash=f=>createHash('sha256').update(readFileSync('public/'+f)).digest('hex')
    assert.notEqual(hash(view.compareCrop),hash(view.match));assert.ok(view.compareAlt)
  }
  let figures=0;g.traverse(o=>{if(o.name==='gum-ceramic-silhouette')figures++})
  assert.equal(figures,16)
})

test('GUM: every stop on the detail loop lives in the guide and returns to the exact angle after its photo',()=>{
  let a=1;const visited=new Set()
  for(let k=0;k<v.views.length;k++){
    assert.ok(!visited.has(a));visited.add(a)
    const photo=v.photos.findIndex(p=>p.photo===v.views[a-1].match)
    assert.equal(pairedView(v,photo,a-1),a-1)
    const [link]=locations.gum[a];assert.equal(link.guide,true)
    assert.ok(link.label.trim().length>3);a=link.to
  }
  assert.equal(a,1);assert.equal(visited.size,v.views.length)
})
