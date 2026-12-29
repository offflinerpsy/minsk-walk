import test from 'node:test'
import assert from 'node:assert/strict'
import {measurement,nearest95} from '../tools/mobile-bench/measure.mjs'
import {once} from '../tools/mobile-bench/build.mjs'
test('no motion from loading, untrusted/mouse gestures, camera transition or unchanged pose',()=>{
 let m=measurement(100),d=t=>m.draw(t,[t])
 m.input(0,true);d(1);m.input(2,false);d(3);assert.equal(m.get().navigationToCameraMs,null)
 m.input(5,true);m.draw(10,[3]);m.draw(12,[8],true);assert.equal(m.get().navigationToCameraMs,null)
 m.draw(20,[9]);assert.equal(m.get().navigationToCameraMs,20);assert.equal(m.get().inputToCameraMs,15)
})
test('30-second window is not approximated by frame count; nearest-rank contains slow frames',()=>{
 const m=measurement(100);m.draw(1,[0]);m.input(2,true);m.draw(3,[1]);m.draw(53,[1])
 assert.equal(m.get().p95Ms,null);m.draw(104,[1]);assert.equal(m.get().p95Ms,51)
 m.draw(1000,[1]);m.invalidate('late event');assert.equal(m.get().frames,2);assert.equal(nearest95([]),null)
 assert.equal(nearest95([...Array(19).fill(8),200]),8)
})
test('backgrounding or context loss invalidates the timing, no zero FPS in fallback',()=>{
 const m=measurement(5);m.draw(1,[0]);m.input(2,true);m.draw(3,[1]);m.invalidate('hidden');m.draw(9,[1])
 assert.equal(m.get().p95Ms,null);assert.equal(m.get().completed,true);assert.deepEqual(m.get().invalid,['hidden'])
 assert.equal(measurement().get().navigationToCameraMs,null)
})
test('renderer hooks refuse to instrument a duplicate or removed seam',()=>{
 assert.equal(once('ah','h','b'),'ab');for(const s of ['aa','hh'])assert.throws(()=>once(s,'h','b'))
})
import {series} from '../tools/mobile-bench/series.mjs'
test('a five-launch receipt never counts emulation, duplicates, missing metadata or a different binary',()=>{
 const mk=i=>({operator:{model:'phone',os:'os',browser:'browser',refreshHz:60,network:'LAN',cacheProtocol:'cleared',powerSaverOff:true,coldStartConfirmed:true,buildSHA256:'a'.repeat(64)},telemetry:{class:'physical-ios',run:i,revision:'0'.repeat(40),screenAtStart:[390,844,3],mode:'webgl',requestedStatic:false,completed:true,invalid:[],sampleMs:30000,firstFingerMoveMs:10,inputToCameraMs:5,navigationToCameraMs:15,frames:3,intervalsMs:[10000,10000,10000],motionBuckets5s:[0,1,2,3,4,5],p95Ms:10000,events:[]}})
 const rows=[1,2,3,4,5].map(mk)
 assert.equal(series(rows,'physical-ios').eligible,5)
 rows[4].telemetry.class='emulation';assert.equal(series(rows,'physical-ios').status,'OPEN')
 rows[4]=mk(4);assert.equal(series(rows,'physical-ios').status,'OPEN')
 rows[4]=mk(5);rows[4].operator.buildSHA256='b'.repeat(64);assert.equal(series(rows,'physical-ios').status,'OPEN')
})
