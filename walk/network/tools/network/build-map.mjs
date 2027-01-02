import {reach22} from './reach22.mjs'
import {parkWalk} from './stops12.js'
import {accessTargets19} from './access19.mjs'
import {walkingTargets} from './busRoute18.mjs'
import {createFootGraph,linkLandmarks} from './virtual-route.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=f=>fs.readFileSync('tools/network/'+f,'utf8')
const load=k=>JSON.parse(fs.readFileSync('data/'+k+'.json'))
const data={graphData:fs.readFileSync("data/outdoor.bin").toString("base64"),map:load('map-display'),transit:load('transit'),walks:load('walks'),entrances:load('entrances')}
data.map.edges11=load('edges11')
data.map.structures=load('interchanges-r10')
const stripes=load('crossing-stripes')
data.map.marked=Object.fromEntries(['zebra','unmarked','bikeCrossings','bikePaths','bikeLanes','bikeDesignatedCrossings'].map(k=>[k,stripes[k].map(({id,points,tags})=>({id,points,tags:k==='bikeLanes'?undefined:tags}))]))
const graph=createFootGraph(Buffer.from(data.graphData,'base64'))
data.parkStops=walkingTargets(graph,parkWalk,load('bus18').runs)
data.parkStops=accessTargets19(graph,data.parkStops)
data.landmarks=linkLandmarks(graph,load('city-shell').places)
console.log('Landmarks linked within 60 m:',data.landmarks.length)
const approaches22=reach22(graph,load('reach22'),data.landmarks)
data.landmarks.push(...approaches22)
console.log('Gate search groups:',approaches22.length,'OSM records:',approaches22.flatMap(r=>r.aliases).length)
// The central scene already contains measured building contours, parks and
// secondary paths. Carry their world coordinates through unchanged at high zoom.
const city=JSON.parse(fs.readFileSync('../data/city.json','utf8'))
const pts=f=>Array.from({length:f.length/2},(_,j)=>[f[2*j],f[2*j+1]])
data.map.base.buildings=city.buildings.flatMap(b=>b[1].map(pts))
data.map.base.paths=city.roads.filter(r=>r[0]<2).map(r=>pts(r[3]))
data.map.base.svislach=city.water.flatMap(r=>r.map(pts))
assert.equal(data.entrances.paths.length,277)
assert.equal(new Set(data.entrances.paths.map(p=>p.platform)).size,277)
assert.ok(data.entrances.paths.every(p=>p.coords.length>1 && p.meters>0 && p.meters<=500))
assert.equal(data.map.districts.length,9)
assert.equal(data.walks.places.length,25)
assert.equal(data.walks.paths.length,600)
for(const p of data.walks.paths){delete p.nodeIds;delete p.wayIds}
const planner=read('transit-demo.mjs').split('export function createMetroPlanner')[1].split('if (process.argv')[0]
const router=read('route.mjs').replace('export function createRouter','function createRouter')
const search=read('trip.mjs').replace('export function createStopSearch','function createStopSearch')
const bundle=process.env.MW_FLAT==='1'?'window.minskShell='+JSON.stringify({tiles:load('city-shell').tiles})+';':await (await import('./virtual-3d-build.mjs')).bundle3D()
const virtual=read('guidedStops22.mjs').replaceAll('export function','function')+'\n'+read('cityWalk20.mjs').replaceAll('export function','function')+'\n'+read('parkRoute12.mjs').replaceAll('export function','function')+'\n'+read('virtual-route.mjs').replaceAll('export function','function')+'\n'+read('virtual-player.js')
const script='(function(){\n'+virtual+'\n'+router+'\n'+search+'\nfunction createMetroPlanner'+planner+'\n('+read('map-ui.js')+')('+JSON.stringify(data)+')\n})();'
new Function(script)
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync(process.env.MW_MAP||'dist/map.html',read('map.html').replace('/*3D*/',()=>bundle.replace(/<\/script/gi,'<\\/script')).replace('/*BUNDLE*/',()=>script.replace(/<\/script/ig,'<\\/script')))
