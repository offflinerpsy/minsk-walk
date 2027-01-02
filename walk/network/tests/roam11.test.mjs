import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {footRoom,insideRing} from '../tools/network/roam11.js'
import {createStreetEdges} from '../tools/network/edges11.js'
import {underpassFloor} from '../../src/geo.js'
import map from '../data/map-display.json' with {type:'json'}
import shell from '../data/city-shell.json' with {type:'json'}
import plazas from '../data/plazas11.json' with {type:'json'}
import {circuit} from '../tools/network/stops11.js'
test('district ring collisions use the same decimetre grid as shellGeometry',()=>{
 const ring=[[30000,0],[30000,100],[30100,100],[30100,0]]
 assert.equal(insideRing(3005,5,ring,.1),true)
 const move=footRoom({tiles:{'10,0':[[1,5,0,1,ring.flat()]]}},{outline:[[[2880,-90],[3300,-90],[3300,100],[2880,100]]],base:{lake:[[[3050,0],[3060,0],[3060,10],[3050,10]]]}})
 assert.equal(move(2999.69,2,0,2999.8,2),null)
 assert.equal(move(3049.99,1,0,3050.01,1),null)
 assert.equal(move(3299.99,1,0,3300.01,1),null)
 assert.ok(Number.isFinite(move(3049,5,0,3049.1,5)))
})
test('a visitor can step forward from the portico and district cameras',()=>{
 const move=footRoom(shell,map)
 for(const [x,z] of [circuit[0][2],[-7809.45,2498.15],[5749.5,-2889.95]]){
  assert.ok(Number.isFinite(move(x,z,underpassFloor(x,z),x+.05,z+.06)))
 }
})
test('mapped paving is present between the graph segments in OSM plaza 55582268',()=>{
 assert.ok(plazas.ways.includes(55582268))
 const scene=new T.Scene(),update=createStreetEdges(scene,map,readFileSync('data/outdoor.bin'))
 update(5740,-2892)
 let paved=0
 for(let x=5736;x<5746;x++)for(let z=-2899;z<-2890;z++)if(Math.abs(update.height(x,z)-.002)<.00015)paved++
 assert.ok(paved>12,'missing paving between graph paths')
 update.dispose()
})
