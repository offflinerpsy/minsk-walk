// Produce a compact, machine-readable audit of the same graph and trail interpolator used by the UI.
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import dataset from '../data/walk-graph.json' with {type:'json'}
import {graph,anchors} from '../src/walkGraph.js'
import {trackFor} from '../src/routePlanner.js'
import {surface,walkStep} from '../src/geo.js'
const coords=p=>({x:p[0],z:p[1],lon:+(27.557+p[0]/65700).toFixed(7),lat:+(53.907-p[1]/111300).toFixed(7)})
const g=graph(),report={source:'OpenStreetMap contributors, ODbL 1.0',files:dataset.source,nodes:g.nodes.size,edges:g.edges.length,dataBytes:readFileSync('data/walk-graph.json').length,sha256:createHash('sha256').update(readFileSync('data/walk-graph.json')).digest('hex'),routes:[],blockedIntersections:dataset.obstructed.map(([way,left,right,barrier,type,x,z])=>({way,left,right,barrier,type,...coords([x,z])}))}
for(const [a,b] of [[0,1],[1,0],[2,4],[4,2],[5,6],[6,5]]){
 const r=trackFor(anchors[a][0],anchors[b][0]),t=r.track;let current=t.path[0],y=surface(...current),count=0,failed=[]
 for(let i=0;i<=Math.ceil(t.length/.15);i++){const d=Math.min(t.length,i*.15),p=t.sample(d);const yy=walkStep(...current,y,...p);if(yy===null||Math.abs(t.trailView(d,1,null,0).floor-yy)>.07)failed.push(coords(p));y=yy;current=p;count++}
 const photo=r.nodes.filter(n=>anchors.some(a=>n===a[2]))
 report.routes.push({from:anchors[a][0],to:anchors[b][0],href:'?walk='+t.key+'#'+anchors[a][0],horizontalM:t.length,osmNodes:r.nodes,osmWays:[...new Set(r.edges.map(e=>e.way))],streetCrossingWays:[...new Set(r.edges.filter(e=>e.kind==='crossing').map(e=>e.way))],bridgeWays:[...new Set(r.edges.filter(e=>e.kind==='bridge').map(e=>e.way))],directions:t.bends.map(b=>({...b,...coords(t.sample(b.at))})),fromPoint:coords(t.path[0]),toPoint:coords(t.path.at(-1)),initialHeadingRadians:t.trailView(0,1,null,0,r.track.stops[0]).heading,walkStepCount:count,collisions:failed})
}
writeFileSync('docs/walk-graph/routes.json',JSON.stringify(report,null,2)+'\n')
