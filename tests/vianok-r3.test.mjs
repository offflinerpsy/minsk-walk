import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
const calc=f=>JSON.parse(execFileSync(process.execPath,['tools/'+f+'.mjs']))
const proof=f=>JSON.parse(readFileSync('docs/proof-77/'+f+'.json'))
test('Fountain R3 willow strands and long arms preserve safe jets and a readable near coping',()=>{
 const a=calc('vianok-r3-clearance')
 assert.deepEqual(a,proof('clearances-r3'))
 assert.ok(a.jetClearance.continuousLowerBoundMetres>.5)
 assert.ok(a.cases.every(x=>x.before.visibleAboveBottomControl===0 && x.after.visibleVerticalStone>32 && x.after.visibleTopProfile>36))
 assert.ok(a.supports.every(x=>x.verticalAtPelvisBase<=0 && x.verticalAtPelvisBase>-.08))
})
test('All four sculpted hands stay seated on the corresponding metal wreaths',()=>{
 const a=calc('vianok-r3-hand-gaps')
 assert.deepEqual(a,proof('r3/hand-contacts'))
 assert.ok(a.hands.every(h=>h.nearestVertexToSurfaceMetres<.002))
})
