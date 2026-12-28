import assert from 'node:assert/strict'
import {roadHeight} from '../src/curbs.js'
import {ground,city,pass} from '../src/geo.js'
import {zybStreetElevation,zybShopId} from '../src/zybFront.js'
import {visitFor} from '../src/visitData.js'
const L=Math.hypot(48.8,21.4),u=-48.8/L,w=-21.4/L, b=city.buildings.find(b=>b[0]===zybShopId)
const xy=(x,d)=>[193.9-u*x+w*d,139.5-w*x-u*d],base=ground(b.cx,b.cz)
const surface=(x,d)=>ground(...xy(x,d))-base
const model=zybStreetElevation(zybShopId,L,u,w,surface), door=model.getObjectByName('glass-door'), s=model.getObjectByName('worn-sill')
const part=s.geometry.attributes.position, floor=door.position.y-door.scale.y/2
let front=0,back=0,n=0
for(let i=0;i<24;i+=2) for(let j=0;j<=100;j++)for(const e of [0,1]) {
  const t=j/100,x=part.getX(i+e)*(1-t)+part.getX(i+2+e)*t,z=part.getZ(i+e),y=part.getY(i+e)*(1-t)+part.getY(i+2+e)*t
  if(e) front=Math.max(front,Math.abs(y-(surface(x,z)+.018)))
  else back=Math.max(back,Math.abs(y-floor))
  n++
}
assert(front<.002 && back<.002)
const round=(n)=>Number(n.toFixed(6))
const edge=model.getObjectByName('sill-fascia').geometry.attributes.position
let buried=0
for(let i=0;i<edge.count;i++){
  const lx=edge.getX(i), d=edge.getZ(i), bottom=edge.getY(i)
  const terrain=roadHeight(...xy(lx,d))-base
  if(bottom<=terrain-.0249) buried++
}
assert(buried>=78)
console.log(JSON.stringify({units:'metres; model surfaces, not as-built dimensions',edgeLength:round(L),glassSetback:round(-(door.position.z+door.scale.z/2)),doorWidth:round(door.scale.x),thresholdWidth:round(part.getX(24)-part.getX(0)),checks:n,assemblySkirtVertices:edge.count,verticesFoldingThroughActualTerrain:buried,maxFrontDifference:round(front),maxDoorDifference:round(back),pavingSkin:.018,views:visitFor('zybitskaya').views.map(v=>{const [x,z,,a,b]=v.pose;return {title:v.title,pose:v.pose,bearing:round((Math.atan2(a-x,z-b)*180/Math.PI+360)%360),onDryAccessibleGround:pass(x,z)}})},null,2))
