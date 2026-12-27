import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { readVisit, tabs, visitFor, visitPoster, visits, visitUrl } from '../src/visitData.js'

const asset = (name) => readFileSync(new URL('../public/' + name, import.meta.url))
function fields(item, keys) {
  for (const key of keys)
    assert.ok(
      typeof item[key] === 'string' && item[key].trim(),
      'Missing ' + key + ' in ' + (item.title ?? item.id),
    )
}

function https(address) {
  assert.match(address, /^https:\/\//)
  assert.doesNotMatch(address, /["'<>\s\\\u0000-\u001f\u007f]/)
  const url = new URL(address)
  assert.ok(url.hostname && !url.username && !url.password, address)
}

test('Every visit file has a unique registered destination', () => {
  const files = readdirSync(new URL('../data/', import.meta.url)).filter((f) =>
    /^visit-.+\.json$/.test(f),
  )
  assert.ok(files.length)
  assert.deepEqual(visits.map((v) => 'visit-' + v.id + '.json').sort(), files.sort())
  for (const v of visits) {
    assert.match(v.id, /^[a-z0-9-]+$/)
    assert.equal(visitFor(v.id), v)
  }
  for (const tab of ['story', 'photos', 'video', 'sources']) assert.ok(tabs.includes(tab))
})

for (const v of visits) {
  test(v.id + ' has a sourced narrative, map and credited videos', () => {
    fields(v, ['title', 'intro', 'address'])
    https(v.map)
    for (const key of ['views', 'videos', 'photos', 'sources', 'chapters'])
      assert.ok(Array.isArray(v[key]) && v[key].length, key)
    for (const chapter of v.chapters) {
      fields(chapter, ['title', 'text'])
      assert.ok(Number.isInteger(chapter.source) && v.sources[chapter.source], chapter.title)
      for (const index of chapter.also ?? []) assert.ok(Number.isInteger(index) && v.sources[index])
      if (chapter.illustration) assert.ok(v.photos.some((f) => f.photo === chapter.illustration))
    }
    for (const source of v.sources) {
      fields(source, ['title'])
      https(source.url)
    }
    for (const video of v.videos) {
      fields(video, ['title', 'publisher'])
      https(video.url)
    }
  })

  test(v.id + ' photographs have distinct originals, credits, licenses and local JPEGs', () => {
    const originals = new Set()
    for (const p of v.photos) {
      fields(p, ['title', 'alt', 'caption', 'credit', 'license'])
      https(p.source)
      https(p.licenseUrl)
      const original = decodeURIComponent(p.source.split('#')[0])
      assert.ok(!originals.has(original), p.source)
      originals.add(original)
      assert.match(p.photo, /^(photos|gallery)\/[a-z0-9-]+\.jpg$/)
      const image = asset(p.photo)
      assert.equal(image.subarray(0, 3).toString('hex'), 'ffd8ff', p.photo)
      assert.equal(image.subarray(-2).toString('hex'), 'ffd9', p.photo)
    }
  })

  test(v.id + ' camera poses have distinct daytime and nighttime WebP files', () => {
    const poses = new Set()
    for (const [i, view] of v.views.entries()) {
      fields(view, ['title', 'detail'])
      assert.ok(
        v.photos.some((p) => p.photo === view.match),
        view.title + ' needs a local reference',
      )
      assert.equal(view.pose.length, 6)
      assert.ok(view.pose.every(Number.isFinite))
      assert.notDeepEqual(view.pose.slice(0, 3), view.pose.slice(3))
      poses.add(view.pose.join(','))
      const [day, night] = [false, true].map((dark) => {
        const path = visitPoster(v.id, i, dark)
        assert.equal(path, 'visits/' + v.id + '-' + (i + 1) + (dark ? '-night' : '') + '.webp')
        const image = asset(path)
        assert.equal(image.toString('ascii', 0, 4), 'RIFF', path)
        assert.equal(image.toString('ascii', 8, 12), 'WEBP', path)
        assert.equal(image.readUInt32LE(4) + 8, image.length, path)
        return image
      })
      assert.ok(!day.equals(night), view.title)
    }
    assert.equal(poses.size, v.views.length)
  })

  test(v.id + ' shared URLs round-trip all views, tabs and photos without stale walk state', () => {
    const base =
      'https://example.org/minsk-walk/?time=night&view=air&walk=1&metres=20&back=1&photos=1&image=8&angle=9&visit=old&tab=old#old'
    for (const angle of v.views.keys())
      for (const tab of tabs) {
        for (const photo of tab === 'photos' ? v.photos.keys() : [0]) {
          const state = { v, angle, tab, photo }
          const url = visitUrl(state, base)
          const q = url.searchParams
          assert.equal(url.pathname, '/minsk-walk/')
          assert.equal(url.hash, '#' + v.id)
          assert.equal(q.get('time'), 'night')
          assert.equal(q.get('visit'), v.id)
          assert.equal(q.get('angle'), angle ? String(angle + 1) : null)
          assert.equal(q.get('tab'), tab === 'story' ? null : tab)
          assert.equal(q.get('image'), photo ? String(photo + 1) : null)
          for (const key of ['walk', 'view', 'metres', 'back', 'photos']) assert.ok(!q.has(key), key)
          assert.deepEqual(readVisit(new URL(url.href).searchParams), state)
        }
      }
  })

  test(v.id + ' invalid query parameters fall back to the first view and image', () => {
    const outOfRange = String(Math.max(v.views.length, v.photos.length) + 1)
    for (const bad of [
      '',
      '0',
      '-1',
      '1.5',
      '2x',
      '02',
      '2e0',
      '0x2',
      '+2',
      'NaN',
      'Infinity',
      outOfRange,
      '"><img>',
      '__proto__',
    ]) {
      const q = new URLSearchParams({ visit: v.id, angle: bad, image: bad, tab: bad })
      assert.deepEqual(readVisit(q), { v, angle: 0, tab: 'story', photo: 0 })
    }
  })
}

test('Missing and unknown visit IDs do not open the viewer', () => {
  assert.equal(readVisit(new URLSearchParams()), null)
  for (const visit of ['', 'missing', '__proto__', 'constructor', '" onclick="'])
    assert.equal(readVisit(new URLSearchParams({ visit })), null)
})

test('The Holy Spirit visit presents five exterior views and keeps the interior documentary', () => {
  const v = visitFor('holy-spirit')
  assert.equal(v.views.length, 5)
  assert.equal(new Set(v.views.map((view) => view.match)).size, 5)
  const documentary = ['gallery/spirit-interior.jpg', 'gallery/spirit-archive.jpg']
  for (const file of documentary) {
    assert.ok(v.photos.some((p) => p.photo === file))
    assert.ok(v.views.every((view) => view.match !== file && !view.interior))
  }
})
