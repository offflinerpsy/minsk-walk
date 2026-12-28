import test from 'node:test'
import assert from 'node:assert/strict'
import { visits, pairedView, visitFor } from '../src/visitData.js'
import { locations, projectSpot, stillLens } from '../src/visitSpots.js'

for (const [id, scenes] of Object.entries(locations)) {
  test(id + ' labels lead to valid views; spatial pins sit inside the matching day / night frame', () => {
    const v = visitFor(id)
    assert.ok(v)
    for (const [index, spots] of Object.entries(scenes)) {
      const lens = stillLens(v.views[index - 1].pose)
      for (const spot of spots) {
        assert.ok(spot.label.length && v.views[spot.to - 1])
        assert.notEqual(+index, spot.to)
        if (spot.guide) {
          // Guide links remain visible outside the stage, and must not invent coordinates.
          assert.equal(spot.at, undefined)
          assert.equal(spot.via, undefined)
          assert.equal(typeof spot.to, 'number')
          continue
        }
        const p = projectSpot(v, spot, lens)
        assert.ok(Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.94 && p.z > 0 && p.z < 1, spot.label)
        // Turning around must not place a clickable marker on the far side.
        lens.rotateY(Math.PI)
        lens.updateMatrixWorld()
        const q = projectSpot(v, spot, lens)
        assert.ok(q.z > 1 || q.z < 0 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1, spot.label)
        lens.rotateY(-Math.PI)
        lens.updateMatrixWorld()
      }
    }
  })
}

test('Switching to a photograph preserves the selected view if it shares a reference with other angles', () => {
  for (const v of visits) {
    assert.ok(v.photos.some((p) => p.photo === v.cover))
    for (const [i, view] of v.views.entries()) {
      const img = v.photos.findIndex((p) => p.photo === view.match)
      assert.equal(pairedView(v, img, i), i)
      assert.equal(v.views[pairedView(v, img, 0)].match, view.match)
    }
  }
})
test('An archive photo without a matching pose is not paired with unrelated geometry', () => {
  const v = visitFor('station')
  const old = v.photos.findIndex((p) => p.photo === 'gallery/vilenski-station.jpg')
  assert.ok(old >= 0)
  assert.equal(pairedView(v, old, 0), -1)
})
