// One device, interleaved cold subprocesses. This compares city base assets and
// the isolated fountain's actual CPU/GPU buffer footprint, not hardware phone FPS.
import { readFileSync as read } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
if (process.argv[2] === '--trial') {
  const { Scene } = await import('three')
  const { ground } = await import('../src/geo.js')
  const { installVianok } = await import('../src/additions/vianok-fountain.js')
  const { extra } = await import('../src/extra.js')
  const s = new Scene(),
    t = performance.now()
  s.add(extra('opera')) // unchanged city scene fixture on both sides
  if (process.argv[3] === 'with') installVianok(s, ground, [null, null])
  let triangles = 0,
    draws = 0,
    positions = 0,
    bytes = 0
  const uniq = new Set()
  s.traverse((o) => {
    if (!o.geometry) return
    draws++
    const g = o.geometry
    const n = g.index?.count ?? g.attributes.position.count
    if (o.isMesh) triangles += n / 3
    positions += g.attributes.position.count
    for (const a of [g.index, ...Object.values(g.attributes)].filter(Boolean)) {
      const buf = a.array.buffer
      if (!uniq.has(buf)) {
        uniq.add(buf)
        bytes += buf.byteLength
      }
    }
  })
  console.log(
    JSON.stringify({
      mode: process.argv[3],
      creationMs: performance.now() - t,
      drawBatches: draws,
      triangles,
      positions,
      bufferBytes: bytes,
    }),
  )
  process.exit()
}
let trials = []
for (let i = 0; i < 3; i++)
  for (const mode of i % 2 ? ['with', 'without'] : ['without', 'with']) {
    let proc = spawnSync(process.execPath, [import.meta.filename, '--trial', mode], {
      encoding: 'utf8',
    })
    if (proc.status !== 0) throw Error(proc.stderr)
    trials.push(JSON.parse(proc.stdout))
  }
let stat = (k) => {
  let [a, b] = ['without', 'with'].map(
    (mode) =>
      trials
        .filter((t) => t.mode === mode)
        .map((t) => t[k])
        .sort((x, y) => x - y)[1],
  )
  return { before: a, after: b, delta: b - a }
}
console.log(
  JSON.stringify(
    {
      device: process.arch + ' ' + process.platform,
      node: process.version,
      method:
        'Same-machine interleaved isolated cold Node subprocesses. Immutable base-city Opera mesh fixture, plus or minus the fountain. GPU buffer footprint is CPU-side allocated typed arrays incl. mirror. Not full-city FPS or physical handset.',
      trials,
      medianCreateMs: stat('creationMs'),
      drawBatches: stat('drawBatches'),
      triangles: stat('triangles'),
      bufferBytes: stat('bufferBytes'),
    },
    null,
    2,
  ),
)
