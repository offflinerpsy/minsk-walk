import * as T from 'three'
import {minskTime} from './minskTime.js'

// Pierced eye, flared counterweight and a tapered point in dial coordinates.
function openHand(){
  const p=new T.Shape()
  p.moveTo(0,1)
  p.lineTo(-.45,.825);p.lineTo(-.26,.8);p.lineTo(-.29,.737)
  p.bezierCurveTo(-1.78,.704,-1.58,.592,-.32,.573)
  p.lineTo(-.51,-.113)
  p.bezierCurveTo(-2.18,-.285,2.18,-.285,.51,-.113)
  p.lineTo(.32,.573)
  p.bezierCurveTo(1.58,.592,1.78,.704,.29,.737)
  p.lineTo(.26,.8);p.lineTo(.45,.825);p.closePath()
  const hole=new T.Path()
  hole.absellipse(0,.655,.63,.051,0,Math.PI*2,true)
  p.holes.push(hole)
  return new T.ExtrudeGeometry(p,{depth:.018,curveSegments:6,bevelEnabled:false})
}
export function handAngles({hour,minute}){
  return [-Math.PI*((hour%12)+minute/60)/6,-Math.PI*minute/30]
}
export function installHallHands(scene,model){
  model.updateMatrixWorld(true)
  const faces=model.getObjectsByProperty('name','hall-clock').map(o=>o.matrixWorld.clone())
  if(faces.length!==4)throw Error('City Hall requires four dials')
  const mesh=new T.InstancedMesh(openHand(),new T.MeshStandardMaterial({
    color:0x1c1a21,metalness:.23,roughness:.52,side:T.DoubleSide
  }),faces.length*2)
  mesh.name='Минск · стрелки ратуши'
  mesh.receiveShadow=true
  scene.add(mesh)
  let last
  function update(ms){
    const time=minskTime(ms)
    if(time===last)return false
    last=time
    const hands=handAngles(time).map((angle,i)=>new T.Matrix4()
      .makeRotationZ(angle)
      .scale(new T.Vector3(i?.049:.067,i?.81:.568,1))
      .setPosition(0,0,i?.205:.155))
    const transform=new T.Matrix4()
    for(const [i,face] of faces.entries())
      for(const [k,hand] of hands.entries())mesh.setMatrixAt(i*2+k,transform.multiplyMatrices(face,hand))
    mesh.instanceMatrix.needsUpdate=true
    mesh.computeBoundingSphere()
    return true
  }
  update()
  scene.userData.updateHallHands=update
  return mesh
}
