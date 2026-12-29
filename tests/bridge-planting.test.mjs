import test from 'node:test'
import assert from 'node:assert/strict'
import {bridgePlantingIntersects,removeDeckPlantings} from '../src/bridgePlanting.js'
import {islandSpan,spanWidth,lengthOfSpan} from '../src/geo.js'
test('OSM 258255181: trunk footprint intersects exact deck, not either riverbank',()=>{
 const [ax,az,bx,bz]=islandSpan[3],l=lengthOfSpan,ux=(bx-ax)/l,uz=(bz-az)/l,xy=(s,d)=>[ax+ux*s+uz*d,az+uz*s-ux*d]
 assert.equal(islandSpan[7],258255181);assert.ok(bridgePlantingIntersects(-111.88287511467934,-309.5739919692278,13.925299355760217))
 for(const s of [0,.5,l/2,l-.5,l])for(const d of [-spanWidth/2,0,spanWidth/2])assert.ok(bridgePlantingIntersects(...xy(s,d),10))
 for(const [s,d] of [[-.7,0],[l+.7,0],[l/2,spanWidth/2+.7],[0,-spanWidth/2-.7]])assert.equal(bridgePlantingIntersects(...xy(s,d),10),false)
 const p=[[-150,-330,10],[-111.882875,-309.57399,13.92],[3,5,8],[10,20,8]]
 removeDeckPlantings(p);assert.deepEqual(p.map(r=>r.slice(0,3)),[[-150,-330,10],[3,5,8],[10,20,8]]);assert.equal(p[1][4],1);assert.equal(p[2][4],undefined)
})
