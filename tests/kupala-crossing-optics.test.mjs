import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { crossingBase, ground, surface } from '../src/geo.js'
import { installKupala } from '../src/additions/kupala-crossing.js'
import { visitFor, visits } from '../src/visitData.js'
import { placeSpots, projectSpot, stillLens } from '../src/visitSpots.js'

// Independent counterpart of world.js position(), present() and fitLens().
// The 1280 × 800 postcards use aspect 1.6 / FOV 55. The live scene
// takes integer canvas client dimensions; object-fit: contain in the
// fallback uses the actual fractional DOM stage rectangle instead.
function camera(pose, heightAt, aspect = 1.6, fov = 55) {
  const [x, z, h, a, b, t] = pose
  const c = new T.PerspectiveCamera(fov, aspect, 0.18, 1370)
  c.position.set(x, heightAt(x, z) + h, z)
  c.lookAt(new T.Vector3(a, heightAt(a, b) + t, b))
  c.updateMatrixWorld(true)
  return c
}

test('the step marker center reaches the riser in both rounded fallback and live projections', t => {
  const v = visitFor('kupala-crossing'), view = v.views[3], spot = view.spot
  assert.deepEqual(view.pose, [626, 258.27, 1.77, 629.491, 262.155, 0.47])
  assert.deepEqual(spot.at, [628.8124072, 262.5756812, 0.0514574])
  const [x, z, h] = spot.at
  const anchor = new T.Vector3(x, ground(x, z) + h, z)
  assert.ok(Math.abs(anchor.y - 6.738988838366849) < 1e-8)

  const still = stillLens(view.pose, v.id), postcard = camera(view.pose, surface)
  assert.deepEqual(still.matrixWorldInverse.toArray(), postcard.matrixWorldInverse.toArray())
  assert.deepEqual(still.projectionMatrix.toArray(), postcard.projectionMatrix.toArray())

  const scene = new T.Scene()
  installKupala(scene, crossingBase)
  scene.updateMatrixWorld(true)
  const originalDoc = Object.getOwnPropertyDescriptor(globalThis, 'document')
  t.after(() => originalDoc
    ? Object.defineProperty(globalThis, 'document', originalDoc)
    : delete globalThis.document)
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { createElement: () => ({ style: {}, dataset: {}, append() {}, setAttribute() {} }) },
  })
  for (const profile of [
    { dims: [390, 362.90625], fallback: [229,202], live: [234,205] },
    { dims: [918,875], fallback: [540,487], live: [550,494] },
  ]) for (const gl of [false, true]) {
    const [rectW, rectH] = profile.dims, W = Math.round(rectW), H = Math.round(rectH)
    const w = gl ? W : Math.min(rectW, rectH * 1.6)
    const h = gl ? H : w / 1.6
    const fov = gl ? Math.min(97, Math.max(55, 2 * Math.atan(.735 / (w/h)) * 180 / Math.PI)) : 55
    const renderer = camera(view.pose, surface, w / h, fov)
    // The projection point is still relative to raw ground: switching it
    // to surface would raise the existing checked world point by 85 mm.
    assert.ok(projectSpot(v, spot, renderer).distanceTo(anchor.clone().project(renderer)) < 1e-10)
    let marker
    const host = {
      clientWidth: W, clientHeight: H,
      getBoundingClientRect: () => ({ width: rectW, height: rectH }),
      replaceChildren() { marker = null }, append(el) { marker = el },
    }
    placeSpots(host, v, 3, gl ? renderer : null, () => {}, () => {})
    assert.ok(marker, 'visible step marker')
    const xy = [parseInt(marker.style.left), parseInt(marker.style.top)]
    assert.deepEqual(xy, gl ? profile.live : profile.fallback)
    assert.equal(marker.dataset.labelSide, 'above')
    assert.equal(marker.dataset.spotAction, 'compare')
    // Cast the *integer CSS button center*, not an idealized ray to anchor,
    // through the actual locally installed crossing geometry. The first
    // contact must be the step's vertical group, not its upper surface.
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2(
      (2 * xy[0] - (gl ? W : rectW)) / w,
      ((gl ? H : rectH) - 2 * xy[1]) / h,
    ), renderer)
    const hit = ray.intersectObjects(scene.children, true)[0]
    assert.ok(hit)
    assert.equal(hit.object.name, 'single-park-step')
    assert.equal(hit.face.materialIndex, 1)
    assert.ok(hit.point.distanceTo(anchor) < 0.025)
  }
})

test('the crossing-specific lens does not change other postcard camera matrices', () => {
  for (const v of visits.filter(v => v.id !== 'kupala-crossing')) for (const view of v.views) {
    const actual = stillLens(view.pose, v.id), previous = camera(view.pose, ground)
    assert.deepEqual(actual.matrixWorldInverse.toArray(), previous.matrixWorldInverse.toArray())
    assert.deepEqual(actual.projectionMatrix.toArray(), previous.projectionMatrix.toArray())
  }
})
