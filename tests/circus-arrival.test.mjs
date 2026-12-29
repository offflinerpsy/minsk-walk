import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import visit from '../data/visit-circus.json' with { type: 'json' }
import { circusTrail as trail } from '../src/trail.js'
import { stageDatum, xy, porticoColumns } from '../src/circusGround.js'
import { ground, surface, pass, walkStep } from '../src/geo.js'
import { makeCircus } from '../src/additions/circus.js'
import { locations } from '../src/visitSpots.js'

function lens(pose, aspect, hfov, zoom = 1, exhibit = false) {
  const [x, z, h, X, Z, Y] = pose
  const deg = 180 / Math.PI
  let fov = exhibit ? Math.min(97, Math.max(55, 2 * Math.atan(.735 / aspect) * deg)) : aspect < 1 ? 68 : 55
  if (hfov) fov = Math.min(138, Math.max(fov, 2 * Math.atan(Math.tan(hfov / deg / 2) / aspect) * deg))
  const c = new T.PerspectiveCamera(fov, aspect, .18, 1370)
  c.zoom = zoom
  c.position.set(x, surface(x,z) + h, z)
  c.lookAt(X, surface(X,Z) + Y, Z)
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
  return c
}
const mount = makeCircus()
mount.position.y = ground(mount.position.x, mount.position.z)
mount.updateMatrixWorld(true)
function seen(c, anchor, label, depthTolerance = .55, marker = null) {
  const vector = new T.Vector3(...anchor)
  const proj = vector.clone().project(c)
  assert.ok(proj.z > -1 && proj.z < 1 && Math.abs(proj.x) < .94 && Math.abs(proj.y) < .94, label+' clipped '+proj.toArray())
  const direction = vector.clone().sub(c.position)
  const len = direction.length(), ray = new T.Raycaster(c.position, direction.normalize(), .18, len + .42)
  const hit = ray.intersectObject(mount, true)[0]
  assert.ok(hit && hit.distance > len - depthTolerance, label+' hidden '+(hit?.distance??null)+' vs '+len)
  if (marker) assert.ok(hit.object.parent.name.includes(marker), label+' попал не в '+marker)
  return proj
}
const d2 = Math.PI * -139.4 / 180
function door(lat, radial, h) {
  const [x,z] = xy(radial,-139.4)
  return [x + lat*Math.cos(d2),stageDatum+h,z - lat*Math.sin(d2)]
}

test('Arrival stays at 54.836 m on both legs, with an exterior frame on the real landing', () => {
  const s = trail.stops[2]
  assert.equal(s.index, 8)
  assert.ok(Math.abs(s.at - 54.83580745306938) < 1e-9)
  assert.deepEqual(trail.path[s.index],[693.362,306.25])
  const pose = trail.focus(s)
  assert.deepEqual(pose.slice(0,2),trail.path[7])
  assert.ok(pass(pose[0],pose[1]) && !pass(...xy(25.48,-139.4)))
  for(const dir of [-1,1]){
    for(const at of [s.at-0.12,s.at+0.12]) assert.equal(trail.advance(at,dir,.1,1).arrived===s,dir*(s.at-at)>0)
    const current=trail.trailView(s.at,dir,null,0,s)
    assert.deepEqual([current.x,current.z], trail.path[8])
    assert.deepEqual([current.viewX,current.viewZ], trail.path[7])
    assert.equal(current.viewFloor, stageDatum)
    let metres = s.at - dir * 0.93, look = trail.trailView(metres,dir,null,0,null), arrived
    for (let i=0; i<90 && !arrived; i++) {
      const step = trail.advance(metres,dir,1/30,1)
      metres = step.d
      arrived = step.arrived
      look = trail.trailView(metres,dir,look,1/30,arrived)
    }
    assert.equal(arrived,s)
    for (let i=0;i<210;i++) look=trail.trailView(s.at,dir,look,1/30,s)
    for (const n of ['viewX','viewZ','viewFloor','pitch'])
      assert.ok(Math.abs(look[n]-current[n])<1e-8,n)
    assert.ok(Math.abs(Math.sin((look.heading-current.heading)/2))<1e-8)
  }
  let [x,z]=trail.path[7]
  for(let i=1;i<=100;i++){
    const [X,Z]=trail.path[7].map((p,k)=>p+(trail.path[8][k]-p)*i/100)
    assert.equal(walkStep(x,z,stageDatum,X,Z),stageDatum)
    x=X;z=Z
  }
  for(const aspect of [390/844, 1350/875, 1280/800]){
    const c=lens(pose,aspect,s.horizontalFov)
    const anchors=[['порог слева', door(-.61,25.80,.023)],['порог справа',door(.61,25.80,.023)],['нижняя филёнка',door(.41,25.78,.64)],['верхнее обрамление',door(0,25.79,3.07)]]
    for(const [label,point] of anchors) seen(c,point,label)
  }
})

test('Approach shows separated ticket pavilion and portico on both widths; the detailed view links back',()=>{
  const s=trail.stops[0], p=trail.focus(s), q=visit.views[1]
  assert.deepEqual(p.slice(0,2),q.pose.slice(0,2))
  assert.ok(locations.circus[2].some(m=>m.to===8) && locations.circus[8].some(m=>m.to===2))
  assert.equal(q.match,'gallery/circus-kupala1.jpg')
  const A=[736.1,275.69], col=porticoColumns[2]
  for(const [pose,aspect,hfov,zoom,exhibit] of [[p,390/844,s.horizontalFov,1,false],[p,1350/875,s.horizontalFov,1,false],[p,1.6,s.horizontalFov,1,false],[q.pose,390/360,0,q.opticalZoom,true],[q.pose,895/875,0,q.opticalZoom,true]]){
    const c=lens(pose,aspect,hfov,zoom,exhibit)
    const a=seen(c,[A[0],ground(...A)+2.0,A[1]],'касса')
    const b=seen(c,[col[0],stageDatum+2.2,col[1]],'край колоннады', .93, '1147371546')
    assert.ok(Math.abs(a.x-b.x)>.38,'павильон не разделён визуально')
  }
})

test('Eastern schematic remains an offline locator and its restricted visual sources are explicit external links',()=>{
  const view=visit.views[6], photo=visit.photos.find(p=>p.photo===view.match)
  assert.equal(photo.kind,'locator')
  assert.equal(view.kind,'locator')
  assert.deepEqual(view.fieldLinks,photo.fieldLinks)
  assert.ok(view.fieldLinks.every(a=>a.label.includes('нужна сеть')))
  assert.match(view.fieldLinks[0].url,/^https:\/\/www\.riko\.si\//)
  assert.match(view.fieldLinks[1].url,/aOnGLDloy5g&t=350s$/)
  assert.equal(locations.circus[7][0].to,11)
  assert.ok(pass(view.pose[0],view.pose[1]))
})
