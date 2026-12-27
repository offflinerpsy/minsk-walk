import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { promenade, spill, deckSpill } from '../src/leafLight.js'
import { city, pass, inRiver } from '../src/geo.js'
import walk from '../data/old-town-walk.json' with { type: 'json' }

function distance(x, z, [a, b], [c, d]) {
  const dx = c - a,
    dz = d - b,
    t = Math.min(1, Math.max(0, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - a - t * dx, z - b - t * dz)
}
test('Approximate promenade lamps leave the old-town walking corridor clear', () => {
  assert.ok(promenade.length > 0 && promenade.length <= 90)
  const existing = [...city.lamps]
  for (const p of promenade) {
    const [x, z] = p
    assert.ok(pass(x, z) && !inRiver(x, z), 'pole on water or inside building at ' + p)
    for (let i = 1; i < walk.path.length; i++)
      assert.ok(distance(x, z, walk.path[i - 1], walk.path[i]) >= 1.6, 'pole near walking path at ' + p)
    for (const [a, b] of existing) assert.ok(Math.hypot(x - a, z - b) >= 10, 'duplicate lamp at ' + p)
    existing.push(p)
  }
})
test('Architectural pools fit the existing 512px light texture padding', () => {
  assert.equal(spill.length, 20)
  for (const [x, z, r, brightness] of spill) {
    assert.ok(!inRiver(x, z))
    assert.ok(r * 2 <= 18 && r > 0 && brightness > 0 && brightness < 1)
  }
})
test('Deck lighting shares day/night and map position with the shore, without additional meshes', () => {
  const deck = new T.Group(),
    material = new T.MeshLambertMaterial()
  deck.add(new T.Mesh(new T.BoxGeometry(), material))
  const wash = { map: new T.Texture(), night: { value: 0 }, anchor: new T.Vector2() }
  const result = deckSpill(deck, wash)
  assert.equal(result.children.length, 1)
  assert.equal(result.children[0].material, material)
  const shader = {
    vertexShader: T.ShaderLib.lambert.vertexShader,
    fragmentShader: T.ShaderLib.lambert.fragmentShader,
    uniforms: {},
  }
  material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.lanternMap.value, wash.map)
  wash.night.value = 0.83
  wash.anchor.set(-80, 320)
  assert.equal(shader.uniforms.lanternLevel.value, 0.83)
  assert.equal(shader.uniforms.lanternCentre.value.y, 320)
  assert.ok(shader.vertexShader.includes('deck=(modelMatrix*segment)'))
  assert.ok(shader.fragmentShader.includes('totalEmissiveRadiance+='))
})
