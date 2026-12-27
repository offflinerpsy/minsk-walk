// Optional authoring step. Read the named parts of this model's uncompressed GLB.
// Source units are metres. The Sculta GLB exporter already maps +Z up to +Y up.
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

function unpack(raw) {
  assert.equal(raw.toString('ascii', 0, 4), 'glTF')
  assert.equal(raw.readUInt32LE(4), 2)
  const end = 20 + raw.readUInt32LE(12)
  const { meshes, bufferViews, accessors, nodes } = JSON.parse(raw.subarray(20, end))
  const data = raw.subarray(end + 8)
  function offset(id, component, type) {
    const a = accessors[id],
      v = bufferViews[a.bufferView]
    assert.equal(v.buffer, 0)
    assert.equal(v.byteStride, undefined)
    assert.equal(a.componentType, component)
    assert.equal(a.type, type)
    return (a.byteOffset || 0) + (v.byteOffset || 0)
  }
  const result = {}
  for (const node of nodes) {
    for (const k of ['translation', 'rotation', 'scale', 'matrix']) assert.ok(!(k in node))
    const mesh = meshes[node.mesh],
      name = mesh.name
    assert.equal(mesh.primitives.length, 1)
    const [{ attributes, indices, mode }] = mesh.primitives
    assert.equal(mode, 4)
    const start = offset(attributes.POSITION, 5126, 'VEC3')
    const indexStart = offset(indices, 5123, 'SCALAR')
    const verts = [],
      index = [],
      ids = new Map()
    for (let k = 0; k < accessors[indices].count; k++) {
      const pos = start + 12 * data.readUInt16LE(indexStart + 2 * k)
      const p = [0, 4, 8].map((i) => Math.round(1000 * data.readFloatLE(pos + i)))
      assert.ok(p.every(Number.isFinite))
      const key = p.join(',')
      if (!ids.has(key)) {
        ids.set(key, verts.length / 3)
        verts.push(...p)
      }
      index.push(ids.get(key))
    }
    result[name] = { verts, index }
    console.log(name, verts.length / 3, 'positions,', index.length / 3, 'triangles')
  }
  return result
}
const dir = mkdtempSync(join(tmpdir(), 'minsk-gates-'))
try {
  const file = join(dir, 'gate.glb')
  const log = execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['--yes', 'sculta-3d@0.5.1', 'eval', '--strict', '--scene', '--out', file, 'models/gate.sculta'],
    { encoding: 'utf8', shell: process.platform === 'win32' },
  )
  const parts = unpack(readFileSync(file))
  assert.equal((log.match(/WT=ok NM=0 B=0/g) || []).length, Object.keys(parts).length)
  const json = JSON.stringify(parts) + '\n'
  const out = 'models/gate.json'
  if (process.argv.includes('--check'))
    assert.equal(readFileSync(out, 'utf8'), json, 'Run node tools/gate.mjs to update the mesh library')
  else writeFileSync(out, json)
  console.log(out, json.length, 'bytes')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
