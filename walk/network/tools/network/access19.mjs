// Build-time only. Reuse the normal split-edge representation and preserve
// all existing node numbers. No link to either road-axis stop_position.
import info from '../../data/access19.json' with {type:'json'}
import {parkAnchors} from './parkRoute12.mjs'

export function accessTargets19(graph,anchors){
  const {site,target,nodes,edges}=info
  const key='bus-'+site.id,title=site.name+' · автобус №'+site.ref
  const [mark]=parkAnchors(graph,[[key,title,target]])
  if(mark.edge!==edges[1]||mark.a!==nodes[2]||mark.b!==nodes[1]||
     anchors.some(a=>a.edge===mark.edge||a.key===key))
    throw Error('Проверьте подход к остановке '+site.name)
  const distance=Math.hypot(mark.x/100-site.sx,mark.z/100-site.sz)
  if(distance<3.5||distance>3.7)throw Error('Изменился отступ от павильона '+site.name)
  return [...anchors,{...mark,key,bus:true,node:graph.n+anchors.length,offset:+distance.toFixed(1)}]
}
