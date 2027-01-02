import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import shell from '../data/city-shell.json' with {type:'json'}
import {walls,shellGeometry} from '../tools/network/virtual-3d-cells.js'
import {display16} from '../tools/network/display16.js'

const shots=[
  [35,-9001.842,-1265.816,1.64,-8999.592,-1270.281,1.53],
  [36,-8997.959,-1265.257,1.64,-8995.709,-1269.722,1.53],
  [37,-8992.571,-1264.481,1.64,-8991.826,-1269.163,1.53]
]
const point=(x,z,h)=>new T.Vector3(x,ground(x,z)+h,z)

test('retail rays pass the actual sash, preserve left/right parallax and intersect three consecutive display sections',()=>{
  const shop=Object.values(shell.tiles).flat().find(row=>row[0]===761421092)
  const geometry=shellGeometry([shop]),material=walls()
  const mesh=new T.Mesh(geometry,material)
  const layouts=new Set()
  for(const [column,x,z,h,X,Z,H] of shots){
    const eye=point(x,z,h),target=point(X,Z,H)
    const ray=new T.Raycaster(eye,target.clone().sub(eye).normalize())
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit&&hit.face.normal.dot(ray.ray.direction)<-.8)
    assert.equal(geometry.attributes.districtDetail.getX(hit.face.a),10)
    assert.equal(Math.floor(hit.uv.x),column)
    assert.ok(Math.abs(hit.point.distanceTo(target))<.009)
    const wall=hit.face.normal,along=new T.Vector3(wall.z,0,-wall.x)
    const p=hit.uv.x-column-.5,y=hit.uv.y%1-.5
    const positions=[]
    for(const offset of [-.48,.48]){
      const delta=eye.clone().addScaledVector(along,offset).sub(hit.point)
      const slope=-delta.dot(along)/delta.dot(wall)/3.94
      const rear=p+.23*slope
      assert.ok(Math.abs(rear)>.02&&Math.abs(rear)<.449)
      assert.ok(Math.abs(y+.23*delta.y/delta.dot(wall)/3.15)<.15)
      const depths=[.414,.98,1.35]
      positions.push(depths.map(depth=>rear+depth*slope))
      assert.ok(positions.at(-1).every(v=>Math.abs(v)<.36))
    }
    const shift=positions[0].map((v,i)=>v-positions[1][i])
    assert.ok(shift[0]>0&&shift[2]>shift[1]&&shift[1]>shift[0])
    layouts.add(column%3)
  }
  assert.equal(layouts.size,3)
  geometry.dispose()
  material.dispose()
})

test('only the retail branch receives the analytic goods, shelf edges and local lighting',()=>{
  const mat=walls(),s={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,
    fragmentShader:T.ShaderLib.lambert.fragmentShader}
  mat.onBeforeCompile(s)
  assert.equal(s.fragmentShader.split(display16).length,2)
  const start=s.fragmentShader.indexOf(display16)
  assert.ok(s.fragmentShader.slice(0,start).trim().endsWith('if(shop14){'))
  assert.ok(s.fragmentShader.slice(start+display16.length).trim().startsWith('}else{'))
  for(const word of ['mod(bayNumber,3.)','normal16','foil16','linen16','lip16','boardFace16'])
    assert.ok(display16.includes(word))
  assert.doesNotMatch(display16,/sampler|texture\s*\(|\bfor\s*\(|\bwhile\s*\(/)
  assert.doesNotMatch(s.fragmentShader,/pack14|lot14|column14/)
  assert.deepEqual(Object.keys(s.uniforms),['dusk'])
  mat.dispose()
})
