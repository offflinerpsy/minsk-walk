// Metres in the project coordinate system. No field-survey claim.
import * as T from 'three'
import {pathToFileURL} from 'node:url'
import {city,ground,surface} from '../src/geo.js'
import {neighbourElevation} from '../src/bogdanovichDetails.js'
import {bakeLandmark,landmarkMaterial} from '../src/blocks.js'
import {visitFor} from '../src/visitData.js'
const round=v=>+v.toFixed(5),vec=(x,y,z)=>new T.Vector3(x,y,z)
const bounds=m=>{m.updateMatrix();m.geometry.computeBoundingBox();return m.geometry.boundingBox.clone().applyMatrix4(m.matrix)}
const intersects=(a,b)=>a.intersectsBox(b)
export function inspect9A(){
  const b=city.buildings.find(b=>b[0]===25327515),r=b[1][0],scope=new T.Group();let g,width
  for(let j=0;j<r.length-2;j+=2){
    const [x,z,X,Z]=r.slice(j,j+4),w=Math.hypot(X-x,Z-z),h=neighbourElevation(b[0],w,(X-x)/w,(Z-z)/w);if(!h)continue
    h.position.set((x+X)/2,ground(b.cx,b.cz),(z+Z)/2);h.rotation.y=Math.atan2(Z-z,x-X);scope.add(h)
    if(h.getObjectByName('9a-perforated-gable')){g=h;width=w}
  }
  scope.updateMatrixWorld(true)
  const by=name=>g.children.filter(m=>m.name===name)
  const rails=by('9a-ladder-rail'),rungs=by('9a-rung'),stays=by('9a-ladder-standoff'),
    plates=by('9a-ladder-anchor-plate'),pier=by('9a-centre-pier')[0],grating=by('9a-deck-open-iron'),
    union=by('9a-landing-crossmember')[0],returns=by('9a-rim-return'),
    parts=g.children.filter(m=>m.name.startsWith('9a-window-')),glass=by('9a-window-pane'),
    dist=(a,b)=>{let pa=bounds(a),pb=bounds(b);return Math.max(0,pa.min.z-pb.max.z)},
    hit=(a,b)=>intersects(bounds(a),bounds(b)),contacts=(m,arr)=>arr.filter(a=>hit(m,a)).length,
    bay=m=>({bay:m.userData.bay,x:round(bounds(m).getCenter(vec()).x),width:round(bounds(m).max.x-bounds(m).min.x)}),
    sets=[['rails',rails],['rungs',rungs],['wallStays',stays]],sections=[
      ['allWindowParts',parts],['sills',by('9a-window-sill')],['crossbars',by('9a-window-crossbar')],['mullions',by('9a-window-mullion')]
    ]
  const tests=sets.flatMap(([who,objects])=>sections.map(([what,parts])=>({
    objects:who,against:what,pairs:objects.length*parts.length,
    intersections:objects.reduce((s,a)=>s+contacts(a,parts),0),
    conservativeClearanceZ:round(Math.min(...objects.flatMap(a=>parts.map(p=>dist(a,p)))))
  })))
  const cast=new T.Raycaster(),world=p=>g.localToWorld(p.clone()),visible=(cam,m,p)=>{
    let o=world(p)
    cast.set(cam,o.sub(cam).normalize())
    return cast.intersectObjects(scope.children,true)[0]?.object===m
  }
  // Screen rays trace the actual facade triangles from both walking poses.
  // Grating, standoffs, rungs and crossbars can mask individual sample rays.
  const cameras=[0,6].map(i=>{
    const [x,z,h]=visitFor('bogdanovich').views[i].pose,eye=vec(x,surface(x,z)+h,z)
    const panes=glass.map(m=>{const a=bounds(m),pt=a.getCenter(vec());let clear=0,n=0
      for(let u=1;u<=9;u++)for(let v=1;v<=12;v++){
        const p=vec(T.MathUtils.lerp(a.min.x,a.max.x,u/10),T.MathUtils.lerp(a.min.y,a.max.y,v/13),a.max.z)
        clear+=Number(visible(eye,m,p));n++
      }
      return{bay:m.userData.bay,visible:clear,sampled:n}
    })
    const stiles=rails.map(m=>{const a=bounds(m),mid=a.getCenter(vec());let clear=0,n=0
      for(let k=1;k<=100;k++){
        clear+=Number(visible(eye,m,vec(mid.x,T.MathUtils.lerp(a.min.y,a.max.y,k/101),a.max.z)));n++
      }return{visible:clear,sampled:n}
    })
    return {view:i+1,panes,stiles}
  })
  // Verify that prior intervals survive the same world-space Float32 baking
  // used by the renderer: match every emitted vertex with its source, in order.
  const batchScene=new T.Scene()
  bakeLandmark(batchScene,scope,landmarkMaterial({value:null},{value:0},{value:0}))
  const buf=batchScene.children[0].geometry.attributes.position
  const local=new T.Vector3(),emitted=new T.Vector3();let cursor=0,maxError=0,checked=0
  scope.traverse(m=>{
    if(!m.isMesh)return
    const p=m.geometry.attributes.position,idx=m.geometry.index,count=idx?.count||p.count
    if(m.parent===g&&m.name.startsWith('9a-'))
      for(let i=0;i<count;i++){
        local.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(m.matrixWorld)
        emitted.fromBufferAttribute(buf,cursor+i)
        maxError=Math.max(maxError,local.distanceTo(emitted));checked++
      }
    cursor+=count
  })
  const batch={checkedVertices:checked,allVertices:cursor,emittedVertices:buf.count,maxWorldResidualMetres:+maxError.toFixed(10)}
  return {batch,basis:'local triangles of the model; not field measurements',width:round(width),
    counts:{openings:by('9a-lower-wall-four-holes')[0].geometry.parameters.shapes.holes.length,glass:glass.length,
      segmentalHeads:by('9a-window-head').length,separateHoods:by('9a-window-hood').length,rails:rails.length,rungs:rungs.length,stays:stays.length},
    bays:glass.map(bay),extents:{railZ:[round(bounds(rails[0]).min.z),round(bounds(rails[0]).max.z)],sillZMax:round(bounds(by('9a-window-sill')[0]).max.z),
      railY:[round(bounds(rails[0]).min.y),round(bounds(rails[0]).max.y)],
      landingY:[round(bounds(union).min.y),round(bounds(union).max.y)]},
    tests,connections:{railsTouchLanding:rails.map(m=>hit(m,union)),eachRungTouchesBothRails:rungs.map(m=>contacts(m,rails)),
      eachStayTouchesRail:stays.map(m=>contacts(m,rails)),eachStayTouchesWallPlate:stays.map(m=>contacts(m,plates)),
      eachPlateTouchesSolidPier:plates.map(m=>hit(m,pier)),landingTouchesSides:contacts(union,returns),
      landingTouchesDeck:contacts(union,grating)},cameras}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(inspect9A(),null,2))
