// Optional authoring tool. Only our own meshes enter the city bundle.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const scratch = mkdtempSync(join(tmpdir(), 'minsk-rail-'))
try {
  const file = join(scratch, 'rail.stl')
  const output = execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    [
      '--yes',
      'sculta-3d@0.5.1',
      'eval',
      '--strict',
      '--scene',
      '--out',
      file,
      'models/island-rail.sculta',
    ],
    { encoding: 'utf8', shell: process.platform === 'win32' },
  )
  assert.equal((output.match(/WT=ok NM=0 B=0/g) || []).length, 4, 'expected four closed solids')
  const raw = readFileSync(file)
  const count = raw.readUInt32LE(80)
  assert.equal(raw.length, 84 + 50 * count)
  const verts = [],
    index = [],
    cache = new Map()
  // Binary STL, millimetres in the compact output. Z-up to Three.js Y-up.
  for (let i = 0; i < count; i++)
    for (let j = 0; j < 3; j++) {
      const k = 84 + 50 * i + 12 + 12 * j
      const p = [raw.readFloatLE(k), raw.readFloatLE(k + 8), -raw.readFloatLE(k + 4)].map((v) =>
        Math.round(1000 * v),
      )
      assert.ok(p.every(Number.isFinite))
      const key = p.join()
      if (!cache.has(key)) {
        cache.set(key, verts.length / 3)
        verts.push(...p)
      }
      index.push(cache.get(key))
    }
  assert.ok(count > 100 && count < 2000)
  const json = JSON.stringify({ verts, index }) + '\n'
  if (process.argv.includes('--check'))
    assert.equal(readFileSync('models/island-rail.json', 'utf8'), json)
  else writeFileSync('models/island-rail.json', json)
  console.log('Rail panel', count, 'triangles,', verts.length / 3, 'positions,', json.length, 'bytes')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
