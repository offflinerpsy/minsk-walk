import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { landmark } from '../src/landmarks.js'
import { pass, ground, blockedSurface } from '../src/geo.js'
import { roadHeight } from '../src/curbs.js'
import { stillLens } from '../src/visitSpots.js'
import { visitFor } from '../src/visitData.js'
const m=landmark('mary'), v=visitFor('mary')
m.updateMatrixWorld(true)
const ray=(x,y)=>new T.Raycaster(new T.Vector3(x-.55,y,33),new T.Vector3(0,0,-1)).intersectObject(m)[0]
test('Mary has a real doorway setback and a capped, non-enterable threshold',()=>{
  const leaf=ray(.36,2.4), rim=ray(1.31,2.4),wall=ray(2.48,2.4)
  assert(leaf&&rim&&wall)
  // Only the rear metal leaf (or its grille) should intercept this sightline.
  assert(leaf.point.z<20.75 && leaf.point.z>20.4,leaf.point.z)
  // Stone surrounds and the freestanding iron fence read in front of the leaf.
  assert(rim.point.z-leaf.point.z>.80)
  assert(wall.point.z-leaf.point.z>.80)
  assert(v.views.every(p=>!p.interior))
})
test('Mary cameras occupy exterior space; approach and paired towers are seen from street eye level',()=>{
  for(const {pose:[x,z,h]} of v.views){
    assert(pass(x,z)&&!blockedSurface(x,z))
    assert(h>1 && h<22)
  }
  for(const i of [1,2,3]){
    const [x,z,h]=v.views[i].pose
    assert(Math.abs(ground(x,z)+h-roadHeight(x,z)-1.70)<.006)
  }
})
test('Both sacred and civic landmarks fit the plaza frame, in their photographed left/right order',()=>{
  const cam=stillLens(v.views[0].pose)
  const proj=(x,z,abs)=>new T.Vector3(x,ground(x,z)+abs,z).project(cam)
  const hall=proj(-58.54,382.75,27), church=proj(-140.6,421.6,27)
  for(const p of [hall,church]) assert(Math.abs(p.x)<.97 && Math.abs(p.y)<.96 && p.z>0 && p.z<1)
  assert(hall.x+.15<church.x)
})
test('Mary geometry: two equal dark cap peaks and a lower central pediment, not the Holy Spirit roof',()=>{
  const extent =new T.Box3().setFromObject(m).max.y
  assert(extent>36&&extent<37)
  const top=(x,z)=>new T.Raycaster(new T.Vector3(x-.55,45,z),new T.Vector3(0,-1,0)).intersectObject(m)[0].point.y
  const a=top(-8.68,14.62),b=top(8.68,14.62),c=top(0,16.32)
  assert(Math.abs(a-b)<.02 && a-c>6 && c>27)
})

test('Both entrance posts bear across their entire foot on triangulated paving without narrowing the stairs',()=>{
  // Identical transform to the cathedral placement in blocks.js. Sample the
  // bottom corners as well as the entire footprint; do not test the origin.
  const church=landmark('mary',30.78,46.2), x=-153.85,z=431.99
  church.rotation.y=2.23322;church.position.set(x,ground(x,z),z);church.updateMatrixWorld(true)
  for(const id of ['mary-fence-left','mary-fence-right']){
    const post=church.getObjectByName(id);assert(post)
    for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
      const q=post.localToWorld(new T.Vector3(i/8-.5,-.5,j/8-.5))
      const gap=q.y-roadHeight(q.x,q.z)
      assert(gap<0 && gap>-.09,`${id}: ${gap} m relative to pavement`)
    }
    const inner=Math.abs(post.parent.position.x+post.position.x)-post.scale.x/2
    assert(inner>2.87/2,'footprint intrudes into 2.87 m entrance stair')
    assert(Math.abs(post.position.y+post.scale.y/2-2.675)<1e-6)
  }
})
test('Mary belfries have open sills and returned projecting corners, not a continuous square roof slab',()=>{
  for(const s of [-1,1]){
    const x0=s*8.68-.55,z0=14.62
    for(const [y,top,w] of [[19.06,24.95,4.83],[24.97,29.95,3.81]]){
      const at = y+.14*(top-y)+.35
      for(const dx of [-.36,0,.36]){
        const r=new T.Raycaster(new T.Vector3(x0+dx,at,z0+w/2+.35),new T.Vector3(0,0,-1),0,.65)
        assert.equal(r.intersectObject(m).length,0,'no grille across belfry opening at sill')
      }
      const through=new T.Raycaster(new T.Vector3(x0+.29,at,z0+w/2+.02),new T.Vector3(0,0,-1),0,w+.10)
      assert.equal(through.intersectObject(m).length,0,'lining must not close far arch')
      const hit=(dx,dz)=>new T.Raycaster(new T.Vector3(x0+dx,top+.10,z0+dz),new T.Vector3(0,-1,0),0,.25).intersectObject(m).length
      const beyond=w/2+.52
      assert(hit(beyond,beyond),'projecting two-sided corner moulding')
      assert.equal(hit(0,beyond),0,'midspan should be set back from corner')
    }
  }
})
