import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city,pass,ground,inside,walkStep} from '../src/geo.js'
import {victoryRim as route} from '../src/trail.js'
import {visitFor} from '../src/visitData.js'
import {squares} from '../src/squares.js'
const v=visitFor('victory')
// Distance to each imported carriageway's center line minus its modeled half-width.
function edge(x,z,line,width) {
  let best=Infinity
  for(let k=2;k<line.length;k+=2) {
    const a=line[k-2],b=line[k-1],dx=line[k]-a,dz=line[k+1]-b
    const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    best=Math.min(best,Math.hypot(x-a-t*dx,z-b-t*dz)-width/2)
  }return best
}
test('Continuous walk uses only a mapped outer footway in both directions; island cameras are never waypoints',()=>{
  const roads=city.roads.filter(r=>r[3].some((x,i)=>i%2===0&&Math.abs(x-1188)<110&&Math.abs(r[3][i+1]+186)<100))
  const way=roads.find(r=>r[0]===0 && route.path.every(([a,b])=>r[3].some((x,i)=>!(i%2)&&x===a&&r[3][i+1]===b)))
  assert(way)
  let min=Infinity,maxstep=0,n=0
  for(const sign of [1,-1]){
    let prev=null
    for(let i=0;i<=Math.ceil(route.length*10);i++) {
      const d=sign===1?Math.min(i/10,route.length):Math.max(0,route.length-i/10)
      const {x,z,floor}=route.trailView(d,sign,null,0)
      assert(pass(x,z)&&!route.below(d)&&edge(x,z,way[3],0)<.00001)
      for(const r of roads) if(r[0]>0)min=Math.min(min,edge(x,z,r[3],r[1]))
      if(prev){assert.notEqual(walkStep(...prev,x,z),null);maxstep=Math.max(maxstep,Math.abs(floor-prev[2]))}
      prev=[x,z,floor];n++
    }
  }assert(min>5);assert(maxstep<.04)
  console.log('Victory rim: length %s m; %s samples; min clearance %s m; max vertical step %s m',route.length.toFixed(3),n,min.toFixed(3),maxstep.toFixed(4))
})
test('Island viewpoints are stationary, outdoors and on mapped pedestrian paving',()=>{
 for(const i of [2,3]){
   const [x,z]=v.views[i].pose
   assert(pass(x,z)&&city.paved.some(p=>inside(x,z,p[0])&&!p.slice(1).some(h=>inside(x,z,h))),v.views[i].title)
 }
 assert(v.views.every(v=>!v.interior));assert.equal(route.stops.length,2)
})
test('Measured model geometry: four independently facing raised casts, granite shaft, 38m order of magnitude',()=>{
 const g=squares.find(p=>p.id==='victory').make()
 for(let i=0;i<4;i++){
   const cast=g.getObjectByName('victory-cast-'+i);assert(cast)
   assert(Math.abs(cast.parent.rotation.y-Math.PI*i/2)<.001)
   const b=new T.Box3().setFromBufferAttribute(cast.geometry.attributes.position)
   assert(b.max.z>.20 && b.max.z<.40 && b.max.x-b.min.x>4.7)
 }
 assert(Math.abs(new T.Box3().setFromObject(g).max.y-38)<1)
})
test('Mapped 176 m TV mast is open lattice rather than a city-block extrusion',async()=>{
 const {victorySkyline}=await import('../src/victorySkyline.js')
 const tower=victorySkyline([null,null,176])
 const size=new T.Box3().setFromObject(tower)
 assert(Math.abs(size.max.y-176)<.1)
 assert(size.max.x-size.min.x<32 && tower.children.length>120)
 for(const element of tower.children){
  const b=new T.Box3().setFromObject(element),s=b.getSize(new T.Vector3())
  assert(Number.isFinite(s.length()) && s.y<24)
 }
})

test('Relief has four independent depth profiles and a raised central arm on the viewed panel', async()=>{
 const {reliefDepth:z}=await import('../src/victoryRelief.js')
 const profiles=new Set()
 for(let face=0;face<4;face++){
   let tiers=new Set(), cells=[]
   for(let y=-1.55;y<=1.55;y+=.05)for(let x=-2.35;x<=2.35;x+=.05){
     const depth=z(face,x,y);assert(depth>=0&&depth<.40)
     tiers.add(Math.floor(depth/.045));cells.push(Math.round(depth*100))
   }
   assert(tiers.size>=7);profiles.add(cells.join(','))
 }
 assert.equal(profiles.size,4)
 assert(z(0,-.64,1.27)>.22) // raised forearm / hand, above the central head
 assert(z(0,-.25,.91)<.01) // daylight notch between the head and the raised arm
 assert(z(0,-.08,.69)>.22)
})

test('only view 4 marks its original wide photo; detail is an explicit online link, not an embedded crop', () => {
  const marked = v.views.filter(s => s.originalDetail?.locator)
  assert.equal(marked.length, 1)
  const view = v.views[3];assert.equal(marked[0],view)
  assert.equal(view.match,'gallery/victory-front.jpg')
  assert.deepEqual(view.originalDetail.locator,{size:[960,720],rect:[528,434,67,40],description:'Юго-западная грань: рамка отмечает плиту между гербом и наклонным основанием с мечом и лавровой ветвью.'})
  assert.match(view.originalDetail.label,/нужен интернет/)
  assert.equal(view.originalDetail.url,'https://www.nemiga.info/karta-minska/victory-square/bembel.htm')
})


test('the viewed relief has a crest above, a blade and laurel on the inclined front, and four off-axis wreaths',()=>{
  const g=squares.find(p=>p.id==='victory').make(), at=n=>{const e=g.getObjectByName(n);assert.ok(e,n);return e}
  const [cast,crest,apron,motif]=['victory-cast-0','victory-front-crest','victory-inclined-foot','victory-sword-and-laurel'].map(at)
  assert(crest.position.y-1.34>cast.position.y+1.59)
  assert(motif.position.z>cast.position.z && motif.position.y<cast.position.y-1.59)
  assert(apron.geometry.parameters.radiusBottom>apron.geometry.parameters.radiusTop)
  assert(Math.abs(motif.position.x)<.001 && motif.rotation.x<-.5)
  assert.equal(at('victory-sword').parent,motif);assert.equal(at('victory-branch').parent,motif)
  assert(motif.children.filter(c=>c.name==='victory-laurel-leaf').length>=6)
  const wreaths=g.children.filter(c=>c.name==='victory-perimeter-wreath')
  assert.equal(wreaths.length,4);assert(wreaths.every(w=>Math.abs(w.position.x)>5 && Math.abs(w.position.z)>5))
  let rings=0;g.traverse(e=>{if(e.geometry?.type==='TorusGeometry'){rings++;assert(wreaths.includes(e.parent))}});assert.equal(rings,4)
  assert.equal(v.views[3].title,'Горельеф «9 мая 1945 г.»')
  for(const view of v.views.slice(2,4)) assert.doesNotMatch(JSON.stringify(view),/над венком|под венком/i)
})
