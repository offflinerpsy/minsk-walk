import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import route from '../data/kupala-museum-walk.json' with {type:'json'}
import {city,ground} from '../src/geo.js'
// Optionally read the neighbor's own independently-built route JSON, without importing its code.
const shared=route.path[0],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),prev=route.path.at(-1)
const wgs=a=>[53.907-a[1]/111300,27.557+a[0]/65700]
const bearing=(a,b)=>(Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI+360)%360
const publicRoads=city.roads.flatMap((r,extractIndex)=>r[3].some((v,i)=>!(i%2)&&dist([v,r[3][i+1]],shared)<.001)?[{extractIndex,encodedKind:r[0],widthM:r[1],vertices:r[3].length/2}]:[])
const receipt={own:route.key,sharedXZ:shared,wgs84:wgs(shared),worldY:ground(...shared),osmLevel:0,publicRoads,returnDeltaM:dist(shared,prev),ownOut:bearing(shared,route.path[1]),ownBack:bearing(route.path.at(-2),shared)}
if(!publicRoads.length||receipt.returnDeltaM)throw Error('independent seam absent')
if(process.argv[2]){
 const bytes=readFileSync(process.argv[2]),peer=JSON.parse(bytes)
 const i=peer.path.findIndex(p=>dist(p,shared)<.000001);if(i<0)throw Error('independent neighbor route has no exact seam')
 receipt.snapshotNeighbor={id:peer.key,sha256:createHash('sha256').update(bytes).digest('hex'),vertex:i,xz:peer.path[i],deltaM:dist(peer.path[i],shared),arrive:i>0?bearing(peer.path[i-1],shared):null,depart:i+1<peer.path.length?bearing(shared,peer.path[i+1]):null}
}
console.log(JSON.stringify(receipt,null,2))
