import {Scene, Vector3, PerspectiveCamera} from 'three'
import {ground} from '../src/geo.js'
import {center,ringPose,ringLength} from '../src/additions/vianok-layout.js'
import {installVianok} from '../src/additions/vianok-fountain.js'
const scene=new Scene(), f=installVianok(scene,ground,[null,null]), triangles=[]
scene.updateMatrixWorld(true)
const color={coping:[154,99,86],'basin-base':[122,92,82],'basin-floor':[96,102,88],'bronze-poses':[131,154,141],'patina-details':[112,138,125],'figure-supports':[169,150,130]}
for(const o of f.group.children.filter(o=>color[o.name])){
 const g=o.geometry,v=j=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(j)).applyMatrix4(o.matrixWorld)
 for(let j=0;j<g.index.count;j+=3){const t=[v(j),v(j+1),v(j+2)];triangles.push([...t.flatMap(p=>p.toArray()),...color[o.name]])}
}
const width=720,height=420,frames=[],c=new PerspectiveCamera(55,width/height,.18,1370)
for(let i=0;i<=144;i++){
 const d=ringLength*i/144,p=ringPose(d)
 c.position.set(p[0],ground(...p)+p[2],p[1]); c.lookAt(635.5,ground(...center)+.91,36.5);c.updateMatrixWorld()
 frames.push({metres:d,eye:c.position.toArray(),view:c.matrixWorldInverse.toArray(),projection:c.projectionMatrix.toArray()})
}
console.log(JSON.stringify({width,height,metres:ringLength,triangles,frames}))
