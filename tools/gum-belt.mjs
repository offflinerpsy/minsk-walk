// Measure the *rendered* four low Lenin belt boxes, not the navigation rectangle.
import * as T from 'three'
import {avenueModels} from '../src/avenue.js'
import {ground,surface,walkStep} from '../src/geo.js'
import {gumWorld,gumLocal} from '../src/gumSite.js'
import {pathToFileURL} from 'node:url'
export function beltReport() {
  const g=avenueModels.find(p=>p.id==='gum').make();g.position.y=ground(43,716);g.updateMatrixWorld(true)
  const side=g.children.find(p=>p.isGroup && Math.abs(p.rotation.y-Math.PI/2)<1e-8 && p.position.x>50)
  const belts=[]
  for(const m of side.children.filter(p=>p.isMesh && p.geometry.type==='BoxGeometry' && p.scale.x>30 && p.position.y<2)){
    m.geometry.computeBoundingBox()
    const {min,max}=m.geometry.boundingBox
    const p=[]
    for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
      const a=m.localToWorld(new T.Vector3(x,y,z));p.push([...gumLocal(a.x,a.z),a.y])
    }
    belts.push({min:[0,1,2].map(i=>Math.min(...p.map(v=>v[i]))),max:[0,1,2].map(i=>Math.max(...p.map(v=>v[i])))})
  }
  if(belts.length!==4)throw Error('Expected 4 distinct physical belt meshes; got '+belts.length)
  const radius=.18,eye=1.77
  function testPath(name,initial,segments,stopOnBlock=true){
    let uv=initial,xy=gumWorld(...uv),floor=surface(...xy)
    const result={name,requested:0,accepted:0,blocked:0,eyeIn:0,bodyIn:0,capsuleIn:0,firstEye:null,firstBody:null}
    for(const [end,n] of segments){
      const start=[...uv]
      for(let k=1;k<=n;k++){
        const to=start.map((a,j)=>a+(end[j]-a)*k/n),xz=gumWorld(...to)
        const h=walkStep(...xy,floor,...xz);result.requested++
        if(h===null){result.blocked++;if(stopOnBlock)return {...result,last:uv};continue}
        uv=to;xy=xz;floor=h;result.accepted++
        const vertical=b=>floor+eye>=b.min[2]&&floor<=b.max[2]
        const dist=b=>Math.hypot(...uv.map((a,j)=>Math.max(0,b.min[j]-a,a-b.max[j])))
        const hits=belts.filter(b=>dist(b)<1e-9&&vertical(b))
        const atEye=hits.find(b=>floor+eye<=b.max[2])
        if(atEye){result.eyeIn++;result.firstEye??={uv:[...uv],world:xz,y:floor+eye,bottom:atEye.min[2],top:atEye.max[2]}}
        if(hits.length){result.bodyIn++;result.firstBody??={uv:[...uv],height:[Math.min(...hits.map(b=>b.min[2]-h)),Math.max(...hits.map(b=>b.max[2]-h))]}}
        if(belts.some(b=>vertical(b)&&dist(b)<radius-1e-8))result.capsuleIn++
      }
    }
    return {...result,last:uv}
  }
  const cases=[
    testPath('review-rear-120',[56,0],[[[56,-1.90],38],[[53.54,-1.90],82]]),
    testPath('review-front',[54.25,36],[[[54.25,33.42],86]])
  ]
  for(const [label,v,sign] of [['rear',-1.80,-1],['front',33.26,1]]){
    for(const u of [53.85,54,54.17,54.29,54.42]){
      for(const du of [-1.1,0,1.1])cases.push(testPath(label+'-end-on-'+u+'-'+du,[u+du,v+sign*2.6],[[[u,v],96]]))
    }
    for(const dv of [-.18,0,.18])for(const slope of [-.7,0,.7]){
      cases.push(testPath(label+'-side-on-'+dv+'-'+slope,[56.4,v+dv+slope],[[[53.82,v+dv],96]]))
    }
  }
  // Along the public pavement, around both *physical* ends, then back by the same route.
  const walkways=[]
  for(const u of [55.3,55.65,56.05])for(const margin of [.8,1.15]){
    const route=[[53.15,-1.8-margin],[u,-1.8-margin],[u,33.26+1.7+margin],[50,33.26+1.7+margin]]
    for(const points of [route,[...route].reverse()])walkways.push(testPath('pavement',points[0],points.slice(1).map((to,j)=>[to,Math.ceil(Math.hypot(to[0]-points[j][0],to[1]-points[j][1])/.055)])))
  }
  return {meshCount:belts.length,bodyRadius:radius,eyeHeight:eye,belts,cases,walkways}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(beltReport(),null,2))
