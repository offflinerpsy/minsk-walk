import * as T from 'three'
import { minskTime } from './minskTime.js'

// Call after placing the Gates, before flattening their static geometry.
// Moving the original meshes preserves the dial's local axes and leaves
// no fixed replica in the wall batch.
export function installGateHands(scene, model) {
  const hour = model.children.find(o => o.userData.gateHand === 'hour')
  const minute = model.children.find(o => o.userData.gateHand === 'minute')
  if (!hour || !minute) return
  model.updateWorldMatrix(true, false)
  scene.updateWorldMatrix(true, false)
  const dial = new T.Group()
  dial.name = 'Gates of Minsk clock'
  dial.matrixAutoUpdate = false
  dial.matrix.copy(scene.matrixWorld).invert().multiply(model.matrixWorld)
  dial.add(hour, minute)
  scene.add(dial)

  let previous
  function update(epochMs) {
    const time = minskTime(epochMs)
    const key = (time.hour % 12) * 60 + time.minute
    if (key === previous) return
    previous = key
    hour.rotation.z = -2 * Math.PI * key / 720
    minute.rotation.z = -2 * Math.PI * time.minute / 60
  }
  scene.userData.updateGateHands = update
  update()
  return dial
}
