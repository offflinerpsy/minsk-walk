import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3, Box3 } from 'three'
import { city, pass, ground } from '../src/geo.js'
import { visitFor, pairedView, readVisit } from '../src/visitData.js'
import { musicLaneElevation } from '../src/musicLane.js'
import { locations } from '../src/visitSpots.js'
const v = visitFor('music')
test('Music: eight public exterior camera origins on dry land, eye heights and two opposing street directions', () => {
  assert.equal(v.views.length, 8)
  for (const [i, s] of v.views.entries()) {
    const [x, z, h] = s.pose
    assert.ok(!s.interior && pass(x, z) && h >= 1.55 && h <= 1.85, s.title)
    assert.equal(readVisit(new URLSearchParams('visit=music&angle=' + (i + 1))).angle, i)
    const f = v.photos.findIndex((p) => p.photo === s.match)
    assert.equal(pairedView(v, f, i), i)
  }
  const dir = (s) => new Vector3(s.pose[3] - s.pose[0], 0, s.pose[4] - s.pose[1]).normalize()
  assert.ok(dir(v.views[1]).dot(dir(v.views[6])) < -0.88)
  assert.ok(ground(...v.views[0].pose) > ground(...v.views[6].pose) + 2)
})
test('Music: independent surveyed buildings and street-facing details; no interchangeable interiors', () => {
  const parts = [
    [[25327528], 3],
    [[25327509], 2],
    [[25327511], 2],
  ]
  for (const [[id], expected] of parts) {
    const b = city.buildings.find((b) => b[0] === id)
    const ring = b[1][0],
      base = ground(b.cx, b.cz)
    let count = 0
    for (let i = 0; i < ring.length - 2; i += 2) {
      const g = musicLaneElevation(id, ...ring.slice(i, i + 4), base)
      if (!g) continue
      count++
      const bb = new Box3().setFromObject(g)
      assert.ok(Number.isFinite(bb.min.y) && bb.min.y < 0 && bb.max.y > 5)
      assert.ok(g.children.length > 8)
    }
    assert.equal(count, expected, id)
  }
  assert.equal(musicLaneElevation(0, 0, 0, 1, 1, 0), null)
})
test('Music: photo references, details, licensed media and links in every outdoor angle', () => {
  for (const [i, s] of v.views.entries()) {
    for (const el of locations.music[i + 1]) assert.ok(el.guide && el.to !== i + 1)
    if (s.compareCrop) {
      assert.ok(s.compareAlt)
      assert.equal(
        readFileSync(new URL('../public/' + s.compareCrop, import.meta.url)).readUInt16BE(0),
        0xffd8,
      )
    }
  }
  for (const p of v.photos) {
    assert.ok(p.credit && p.year && p.license && new URL(p.original).protocol === 'https:')
  }
  assert.equal(v.photos.length, 8)
  assert.equal(v.videos.length, 1)
})

import { measured } from '../tools/music44-contact.mjs'
test('Every foot at both #3 entrance railings contacts a real tread or low masonry support at all corners', () => {
  assert.equal(measured.railPosts,20)
  assert.equal(measured.contacts.length,21)
  assert.equal(measured.footprintSamples,105)
  for(const row of measured.contacts) for(const s of row.samples){
    assert.ok(s.signedGapMm<=0.01 && s.signedGapMm > -8, row.name+': '+s.signedGapMm+' mm')
  }
  assert.ok(measured.seatedMaxMm<=0.1,'all masonry feet continue to the triangulated terrain')
})
test('The corner door leaf meets its own sill along the whole width without an exterior step',()=>{
  const sill=measured.contacts.find(r=>r.name==='#1/полотно-порог')
  for(const point of sill.samples){
    assert.ok(Math.abs(point.signedGapMm)<0.01)
    assert.ok(point.supportTopY-point.terrainY>=-.003 && point.supportTopY-point.terrainY<.05)
  }
})
test('The four revised cameras frame the named objects within the usable scene, including the separate poster camera',()=>{
  for(const box of measured.screenBounds){
    const low=box.height*(box.mode==='poster'?.01:.12),high=box.height*(box.mode==='poster'?.87:.78)
    assert.ok(box.x[0]>box.width*.03 && box.x[1]<box.width*.91 && box.y[0]>low && box.y[1]<high,JSON.stringify(box))
  }
})

test('Both #3 approaches touch the full threshold width, including the former 116 mm gap',()=>{
  assert.equal(measured.joints.length,2)
  for(const j of measured.joints){
    assert.equal(j.blockWidthM,1.13)
    assert.ok(Math.abs(j.rearOfScan-.344)<1e-7 && j.frontOfScan>=.47)
    assert.equal(j.probes,2673)
    assert.ok(j.gapMm.every(x=>Math.abs(x)<.01),JSON.stringify(j.gapMm))
    for(const d of [.344,.4,.47])assert.equal(j.controlPlanes.filter(p=>p.d===d).length,81)
  }
})
test('Uphill door is reached on continuous paving; only the downhill door has side steps',()=>{
  const [upper,lower]=measured.joints
  assert.ok(upper.maxUpperApproachChangePer12_5mm<2)
  assert.equal(lower.lateralNosingProbes,260)
  assert.equal(lower.toeDepthSamples,65)
  assert.ok(lower.toeSolidBelowPavingMm.every(mm=>mm>0))
  assert.ok(lower.toeToPavingMm.every(mm=>mm>50 && mm<195))
  assert.ok(lower.riserMm.every(mm=>mm>115 && mm<161))
})
