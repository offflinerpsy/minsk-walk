// Focused regression for the generated integration: real route math and player
// state, test doubles only for DOM/renderer. Run from the temporary preview.
import { strict as assert } from 'node:assert'
import { tracks } from '../src/trail.js'

const nodes = new Map()
function node() {
  return {
    textContent: '',
    children: [],
    setAttribute() {},
    replaceChildren() {
      this.children.length = 0
    },
    append(child) {
      this.children.push(child)
    },
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {} },
  }
}
const getElementById = (id) => {
  if (!nodes.has(id)) nodes.set(id, node())
  return nodes.get(id)
}
globalThis.document = {
  getElementById,
  querySelectorAll: () => [],
  createElement: node,
  body: node(),
}
const { walkPanel } = await import('../src/walkPanel.js')
globalThis.ASSETS = {}
globalThis.requestAnimationFrame = () => 0
globalThis.cancelAnimationFrame = () => {}
let camera, lastMap
const world = {
  walkAt(pose) {
    camera = { ...pose }
  },
  reset() {},
}
const panel = walkPanel({
  getWorld: () => world,
  map: {
    follow() {},
    show() {},
    update(x, z, heading) {
      lastMap = { x, z, heading }
    },
  },
  changePlace() {},
  before() {},
  after() {},
})
const track = tracks.find((t) => t.key === 'avenue')
const at = track.stops.find((s) => s.id === 'october')
assert.equal(at.at, track.length, 'Exercise an end-of-route boundary')
for (const direction of [1, -1]) {
  panel.start(at.id, true, at.at, track)
  if (direction === 1) panel.reverse()
  const old = panel.viewState()
  panel.panBy(31, -19)
  const view = panel.viewState()
  const route = panel.position()
  assert.notEqual(view.heading, old.heading)
  assert.notEqual(view.pitch, old.pitch)
  assert.equal(route.dir, direction)
  panel.leave()
  camera = { x: 1, z: 2, heading: 0, pitch: 0 }
  panel.start(at.id, route.dir === -1, route.d, track, view)
  assert.deepEqual(panel.position(), route)
  assert.deepEqual(panel.viewState(), view)
  assert.deepEqual(camera, view)
  assert.deepEqual(lastMap, { x: view.x, z: view.z, heading: view.heading })
  panel.panBy(4, 2)
  assert.ok(Math.abs(camera.heading - (view.heading - 0.016)) < 1e-9)
  assert.ok(Math.abs(camera.pitch - (view.pitch - 0.008)) < 1e-9)
  console.log(
    'October stop',
    route.d.toFixed(6),
    'm; direction',
    route.dir,
    ': exact pose, map heading and post-return drag',
  )
}
