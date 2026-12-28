// Optional export only. The compiled mesh library is committed for offline builds.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import assert from 'node:assert/strict'

const folder = mkdtempSync(join(tmpdir(), 'minsk-trade-unions-'))
try {
  const file = join(folder, 'archive.glb')
  const log = execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    [
      '--yes',
      'sculta-3d@0.5.1',
      'eval',
      '--strict',
      '--scene',
      '--out',
      file,
      'models/trade-unions.sculta',
    ],
    { encoding: 'utf8', shell: process.platform === 'win32' },
  )
  assert.equal((log.match(/WT=ok NM=0 B=0/g) || []).length, 6)
  const bytes = readFileSync(file)
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    '',
  )
  const parts = {}
  scene.updateMatrixWorld(true)
  scene.traverse((m) => {
    if (!m.isMesh) return
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld)
    const p = g.attributes.position
    const index = [],
      verts = [],
      ids = new Map()
    for (const i of g.index.array) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => Math.round(x * 1000))
      assert.ok(v.every(Number.isFinite))
      const key = v.join(',')
      if (!ids.has(key)) {
        ids.set(key, verts.length / 3)
        verts.push(...v)
      }
      index.push(ids.get(key))
    }
    parts[m.name] = { verts, index }
    console.log(m.name, index.length / 3, 'triangles')
  })
  assert.deepEqual(Object.keys(parts).sort(), [
    'archive',
    'bell',
    'foot',
    'leaf',
    'shaft',
    'tympanum',
  ])
  const src = JSON.stringify(parts) + '\n',
    out = 'models/trade-unions.json'
  if (process.argv.includes('--check'))
    assert.equal(readFileSync(out, 'utf8'), src, 'Re-export with node tools/trade-unions-parts.mjs')
  else writeFileSync(out, src)
  console.log(src.length, 'bytes')
} finally {
  rmSync(folder, { recursive: true, force: true })
}
