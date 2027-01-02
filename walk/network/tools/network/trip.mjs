// Keep directional stop positions separate. Only complete relations are indexed.
// A terminal may be searchable as a destination but have no onward boarding.
export function createStopSearch(transit) {
  const names = {bus:'Автобус',trolleybus:'Троллейбус',tram:'Трамвай',metro:'Метро'}
  const clean = text => text.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  const nodes = new Map(transit.nodes.map(n=>[n.id,n]))
  const index = new Map()
  for(const line of transit.lines) {
    line.stops.forEach((id,i)=>{
      if(!index.has(id)) index.set(id,{...nodes.get(id),from:[],to:[]})
      const p=index.get(id), role=line.roles?.[i]
      const info={mode:line.mode,ref:line.ref,title:names[line.mode]+' '+line.ref}
      if(i<line.stops.length-1 && role!=='stop_exit_only')
        p.from.push({...info,via:nodes.get(line.stops[i+1]).name})
      if(i>0 && role!=='stop_entry_only')
        p.to.push({...info,via:nodes.get(line.stops[i-1]).name})
    })
  }
  const collator=new Intl.Collator('ru',{numeric:true})
  const sorted=[...index.values()].sort((a,b)=>collator.compare(a.name,b.name)||a.id-b.id)
  for(const p of sorted) {
    p.aliases=[...new Set([p.name,p.nameBe,p.sourceName].filter(Boolean).map(clean))]
    for(const k of ['from','to']) {
      const list=p[k]
      list.sort((a,b)=>collator.compare(a.title,b.title))
      const groups=new Map()
      for(const {via,mode,ref} of list) {
        if(!groups.has(via))groups.set(via,new Map())
        const byMode=groups.get(via)
        if(!byMode.has(mode))byMode.set(mode,new Set())
        byMode.get(mode).add(ref)
      }
      p[k+'Text']=[...groups].map(([via,modes])=>[...modes].map(([mode,refs])=>
        names[mode]+' '+[...refs].join(', ')).join(' · ')+(k==='from'?' → ':' ← ')+via)
      p[k+'Index']=clean(list.map(v=>v.title).join(' '))
    }
  }
  function find(query,side,mode='') {
    const q=clean(query),parts=q.split(' ')
    const exact=[],prefix=[],other=[]
    for(const p of sorted) {
      if(!p[side].length || (mode && !p[side].some(l=>l.mode===mode)))continue
      const id=String(p.id)
      if(id===q || p.aliases.includes(q)) exact.push(p)
      else if(p.aliases.some(n=>n.startsWith(q))) prefix.push(p)
      else if(parts.every(t=>p.aliases.some(n=>n.includes(t)) || p[side+'Index'].split(' ').includes(t))) other.push(p)
    }
    return [...exact,...prefix,...other]
  }
  return {index,find}
}
