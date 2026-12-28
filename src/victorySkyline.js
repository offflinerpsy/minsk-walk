// One mapped communications tower, not the solid 54-floor block suggested
// by a generic extrusion. Heights of individual lattice sections are estimates.
// OSM way 1158101395; Andy 93, Minsk_old_tv_tower.jpg, April 2010.
import * as T from 'three'
export function victorySkyline(b) {
  const g=new T.Group(), grey=new T.MeshLambertMaterial({color:0xc7bfb0}),
    red=new T.MeshLambertMaterial({color:0x9a5250}), up=new T.Vector3(0,1,0)
  const beam=(a,b,r,m)=>{
    const delta=new T.Vector3().subVectors(b,a)
    const o=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),5),m)
    o.position.addVectors(a,b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(up,delta.normalize());g.add(o)
  }
  const h=b[2],ring=(y,w)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,c])=>new T.Vector3(a*w,y*h,c*w))
  g.rotation.y=.70
  const levels=[[0,10.7],[.11,8.9],[.22,7],[.33,5.2],[.44,3.9],[.55,2.8],[.66,2],[.77,1.65],[.86,1.5],[.92,1.35]]
  let prev=ring(...levels[0])
  for(const [k,[y,w]] of levels.slice(1).entries()){
    const next=ring(y,w),mat=k%2?grey:red
    for(let i=0;i<4;i++){
      const j=(i+1)%4;beam(prev[i],next[i],.24,mat);beam(prev[i],next[j],.105,mat)
      beam(prev[j],next[i],.105,mat);beam(next[i],next[j],.15,mat)
    }
    prev=next
  }
  for(const y of [.89,.92]) {
    const deck=new T.Mesh(new T.CylinderGeometry(4,4,.60,14),red);deck.position.y=y*h;g.add(deck)
  }
  beam(new T.Vector3(0,.92*h,0),new T.Vector3(0,h,0),.32,grey)
  return g
}
