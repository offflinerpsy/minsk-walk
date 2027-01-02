// Build time only. Routes end at existing outdoor vertices. No link from a
// vertex to the POI, or along the remaining part of the approach, is added.
const distance=([x,z],[X,Z])=>Math.hypot(x-X,z-Z)
function check(ok,ref){
 if(!ok)throw Error('Invalid OSM approach '+ref)
}
export function reach22(graph,catalog,existing=[]){
 const used=new Set(existing.map(r=>r.key)),out=[]
 const wanted=new Set(catalog.sites.map(({node,neighbor})=>Math.min(node,neighbor)*graph.n+Math.max(node,neighbor)))
 graph.pairs((a,b)=>wanted.delete(Math.min(a,b)*graph.n+Math.max(a,b)))
 check(!wanted.size,'edge')
 for(const {site,name,gate,entrance,ring,fee,node,neighbor,meters,proof,matches} of catalog.sites){
   const first=proof[0],last=proof.at(-1)
   check(['footway','path'].includes(first[1])&&node!==neighbor,site)
   check(distance(graph.coord(neighbor),first[4])<.0071&&distance(graph.coord(node),first[5])<.0071,site)
   check(last[3]===gate&&ring.some(p=>distance(p,last[5])===0),site)
   check(entrance.barrier==='gate'||['yes','main'].includes(entrance.entrance),site)
   let gap=0
   for(let j=1;j<proof.length;j++){
     const [way,kind,from,,a,b]=proof[j]
     check((kind==='footway'||(kind==='track'&&way===529627553))&&from===proof[j-1][3]&&distance(a,proof[j-1][5])===0,site)
     gap+=distance(a,b)
   }
   check(Math.abs(gap-meters)<.000051&&gap<=60,site)
   const groups=new Map()
   for(const [key,title,type] of matches){
     check(!used.has(key),key)
     used.add(key)
     const label=title.trim().normalize('NFC')
     if(!groups.has(label)){
       const prefix=label===name?name:label+' · '+name
       const row={key,title:prefix+(gap?' · снаружи':' · у входа'),type,node,
         offset:Math.round(gap),site,gate,aliases:[]}
       if(fee==='yes')row.fee=true
       if(proof.some(p=>p[1]==='track'))row.track=true
       groups.set(label,row)
     }
     groups.get(label).aliases.push(key)
   }
   out.push(...groups.values())
 }
 return out.sort((a,b)=>a.title.localeCompare(b.title,'ru'))
}
