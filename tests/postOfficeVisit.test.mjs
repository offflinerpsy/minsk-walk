import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ground, pass, blockedSurface, surface, walkStep } from '../src/geo.js'
import { createPostOffice } from '../src/additions/post-office.js'
import visit from '../data/visit-post-office.json' with { type: 'json' }

const scene = createPostOffice()
const origin=scene.position.clone(), angle=scene.rotation.y
const world=(x,z)=>[origin.x+x*Math.cos(angle)+z*Math.sin(angle),origin.z-x*Math.sin(angle)+z*Math.cos(angle)]
const grade=(x,z)=>ground(...world(x,z))-ground(origin.x,origin.z)
scene.position.set(0,0,0); scene.rotation.y=0; scene.updateMatrixWorld(true)
const obj=(s)=>{ const m=scene.getObjectByName(s); assert.ok(m,s); return m }
const bounds=m=>new T.Box3().setFromObject(m)
const ray=new T.Raycaster(), down=new T.Vector3(0,-1,0)
function pavingY(x,z){
  ray.set(new T.Vector3(x,80,z),down)
  const hit=ray.intersectObject(obj('entry-paving'),false)[0]
  assert.ok(hit,'paving missing: '+x+','+z)
  return hit.point.y
}
test('Post office: 1,203 sill rays touch all three doors across their full widths', t=>{
  let max=0
  for(let i=1;i<4;i++){
    const door=bounds(obj('door-set-'+i))
    assert.ok(Math.abs(door.max.x-door.min.x-2.46)<1e-6)
    for(let j=0;j<=400;j++){
      const x=door.min.x+(door.max.x-door.min.x)*j/400
      max=Math.max(max,Math.abs(pavingY(x,door.max.z)-door.min.y))
    }
    for(const sign of [-1,1])for(let k=0;k<3;k++) {
      const pane=bounds(obj('door-pane-'+i+'-'+sign+'-'+k))
      assert.ok(pane.min.x>=door.min.x && pane.max.x<=door.max.x)
      assert.ok(pane.min.y>door.min.y && pane.max.y<door.max.y)
    }
  }
  assert.ok(max<0.00001,'sill gap: '+max+' m');t.diagnostic('three twin doors, 18 panes; max sill/paving gap = '+(max*1000).toFixed(7)+' mm')
})
test('Post office: 1,033 street-edge rays meet the analytic grade without an exposed lip',t=>{
  let max=0
  for(let j=0;j<=1032;j++){
    const x=-5.159+j*10.318/1032,z=1.34999
    max=Math.max(max,Math.abs(pavingY(x,z)-grade(x,z)))
  }
  assert.ok(max<0.00025,'street seam: '+max+' m');t.diagnostic('max front-edge deviation = '+(max*1000).toFixed(7)+' mm')
})
test('Post office: both paired column bases rest on buried continuous plinths',t=>{
  let minInset=Infinity,gap=0
  for(const sign of [-1,1]){
    const b=bounds(obj('column-plinth-'+sign))
    for(let i=0;i<=40;i++) for(let j=0;j<=10;j++){
      const x=b.min.x+(b.max.x-b.min.x)*i/40,z=b.min.z+(b.max.z-b.min.z)*j/10
      minInset=Math.min(minInset,grade(x,z)-b.min.y)
    }
    for(const q of [-1,1]){
      const x=sign*8.39+q*2.12
      const base=scene.children.find(c=>c.isGroup&&Math.abs(c.position.x-x)<1e-6&&Math.abs(c.position.z+.56)<1e-6)
      assert.ok(base);const ring=base.children.find(c=>c.isMesh&&c.position.y===.12)
      gap=Math.max(gap,Math.abs(bounds(ring).min.y-b.max.y))
      assert.ok(x-.742*1.36 >= b.min.x && x+.742*1.36 <= b.max.x)
    }
  }
  assert.ok(minInset>.079 && gap<1e-6);t.diagnostic('902 plinth/grade samples; min penetration='+minInset.toFixed(5)+' m; max ring gap='+gap.toFixed(7)+' m')
})
test('All six post-office poses are open exterior eye-level camera positions',()=>{
  for(const {pose:[x,z,h]} of visit.views){assert.ok(pass(x,z));assert.equal(blockedSurface(x,z),false);assert.ok(h>=1.6&&h<=1.8)}
  const path=[[-5.5,9],[-.4,4.8],[0,1.35],[0,.25]]
  for(let i=1;i<path.length;i++)for(let j=0;j<=40;j++){
    const f=j/40,a=path[i-1],b=path[i],[x,z]=world(a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1]))
    assert.ok(pass(x,z) && !blockedSurface(x,z))
  }
})

test('Visitors reach each real door from the sidewalk, but not through it, piers or plinths',t=>{
  let hits=0,opens=0
  for(const centre of [-3.22,0,3.22])for(let d=-.72;d<=.73;d+=.12){
    let [x,z]=world(centre+d,2), h=surface(x,z)
    for(let j=1;j<=80;j++){
      const [X,Z]=world(centre+d,2-j*4.12/80)
      h=walkStep(x,z,h,X,Z);assert.notEqual(h,null); x=X;z=Z;opens++
    }
    let [X,Z]=world(centre+d,-2.34);assert.equal(walkStep(x,z,h,X,Z),null);hits++
  }
  for(const x of [-8.39,-1.61,1.61,8.39]) {
    const [u,v]=world(x,1.5),[X,Z]=world(x,-1.6)
    assert.equal(walkStep(u,v,surface(u,v),X,Z),null);hits++
  }
  t.diagnostic(opens+' clear approach samples; '+hits+' rejected door, pier and plinth probes')
})
test('Lintel bears the flanking and inner upper piers across all three doors',()=>{
  const lintel=bounds(obj('entry-lintel'))
  const supports=scene.children.filter(c=>c.isMesh&&Math.abs(c.position.y-6.48)<1e-6&&Math.abs(c.position.z+1.34)<1e-6)
  assert.equal(supports.length,4)
  for(const p of supports){
    const b=bounds(p)
    assert.ok(lintel.max.y>=b.min.y)
    assert.ok(lintel.min.x<=b.min.x && lintel.max.x>=b.max.x && lintel.min.z<=b.min.z && lintel.max.z>=b.max.z)
  }
})

test('Square-side roof sign: 25 underside probes per upright hit the actual short-end roof, excluding the sign',t=>{
  const sign=obj('end-sign'),deck=obj('main-roof-deck')
  const rest=scene.children.filter(m=>m!==sign), q=new T.Vector3(), basis=new T.Vector3()
  const sample=[-.5,-.25,0,.25,.5], table=[]
  for(let i=1;i<=7;i++){
    const foot=obj('roof-sign-post-'+i)
    foot.localToWorld(basis.set(0,-.5,0)); let max=0
    for(const u of sample)for(const v of sample){
      foot.localToWorld(q.set(u,-.5,v));ray.set(q.clone().add(new T.Vector3(0,.04,0)),down)
      const hit=ray.intersectObjects(rest,true)[0]
      assert.equal(hit?.object?.name,deck.name,'unsigned roof missing at post '+i)
      max=Math.max(max,Math.abs(hit.point.y-q.y))
    }
    assert.ok(max<.000001,'post '+i+' gap '+max+' m')
    table.push('post '+i+' x='+basis.x.toFixed(5)+' z='+basis.z.toFixed(5)+' footY='+basis.y.toFixed(6)+' max|gap|='+ (max*1000).toFixed(6)+' mm (25/25)')
  }
  t.diagnostic(table.join('; '))
})

test('Avenue frontage: both wings, cornice, plinth and portal project within the complete frame in all three aspects', t=>{
  const d=visit.views[0], [x,z,h,tx,tz,th]=d.pose
  const fx=post=>origin.clone().setY(ground(origin.x,origin.z)).add(new T.Vector3(...post).applyAxisAngle(new T.Vector3(0,1,0),angle))
  // Measure the actual meshes at the front of the building, not only illustrative landmarks.
  const feature=[],a=new T.Vector3()
  scene.traverse(m=>{
    if(!m.isMesh)return
    const pos=m.geometry.attributes.position
    for(let j=0;j<pos.count;j++){
      m.localToWorld(a.fromBufferAttribute(pos,j))
      if(a.z>=-3.80&&a.z<2 && a.y>=-.76)feature.push(fx(a.toArray()))
    }
  })
  assert.ok(feature.length>10000)
  const originEye=new T.Vector3(x,surface(x,z)+h,z),target=new T.Vector3(tx,surface(tx,tz)+th,tz)
  assert.ok(pass(x,z) && !blockedSurface(x,z) && h===1.7)
  const front=new T.Vector3(0,0,-1).applyAxisAngle(new T.Vector3(0,1,0),angle)
  assert.ok(front.dot(target.clone().sub(originEye).setY(0).normalize())>.99999, 'straight, not oblique')
  for(const [W,H] of [[390,362.90625],[918,875],[1280,800]]){
    const vf=2*Math.atan(Math.tan(d.horizontalFov*Math.PI/360)/(W/H))*180/Math.PI
    const cam=new T.PerspectiveCamera(vf,W/H,.18,1370);cam.position.copy(originEye)
    cam.lookAt(target);cam.updateMatrixWorld(true)
    let l=Infinity,r=-l,hi=l,lo=-l
    for(const p of feature){const s=p.clone().project(cam),px=(s.x+1)*W/2,py=(1-s.y)*H/2
      assert.ok(s.z>0&&s.z<1);l=Math.min(l,px);r=Math.max(r,px);hi=Math.min(hi,py);lo=Math.max(lo,py)}
    assert.ok(l>W*.045 && r<W*.955 && hi>H*.20&&lo<H*.68,[l,r,hi,lo].join(','))
    t.diagnostic(W+'×'+H+': x='+l.toFixed(2)+'…'+r.toFixed(2)+'px; y='+hi.toFixed(2)+'…'+lo.toFixed(2)+'px; '+feature.length+' actual facade vertices')
  }
})
