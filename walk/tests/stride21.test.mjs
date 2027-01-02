import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { city } from '../src/geo.js'
import { addLife, pelvis, stepPose } from '../src/life.js'
import { seatFoot } from '../src/stride21.js'
import { hand, shoe } from '../src/lifeModels.js'
import { tailored } from '../src/lifeTailoring.js'

function close(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`)
}

test('Crossfall gives each foot its own contact plane without shortening the swing', () => {
  const u = .6, v = .8, clearance = .025
  for (const scale of [.84, 1.12]) for (const grade of [-.11, .09]) {
    const ground = (x,z) => 7 + grade*(u*x + v*z) + .08*(v*x - u*z)
    for (const runner of [false, true]) for (let frame = 0; frame < 32; frame++) {
      const cycle = frame/32, base = ground(0,0) + clearance
      const hip = base + scale*pelvis(cycle,runner,1)
      for (const side of [-1,1]) {
        const leg = stepPose(cycle + (side > 0 ? 0 : .5), grade, {}, runner)
        const x = scale*(u*leg.z + v*side*.083), z = scale*(v*leg.z - u*side*.083)
        const lift = leg.h - .083 - grade*leg.z
        assert.equal(seatFoot(leg,ground,hip,x,z,u,v,scale,grade), true)
        close(leg.lift, lift)
        close(leg.support, ground(x,z) + clearance)
        close(leg.slope, grade)
        const ankle = base + scale*leg.h
        close(ankle, hip - scale*leg.length*(Math.cos(leg.upper)+Math.cos(leg.lower)))
        close(leg.z, -leg.length*(Math.sin(leg.upper)+Math.sin(leg.lower)))
        if (lift < 1e-8) {
          for (const f of [-.072,.164]) {
            const dz = scale*(f*Math.cos(leg.foot) - .083*Math.sin(leg.foot))
            const y = ankle - scale*(.083*Math.cos(leg.foot) + f*Math.sin(leg.foot))
            close(y, ground(x+u*dz,z+v*dz) + clearance)
          }
        }
      }
    }
  }
})

test('A steep pitch, broken surface or unreachable plane preserves the analytic pose', () => {
  const hip = .025 + pelvis(.25,false,1)
  const leg = stepPose(.25)
  for (const ground of [(_x,z) => .3*z, (_x,z) => Math.abs(z) < .01 ? .02 : 0, () => .075]) {
    const before = {...leg}
    assert.equal(seatFoot(leg,ground,hip,0,0,0,1,1,0), false)
    assert.deepEqual(leg,before)
  }
})

test('Foreground walkers plant both shoes on a banked pavement and keep ankles and wrists joined', () => {
  const ground = (x,z) => .085*(x-56) - .046*(z-751)
  const scene = new T.Scene(), tick = addLife(scene,city,ground)
  const camera = new T.OrthographicCamera(-5,5,5,-5,.1,50)
  camera.position.set(54,9,753)
  camera.lookAt(54,0,752.99)
  const at = (name,i) => {
    const mesh = scene.getObjectByName(name)
    assert.ok(i < mesh.count)
    const matrix = new T.Matrix4()
    mesh.getMatrixAt(i,matrix)
    return (y=0,z=0) => new T.Vector3(0,y,z).applyMatrix4(matrix)
  }
  const contacts = [0,0]
  for (let frame=0; frame<24; frame++) {
    tick(4.2-frame/24,camera)
    for (let i=0; i<4; i++) {
      const foot = at('Shoes',i)
      assert.ok(foot().distanceTo(at('Calves',i)(-.394)) < .0001)
      assert.ok(at('Hands',i)().distanceTo(at('Forearms',i)(-.241)) < .0001)
      const gaps = [-.072,.164].map(z => {
        const p = foot(-.083,z)
        return p.y - ground(p.x,p.z) - .025
      })
      if (gaps.every(d => Math.abs(d)<.0001)) contacts[i%2]++
    }
  }
  for (const count of contacts) assert.ok(count > 12 && count < 40, 'expected stance and swing on each side')
})

test('Hand and shoe meshes retain individual digits, a flat tread and raised toe', () => {
  const tips = new Map()
  const [,boot] = [hand,shoe].map(make => {
    const geometry = tailored(make)
    for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
    const vertices = Array.from({length:geometry.attributes.position.count}, (_,i) =>
      new T.Vector3().fromBufferAttribute(geometry.attributes.position,i))
    const indices = geometry.index.array
    for (let i=0;i<indices.length;i+=3) {
      const triangle = new T.Triangle(vertices[indices[i]],vertices[indices[i+1]],vertices[indices[i+2]])
      assert.ok(triangle.getArea() > 1e-10)
      // Planar end caps below the palm are the tips of the digits.
      const {a,b,c} = triangle
      if (make === hand && a.y < -.1 && a.y === b.y && a.y === c.y) {
        const cap = tips.get(a.y) ?? new T.Box3()
        cap.expandByPoint(a).expandByPoint(b).expandByPoint(c)
        tips.set(a.y,cap)
      }
    }
    return vertices
  })
  const digits = [...tips.values()].sort((a,b) => a.min.z - b.min.z)
  assert.equal(digits.length,5)
  for (let i=1;i<digits.length;i++) assert.ok(digits[i].min.z > digits[i-1].max.z)
  assert.ok(digits[2].min.y < -.14 && digits[4].min.y > -.11)
  const sole = boot.filter(p => Math.abs(p.y+.083)<1e-6)
  close(Math.min(...sole.map(p=>p.z)), -.072, 1e-6)
  close(Math.max(...sole.map(p=>p.z)), .165, 1e-6)
  assert.ok(boot.every(p => p.y >= -.083001))
  assert.ok(boot.some(p => p.z>.18 && p.y>-.074))
})

test('The phone retains its grip through a stride with fingers clear of the rear camera',()=>{
 const scene=new T.Scene(),tick=addLife(scene,city,()=>0)
 const camera=new T.OrthographicCamera(-10,10,10,-10,.1,40)
 camera.position.set(46,11,770)
 camera.lookAt(46,0,769.9)
 const byName=name=>scene.getObjectByName(name)
 const grip=byName('Phone grips'),device=byName('Phones'),wrists=byName('Forearms')
 const pos=grip.geometry.attributes.position
 const visible=new Set()
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  assert.ok(Number.isFinite(x+y+z))
  assert.ok(!(z>.0065 && x>.01 && x<.032 && y>.039 && y<.065))
  if(x<-.018 && z>.012)visible.add(Math.round(y*50))
 }
 assert.ok(visible.size>=4)
 const m=new T.Matrix4(),p=new T.Matrix4()
 for(const time of [3.7,4,4.2,4.65,5]){
   tick(time,camera)
   assert.ok(grip.count>0)
   assert.equal(grip.count,device.count)
   assert.equal(grip.count+byName('Hands').count,wrists.count)
   for(let i=0;i<grip.count;i++){
     grip.getMatrixAt(i,m);device.getMatrixAt(i,p)
     assert.ok(m.equals(p))
     const origin=new T.Vector3(.0224,-.1167,-.022).applyMatrix4(m)
     let gap=Infinity
     for(let j=0;j<wrists.count;j++){
       wrists.getMatrixAt(j,p)
       gap=Math.min(gap,origin.distanceTo(new T.Vector3(0,-.241,0).applyMatrix4(p)))
     }
     assert.ok(gap<.001)
   }
 }
})
