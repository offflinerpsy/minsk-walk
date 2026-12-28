import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {clearPin,screenExhibits} from '../src/gostinyPinLayout.js'
import {city,ground} from '../src/geo.js'
import {front} from '../src/fronts.js'
import {gostinyFrontPlacement} from '../src/gostinyPortico.js'
import {stillLens,projectSpot,locations} from '../src/visitSpots.js'
import {visitFor} from '../src/visitData.js'

const v=visitFor('gostiny-dvor'), gap=8
const cases=[[2,25387237,'columns','gostiny-portico-column',4],[4,25387321,'shopfront','gostiny-end-dome',2],[4,25387321,'shopfront','gostiny-upper-balcony',4],[4,25387321,'shopfront','gostiny-lower-balcony',3]]
const blocks=readFileSync(new URL('../src/blocks.js',import.meta.url),'utf8')
for(const [n,id,key,name,count] of cases) {
  test('Pin protection contains every vertex in the real '+key+' of Gostiny Dvor',()=>{
    const [x,z,angle]=id===25387237?gostinyFrontPlacement:blocks.match(new RegExp('\\['+id+',\\s*\\[([^\\]]+)\\]'))[1].split(',').map(Number)
    const geo=front(id),building=city.buildings.find(b=>b[0]===id)
    geo.position.set(x,ground(building.cx,building.cz),z);geo.rotation.y=angle;geo.updateMatrixWorld(true)
    const shapes=geo.children.filter(o=>o.name===name)
    assert.equal(shapes.length,count)
    for(const frame of [1,2,3,4,5]) {
      const lens=stillLens(v.views[frame-1].pose)
      const boxes=screenExhibits(key,lens,800,500,800,500)
      for(const mesh of shapes){
        const coord=mesh.geometry.attributes.position
        for(let i=0;i<coord.count;i++){
          const pt=new Vector3().fromBufferAttribute(coord,i).applyMatrix4(mesh.matrixWorld).project(lens)
          if(pt.z<0||pt.z>1||Math.abs(pt.x)>1||Math.abs(pt.y)>1)continue
          const px=(1+pt.x)*400,py=(1-pt.y)*250
          assert(boxes.some(b=>px>=b.left&&px<=b.right&&py>=b.top&&py<=b.bottom),key+' frame '+frame)
        }
      }
    }
  })
  if(name.includes('balcony')) continue
  test('Both visit lenses reserve the whole label at every width 320–1440: '+key,()=>{
    const lens=stillLens(v.views[n-1].pose),f={left:-46,right:46,top:-21,bottom:36}
    for(let width=320;width<=1440;width++){
      const height=width<800?844:875
      const w=width<=760?width:width-(width<=920?Math.min(350,Math.max(298,width*.38)):Math.min(490,Math.max(366,width*.32)))
      const h=width<=760?height*.43:height
      for(const live of [false,true]){
        const cw=live?w:Math.min(w,h*1.6),ch=live?h:cw/1.6
        lens.aspect=live?w/h:1.6;lens.fov=live?Math.min(97,Math.max(55,2*Math.atan(.735/lens.aspect)*180/Math.PI)):55;lens.updateProjectionMatrix()
        const obstacles=screenExhibits(key,lens,w,h,cw,ch)
        const spot=locations[v.id][n][0],projected=projectSpot(v,spot,lens)
        const pin=clearPin((w+projected.x*cw)/2-(spot.beside?Math.min(178,Math.max(88,cw*.17)):0),(h-projected.y*ch)/2,w,h,f,obstacles)
        assert.ok(pin,'no candidate: '+width)
        for(const b of obstacles){
          const dx=Math.max(0,b.left-pin.x-f.right,pin.x+f.left-b.right),dy=Math.max(0,b.top-pin.y-f.bottom,pin.y+f.top-b.bottom)
          assert.ok(Math.hypot(dx,dy)>=gap-1e-5,key+': '+width)
        }
      }
    }
  })
}
test('Impossible placement is explicit; a blocking control is never covered',()=>{
  const footprint={left:-43,right:43,top:-21,bottom:34},blocked={left:0,right:200,top:0,bottom:180}
  assert.equal(clearPin(25,25,150,100,footprint,[blocked]),null)
  const centre=clearPin(100,50,320,180,footprint,[blocked])
  assert(centre.x+footprint.left>=blocked.right+gap)
})
