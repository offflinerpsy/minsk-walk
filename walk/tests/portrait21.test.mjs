import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { portrait } from '../src/lifeModels.js'
import { tailored } from '../src/lifeTailoring.js'

test('Eyes or lenses remain exposed from street level through a slight head turn', () => {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
  for (let style = 0; style < 6; style++) {
    const g = tailored(portrait(style), 16)
    assert.ok(g.index.count / 3 <= 2450)
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    const mesh = new T.Mesh(g, material)
    for (const side of [-1, 1]) for (const yaw of [-.3, 0, .3]) {
      const direction = new T.Vector3(Math.sin(yaw), -.04, -Math.cos(yaw)).normalize()
      const origin = new T.Vector3(side*.033, .107, style===2 ? .144 : .126)
      const ray = new T.Raycaster(origin.addScaledVector(direction, -1), direction)
      const hit = ray.intersectObject(mesh)[0]
      const color = new T.Color().fromBufferAttribute(g.attributes.color, hit.face.a)
      if (style === 2) assert.ok(color.b > color.r, 'lens')
      else assert.equal(color.getHex(), 0x302325, 'pupil on style ' + style)
    }
    g.dispose()
  }
  material.dispose()
})
