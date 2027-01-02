import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {ground} from '../../src/geo.js'
import {facades15} from '../tools/network/facades15.js'
import {shellGeometry} from '../tools/network/virtual-3d-cells.js'
import {footRoom} from '../tools/network/roam11.js'
import {blocksPark} from '../tools/network/park12.js'
import {inventory} from '../tools/network/signals11.js'
import {lampLayout} from '../tools/network/furniture11.js'
import green from '../data/green11.json' with {type:'json'}
import trees from '../data/outer-trees.json' with {type:'json'}
import shell from '../data/city-shell.json' with {type:'json'}
import display from '../data/map-display.json' with {type:'json'}
import marked from '../data/crossing-stripes.json' with {type:'json'}

const targets={
  'portal-storefront':[761421092,-4],'portal-education':[925460783,-4],
  'portal-workplace':[1252401891,-4],'portal-hotel':[337003258,-4],
  'portal-campus':[273743938,-4],'portal-display':[761421092,10],
  'portal-offices':[1252401891,6]
}
const at=(x,z,y)=>new T.Vector3(x,ground(x,z)+y,z)
test('seven portal shots face the intended exterior glass and clear fixed obstacles',()=>{
  const map={...display,marked},move=footRoom(shell,map),inv=inventory(map)
  const lamps=lampLayout(inv,{...shell,trees},map)
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  assert.equal(facades15.length,7)
  assert.deepEqual(new Set(facades15.map(f=>f[0])),new Set(Object.keys(targets)))
  for(const [id,,[x,z,h,X,Z,H],zoom,sun,note,duration] of facades15){
    const [way,type]=targets[id]
    assert.ok(zoom>0&&[0,1,2,3].includes(sun)&&note.length>0&&duration===4200)
    assert.notEqual(move(x,z,ground(x,z),x,z),null,id+' eye')
    assert.equal(inv.paved(x,z,.25),false,id+' road')
    assert.equal(blocksPark(x,z,X,Z),false,id+' bench')
    const eye=at(x,z,h),target=at(X,Z,H),dir=target.clone().sub(eye)
    const length=dir.length(),ray=new T.Raycaster(eye,dir.normalize(),0,length+.04)
    const line=new T.Line3(new T.Vector3(x,0,z),new T.Vector3(X,0,Z))
    const p=new T.Vector3(),q=new T.Vector3()
    function clear(u,v,radius,name){
      if(Math.abs(u-x)>length+radius||Math.abs(v-z)>length+radius)return
      p.set(u,0,v)
      assert.ok(line.closestPointToPoint(p,true,q).distanceTo(p)>radius,id+' '+name+' at '+u+','+v)
    }
    for(const {X:u,Z:v} of lamps(x,z))clear(u,v,.32,'lamp')
    for(const marker of inv.markers)clear(marker.x,marker.z,.45,'signal')
    const rows=[]
    for(let i=Math.floor(x/300)-1;i<=Math.floor(x/300)+1;i++)
      for(let j=Math.floor(z/300)-1;j<=Math.floor(z/300)+1;j++){
        const key=i+','+j
        for(const [,a,b] of trees.tiles[key]||[])clear(a/10,b/10,2,'mapped trunk')
        for(const row of shell.tiles[key]||[]){
          // Cull by outline bounds before asking for neighbouring shell geometry.
          let left=Infinity,right=-Infinity,near=Infinity,far=-Infinity
          const ring=row[4]
          for(let k=0;k<ring.length;k+=2){
            left=Math.min(left,ring[k]/10);right=Math.max(right,ring[k]/10)
            near=Math.min(near,ring[k+1]/10);far=Math.max(far,ring[k+1]/10)
          }
          const r=length+10
          if(left<=x+r&&right>=x-r&&near<=z+r&&far>=z-r)rows.push(row)
        }
      }
    for(let i=Math.floor(x/green.cell)-1;i<=Math.floor(x/green.cell)+1;i++)
      for(let j=Math.floor(z/green.cell)-1;j<=Math.floor(z/green.cell)+1;j++){
        const bytes=Buffer.from(green.tiles[i+','+j]||'','base64')
        for(let k=0;k<bytes.length;k+=3)
          clear(i*green.cell+bytes[k]/2,j*green.cell+bytes[k+1]/2,bytes[k+2]>>3?1.6:(H>2?6:2),'greenery')
      }
    const intended=rows.find(row=>row[0]===way)
    const mesh=new T.Mesh(shellGeometry([intended]),material)
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit&&hit.face.normal.dot(dir)<-.55,id+' outside')
    assert.equal(mesh.geometry.attributes.districtDetail.getX(hit.face.a),type,id+' glass')
    assert.ok(Math.abs(hit.distance-length)<.035,id+' sightline')
    const others=shellGeometry(rows.filter(row=>row!==intended))
    if(others){
      assert.equal(ray.intersectObject(new T.Mesh(others,material),false).length,0,id+' adjacent shell')
      others.dispose()
    }
    mesh.geometry.dispose()
  }
  material.dispose()
})
