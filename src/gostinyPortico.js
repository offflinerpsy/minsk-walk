// Local X follows the façade; local +Z faces the square. The floor of the
// imported building remains level, but the pavement crosses it on a slope.
import * as T from 'three'
import {city, ground} from './geo.js'
export const gostinyFrontPlacement = [-66.70, 301.13, 2.079]
const [ox,oz,angle]=gostinyFrontPlacement
const building=city.buildings.find(b=>b[0]===25387237)
const datum=ground(building.cx,building.cz)
const c=Math.cos(angle), s=Math.sin(angle)
function grade(x,z) {
  return ground(ox+x*c+z*s,oz-x*s+z*c)-datum
}

// A closed solid with a level top. Its four lower corners follow the site
// grade with a small concealed toe. No separate floating strips or decals.
function footing(x0,x1,z0,z1,top) {
  const geo=new T.BoxGeometry(1,1,1),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)<0?x0:x1, z=p.getZ(i)<0?z0:z1
    p.setXYZ(i,x,p.getY(i)<0?grade(x,z)-0.18:top,z)
  }
  geo.computeVertexNormals()
  return geo
}
export const plinthTop=1.26
export function addGostinyFootings(add) {
  // The original photograph has a continuous warm-toned pedestal beneath
  // EACH pair, never a continuous podium across the entrance.
  const jamb=1.29, edge=5.59, back=1.94, toe=5.24
  for(const [a,b] of [[-edge,-jamb],[jamb,edge]]) {
    add(footing(a,b,back,toe,plinthTop),0,0,0,0xb38e80).name='gostiny-pair-plinth'
  }
  // Eight solid treads rise from sidewalk to threshold. Their perpendicular
  // risers meet without internal daylight; the upper landing meets the door.
  const front=5.53, run=.39
  for(let i=0;i<8;i++){
    const z=front-i*run, y=plinthTop-(7-i)*.18
    // Extend the last landing to the door rather than inventing a passage.
    add(footing(-jamb,jamb,i===7?back:z-run,z,y),0,0,0,i%2?0x827f73:0x928f82).name='gostiny-stair-tread'
  }
}
