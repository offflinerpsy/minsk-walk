import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import * as T from 'three'
import { alexanderSquare as trail } from '../src/trail.js'
import { ground, walkStep, pass, project } from '../src/geo.js'
import { fountainCentre, fountainRing, capRadius, northScale, rimProfile, basinDatum, ovalRadius } from '../src/alexanderGeometry.js'
import { createAlexanderSquare } from '../src/additions/alexander-square.js'
import { visitFor } from '../src/visitData.js'
import route from '../data/alexander-walk.json' with { type: 'json' }
export function measure() {
  const source=JSON.parse(gunzipSync(readFileSync(new URL('../docs/evidence/alexander-square/survey-osm.json.gz',import.meta.url))))
  const nodes=new Map(source.elements.filter(a=>a.type==='node').map(a=>[a.id,a]))
  const routeError=Math.max(...route.source.nodes.map((id,i)=>{
    const n=nodes.get(id), q=project(n.lat,n.lon)
    return Math.hypot(q[0]-trail.path[i][0],q[1]-trail.path[i][1])
  }))
  const routes=[]
  for(const dir of [1,-1])for(const offset of [0,-.6,.6]){
    const a=dir>0?trail.path:trail.path.slice().reverse()
    let steps=0,blocked=0,maxGroundJump=0,minR=Infinity
    for(let i=1;i<a.length;i++){
      const [x,z]=a[i-1], [X,Z]=a[i], dist=Math.hypot(X-x,Z-z),n=Math.ceil(dist/.05)
      const ox=-(Z-z)/dist*offset,oz=(X-x)/dist*offset
      for(let j=1;j<=n;j++){
        const x0=x+ox+(j-1)/n*(X-x),z0=z+oz+(j-1)/n*(Z-z),
          x1=x+ox+j/n*(X-x),z1=z+oz+j/n*(Z-z),y0=ground(x0,z0)
        const y=walkStep(x0,z0,y0,x1,z1)
        if(y===null)blocked++;else maxGroundJump=Math.max(maxGroundJump,Math.abs(y-y0))
        minR=Math.min(minR,ovalRadius(x1,z1));steps++
      }
    }
    routes.push({dir,offset,steps,blocked,minCentreDistanceM:minR,maxGroundJumpM:maxGroundJump})
  }
  const [cx,cz]=fountainCentre, datum=ground(cx,cz)+basinDatum
  const m=createAlexanderSquare(ground);const g=m.group;g.updateMatrixWorld(true)
  let blockRadial=0,lateral=0,bottomMarginM=Infinity,steps=720
  const yToe=datum+rimProfile.at(-1)[1]
  for(let i=0;i<steps;i++){
    const a=i*Math.PI*2/steps,x=Math.cos(a),z=Math.sin(a)*northScale
    const X=r=>cx+x*r,Z=r=>cz+z*r
    if(walkStep(X(4.73),Z(4.73),ground(X(4.73),Z(4.73)),X(4.46),Z(4.46))===null)blockRadial++
    if(walkStep(X(4.8),Z(4.8),ground(X(4.8),Z(4.8)),X(4.48)-.02*z,Z(4.48)+.02*x)===null)lateral++
    bottomMarginM=Math.min(bottomMarginM,ground(X(capRadius),Z(capRadius))-yToe)
  }
  const wingA=g.getObjectByName('Ближнее крыло'),wingB=g.getObjectByName('Дальнее крыло')
  const h1=new T.Box3().setFromObject(wingA),h2=new T.Box3().setFromObject(wingB)
  let triangles=0;g.traverse(o=>{const t=o.geometry?.index?.count??o.geometry?.attributes?.position?.count??0;triangles+=t/3})
  return { source:source.source, lengthM:trail.length, mappedPoints:trail.path.length, routeError,
    routes, rimChecks:steps, blocked: {radial:blockRadial, diagonal:lateral}, bottomMarginM,
    mappedWallRadiusM:[Math.min(...fountainRing.map(p=>ovalRadius(...p))),Math.max(...fountainRing.map(p=>ovalRadius(...p)))],
    wingVerticalSpanM:[h1.max.y-h1.min.y,h2.max.y-h2.min.y], triangulation:triangles, frogs:g.getObjectByName('Шесть лягушек')?.children.length,
    dayDemoJetCount:m.sources.length, views:visitFor('alexander-square').views.map(v=>{
      const [x,z,h,X,Z,t]=v.pose
      return {title:v.title,eyeM:h,valid:pass(x,z),minimumR:ovalRadius(x,z),directionDeg:(Math.atan2(X-x,z-Z)*180/Math.PI+360)%360,focusM:t}
    })
  }
}
if(process.argv[1]?.endsWith('/alexander-audit.mjs')) console.log(JSON.stringify(measure(),null,2))
