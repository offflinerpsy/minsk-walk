// The standard build writes index.html. Run it against the same sources in a scratch root
// so the supplied published index stays byte-for-byte untouched, even for a moment.
import {
  mkdtempSync,
  symlinkSync,
  readFileSync,
  mkdirSync,
  copyFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
const root = process.cwd(),
  sha = (b) => createHash('sha256').update(b).digest('hex'),
  dir = mkdtempSync(join(tmpdir(), 'mw77-build-')),
  report = join(root, 'docs/proof-77')
mkdirSync(report, { recursive: true })
const before = sha(readFileSync('index.html'))
try {
  for (const n of [
    'src',
    'data',
    'models',
    'public',
    'licenses',
    'node_modules',
    'tools',
    'package.json',
    'package-lock.json',
  ])
    symlinkSync(join(root, n), join(dir, n))
  const run = spawnSync('npm', ['run', 'build'], { cwd: dir, encoding: 'utf8' })
  writeFileSync(join(report, 'npm-build.log'), run.stdout + run.stderr)
  process.stdout.write(run.stdout + run.stderr)
  assert.equal(run.status, 0)
  mkdirSync(join(root, 'dist'), { recursive: true })
  copyFileSync(join(dir, 'dist/index.html'), join(root, 'dist/index.html'))
  copyFileSync(join(dir, 'index.html'), join(root, 'dist/web-local.html'))
  const offline = readFileSync('dist/index.html'),
    online = readFileSync('dist/web-local.html')
  const receipt = {
    publishedIndexBefore: before,
    publishedIndexAfter: sha(readFileSync('index.html')),
    offline: { bytes: offline.length, sha256: sha(offline) },
    online: { bytes: online.length, sha256: sha(online) },
    command: 'npm run build',
    method: 'isolated scratch root; identical data, assets, modules and build scripts',
  }
  assert.equal(receipt.publishedIndexBefore, receipt.publishedIndexAfter)
  writeFileSync(join(report, 'build-receipt.json'), JSON.stringify(receipt, null, 2) + '\n')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
