import * as T from 'three'

// Absolute local shoe positions, relative to the bus frame, during one climb.
export const stepStart = -1.90, stepEnd = -.75, floor = .34, sidewalk = .14
const limit=(t)=>Math.max(0,Math.min(1,t)), smooth=t=>{t=limit(t);return t*t*(3-2*t)}
const blend=(a,b,t)=>a+(b-a)*t
const stepX = [[0,stepStart],[.37,-1.67],[.73,-1.14],[1,stepEnd]]
const stepY = [[0,sidewalk],[.37,.205],[.73,.345],[1,floor]]
function keyframes(table,p) {
 for(let i=1;i<table.length;i++) if(p<=table[i][0]){
  const [a,x]=table[i-1],[b,y]=table[i];return blend(x,y,smooth((p-a)/(b-a)))
 }
 return table.at(-1)[1]
}
export const thresholdBody = p => [keyframes(stepX,p),keyframes(stepY,p)]
function swing(u,from,to,fromY,toY,clearance) {
 u=limit(u)
 if(u===0)return [from,fromY]; if(u===1)return [to,toY]
 // Raise the toe first, transfer above the step, then land heel and sole
 // on the next support. The ranges leave a finite pause with both shoes down.
 let high=clearance
 if(u<.22)high=blend(fromY,clearance,smooth(u/.22))
 else if(u>.82)high=blend(clearance,toY,smooth((u-.82)/.18))
 return [blend(from,to,smooth((u-.15)/.66)),high]
}
const surfaceShoes = p => {
  const outer=stepStart+.024, inner=stepEnd+.024
  return [
    p<.39?swing(p/.36,outer,-1.018,sidewalk,floor,.455):
      p<.86?[-1.018,floor]:swing((p-.86)/.14,-1.018,inner,floor,floor,.391),
    p<.39?[outer,sidewalk]:swing((p-.39)/.45,outer,inner,sidewalk,floor,.46),
  ]
}
export const stationRiderDimensions = Object.freeze({
 torso:[.36,.73,.35],head:[.226,.226,.226],
 'left arm':[.071,.54,.11],'right arm':[.071,.54,.11],
 'left thigh':[.128,.38,.155],'right thigh':[.128,.38,.155],
 'left calf':[.106,.36,.13],'right calf':[.106,.36,.13],
 'left shoe':[.125,.095,.22],'right shoe':[.125,.095,.22],
})
const up=new T.Vector3(0,1,0), plain=[0,0,0,1]
const vec=(x,y,z)=>new T.Vector3(x,y,z)
function part(p, q=plain, length=null) {return {p,q,length}}
function bone(a,b) {
 const delta=b.clone().sub(a)
 const length=delta.length(),q=new T.Quaternion().setFromUnitVectors(up,delta.normalize()).toArray()
 return part(a.clone().lerp(b,.5).toArray(),q,Math.max(.02,length+.028))
}
// The simulator and the browser share this sole/limb pose. Child meshes have
// box dimensions above (head uses a sphere inside that box) and real pivots.
export function stationRiderPose(rider,time) {
 const [x,y,z]=rider.local, s=rider.step, climb=Number.isFinite(s)
 const parts={torso:part([0,1.15,0]),head:part([0,1.68,0])}, contacts=[]
 const feet=climb?surfaceShoes(s):null
 for(const [i,key] of ['left','right'].entries()){
  const sign=i===0?-1:1, side=.096*sign
  const swingPhase=rider.phase==='boarding'&&!climb?Math.sin(time*10.5)*sign:0
  const dz=climb?feet[i][0]-x:.024+swingPhase*.04
  const fy=climb?feet[i][1]-y:Math.max(0,swingPhase)*.025
  parts[key+' shoe']=part([side,fy+.0475,dz])
  const ankle=vec(side,fy+.099,dz-.026),hip=vec(side,.805,0)
  const knee=hip.clone().lerp(ankle,.48)
  // Bend toward the toe while lifting. Align a planted support beneath the hip.
  knee.z+=climb?Math.min(.14,Math.max(.021,fy*.37+.037)):.035
  parts[key+' thigh']=bone(knee,hip)
  parts[key+' calf']=bone(ankle,knee)
  parts[key+' arm']=part([sign*.175,1.08,0],new T.Quaternion().setFromAxisAngle(vec(1,0,0),
    climb?sign*.08:swingPhase*.14).toArray())
  contacts.push({foot:key,y:y+fy,longitudinal:climb?feet[i][0]:null})
 }
 return {origin:[x,y,z],yaw:rider.yaw,parts,contacts}
}
