// The static stones, feathers and frogs used to submit one draw per small piece,
// even hundreds of metres from the walk. Batch opaque, untextured static meshes
// with identical materials and shadow flags. Keep custom-shader granite, animated
// points and the reflector as authored. No distance masking or triangle removal.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export function batchFountain(root) {
  const batches = new Map()
  root.updateWorldMatrix(true,true)
  const inverse = root.matrixWorld.clone().invert()
  root.traverse(o=>{
    if(!o.isMesh || !o.visible || !o.material?.isMeshStandardMaterial || o.material.transparent || o.material.map || Object.hasOwn(o.material,'onBeforeCompile')) return
    const key=[o.material.uuid,o.castShadow,o.receiveShadow].join('/')
    if(!batches.has(key)) batches.set(key,[])
    batches.get(key).push(o)
  })
  for(const meshes of batches.values()){
    if(meshes.length<2) continue
    const parts=meshes.map(o=>{
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
      // Only normals and coordinates affect these untextured uniform materials.
      for(const key of Object.keys(g.attributes)) if(!['position','normal'].includes(key)) g.deleteAttribute(key)
      return g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
    })
    const merged=mergeGeometries(parts,false)
    if(!merged) throw Error('Static fountain batch is incompatible')
    merged.computeBoundingSphere()
    const m=new T.Mesh(merged,meshes[0].material)
    m.name='Static fountain batch: '+meshes.length
    m.castShadow=meshes[0].castShadow;m.receiveShadow=meshes[0].receiveShadow
    for(const o of meshes) o.removeFromParent()
    root.add(m)
    for(const g of parts) g.dispose()
  }
}
