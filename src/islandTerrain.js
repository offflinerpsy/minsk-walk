import * as T from 'three'
import { hillPatch } from './islandFootprint.js'
import { ground, R, samples } from './geo.js'

// Replace (do not overlay) just the coarse DEM cells at the chapel. Coordinates
// are aligned to the existing 12.5-m cell boundaries. Both meshes share the
// full-world UVs and material, so patch textures do not shift or z-fight.
export function refineIsland(g, scene, material) {
  const { left, right, top, bottom, step } = hillPatch
  const coarseStep=2*R/(samples-1), ids=g.index.array
  for(let z=top;z<bottom;z+=coarseStep) for(let x=left;x<right;x+=coarseStep) {
    const cell=Math.round((z+R)/coarseStep)*(samples-1)+Math.round((x+R)/coarseStep)
    ids.fill(0,6*cell,6*cell+6)
  }
  const cx=(left+right)/2, cz=(top+bottom)/2
  const fine=new T.PlaneGeometry(right-left,bottom-top,Math.round((right-left)/step),
    Math.round((bottom-top)/step)).rotateX(-Math.PI/2).translate(cx,0,cz)
  const p=fine.attributes.position, uv=fine.attributes.uv
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    p.setY(i,ground(x,z)); uv.setXY(i,.5+x/(2*R),.5-z/(2*R))
  }
  fine.computeVertexNormals()
  const lawn=new T.Mesh(fine,material)
  lawn.name='Memorial slope (approximate relief)'; lawn.receiveShadow=true; scene.add(lawn)
  return lawn
}
