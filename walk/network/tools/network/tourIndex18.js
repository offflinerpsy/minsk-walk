// The first stop of a tour must not depend on the gallery's display order.
export function tourIndex(groups){
 const destinations=new Map(),entries=new Map()
 for(const [,rows,key] of groups){
  if(key){
   if(!rows.length||destinations.has(key))throw Error('Invalid tour '+key)
   destinations.set(key,rows[0][0])
  }
  for(let index=0;index<rows.length;index++){
   const id=rows[index][0]
   if(entries.has(id))throw Error('Duplicate view '+id)
   entries.set(id,{rows,key,index})
  }
 }
 return {entries,first(key){
   if(!destinations.has(key))throw Error('Unknown tour '+key)
   return destinations.get(key)
 }}
}
