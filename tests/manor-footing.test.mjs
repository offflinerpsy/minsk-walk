import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground,surface,pass,walkStep,R,samples,city} from '../src/geo.js'
import {manorFront,floor} from '../src/vankovich.js'
import {origin,bearing,deck,stair,toStreet,toManor,columnXs,columnZ,approach,gate,gateAngle} from '../src/manorSite.js'
import {visitFor} from '../src/visitData.js'
const EPS=1e-5
// Same grid coordinates, diagonal and per-vertex elevations as landscape.terrain.
// Ray-test actual transformed solid faces, not a recitation of design dimensions.
const plane=new T.PlaneGeometry(2*R,2*R,samples-1,samples-1).rotateX(-Math.PI/2)
const pos=plane.attributes.position
for(let i=0;i<pos.count;i++)pos.setY(i,ground(pos.getX(i),pos.getZ(i)))
const ix=plane.index.array,near=[]
for(let i=0;i<ix.length;i+=3){
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
 for(let k=0;k<3;k++){let x=pos.getX(ix[i+k]),z=pos.getZ(ix[i+k]);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)}
 if(maxX>190 && minX<225 && maxZ>211 && minZ<241)near.push(ix[i],ix[i+1],ix[i+2])
}
plane.setIndex(near)
const terrain=new T.Mesh(plane,new T.MeshBasicMaterial({side:T.DoubleSide}))
const ray=new T.Raycaster(), cast=(obj,x,z,dy)=>{
 ray.set(new T.Vector3(x,dy<0?100:-100,z),new T.Vector3(0,dy,0))
 const hit=ray.intersectObject(obj,false)[0];assert(hit,'missing mesh hit: '+[x,z,obj.name]);return hit.point.y
}
const model=manorFront()
model.position.set(origin[0],floor,origin[1]);model.rotation.y=bearing;model.updateMatrixWorld(true)
const probe=(obj,u,v)=>{
 const [x,z]=toStreet(u,v),earth=cast(terrain,x,z,-1)
 const h=cast(obj,x,z,-1),base=cast(obj,x,z,1)
 return {burial:earth-base,exposed:h-earth,walkDelta:h-surface(x,z)}
}
test('Porch is supported over its whole footprint, both ends, and lowest tread stands clear of the triangulated ground',()=>{
 for(const [i,b] of [deck,...stair].entries()){
 const obj=model.getObjectByName(i?'manor-stair-'+i:'manor-platform')
 obj.material=obj.material.clone();obj.material.side=T.DoubleSide
 let support=Infinity,reveal=Infinity,maxReveal=-Infinity,ends=[Infinity,Infinity],floorError=0
 for(let x=0;x<=80;x++)for(let z=0;z<=20;z++){
 const u=-b.half+EPS+(2*b.half-2*EPS)*x/80, v=b.near+EPS+(b.far-b.near-2*EPS)*z/20
 const m=probe(obj,u,v)
 support=Math.min(support,m.burial);reveal=Math.min(reveal,m.exposed);maxReveal=Math.max(maxReveal,m.exposed);floorError=Math.max(floorError,Math.abs(m.walkDelta))
 if(x===0||x===80)ends[x===0?0:1]=Math.min(ends[x===0?0:1],m.burial)
 }
 console.log(obj.name,JSON.stringify({samples:1701,minimumBurial:support,endBurial:ends,minTopOverTerrain:reveal,maxTopOverTerrain:maxReveal,walkFloorError:floorError}))
 assert(support>.025);assert(reveal>.025);assert(floorError<1e-5)
 if(i===0)for(const [u,v] of [[8.24,3.46],[8.24,.82]]){
   const m=probe(obj,u,v);assert(m.burial>.08);console.log('reviewer-location',JSON.stringify({u,v,...m}))
 }
 if(i===4)assert(maxReveal<.245)
 }
})
test('Eight columns each stop an outside approach, not just a centre-point lookup',()=>{
 for(const u of columnXs){
 let [x,z]=toStreet(u,2.1), y=surface(x,z), min=10,stopped=0,frontSteps=0
 // Stay on the platform in this probe: outside the column, within its row;
 // a high slab edge must not be the object responsible for rejection.
 assert(pass(x,z))
 for(let j=0;j<20;j++){
 const [X,Z]=toStreet(u,2.1+(frontSteps+1)*.05);if(walkStep(x,z,y,X,Z)===null)stopped++;else{frontSteps++;[x,z]=[X,Z];y=surface(x,z);min=Math.min(min,Math.hypot(x-toStreet(u,columnZ)[0],z-toStreet(u,columnZ)[1]))}
 }
 assert(stopped>0 && stopped<20);assert(min>=.485-EPS);assert(!pass(...toStreet(u,3.1)))
 const from=toStreet(u,3.2),into=toStreet(u,3.1)
 assert.equal(walkStep(...from,surface(...from),...into),null, 'reviewer origin -> column centre '+u)
 // Repeat along the colonnade, starting 0.9m to the side of each shaft on
 // level deck and moving the player's centre towards it in 20 real steps.
 // For both ends choose the inward direction, to stay atop the deck.
 const side=u>=0?-1:1
 ;[x,z]=toStreet(u+side*.9,columnZ);y=surface(x,z);assert(pass(x,z));stopped=0;min=10;let accepted=0
 for(let j=1;j<=20;j++){
 const [X,Z]=toStreet(u+side*(.9-(accepted+1)*.045),columnZ),Y=walkStep(x,z,y,X,Z)
 if(Y===null){stopped++;continue}
 accepted++;[x,z,y]=[X,Z,Y];min=Math.min(min,Math.hypot(X-toStreet(u,columnZ)[0],Z-toStreet(u,columnZ)[1]))
 }
 assert(accepted>0&&stopped>0);assert(min>=.485-EPS);console.log('column',u,{transverseAccepted:frontSteps,transverseStopped:20-frontSteps,sideAccepted:accepted,sideStopped:stopped,nearest:min})
 }
})
test('Central steps are traversable up/down; high sides have no instant jump or fall',()=>{
 for(const reverse of [false,true]){
 let path=Array.from({length:80},(_,i)=>toStreet(0,5.4-i*.04));if(reverse)path.reverse()
 let [x,z]=path[0], y=surface(x,z)
 for(const [X,Z] of path.slice(1)){let h=walkStep(x,z,y,X,Z);assert.notEqual(h,null,[X,Z]);assert(Math.abs(h-y)<.245);[x,z,y]=[X,Z,h]}
 }
 const [x,z]=toStreet(7.1,3.48),[X,Z]=toStreet(7.1,3.46)
 assert.equal(walkStep(x,z,surface(x,z),X,Z),null);assert.equal(walkStep(X,Z,surface(X,Z),x,z),null)
})
test('From the new viewing position one can walk through the gate, around the flowerbed, climb all four steps and return',()=>{
 const path=[visitFor('vankovich').views[0].pose.slice(0,2),...approach.slice(1),toStreet(0,5.4),toStreet(0,1.83)]
 for(const reverse of [false,true]){
   const pts=reverse?[...path].reverse():path;let [x,z]=pts[0],y=surface(x,z),length=0,steps=0,largest=0
   for(const [X,Z] of pts.slice(1)){const a=x,b=z,l=Math.hypot(X-x,Z-z),n=Math.ceil(l/.05);length+=l
    for(let i=1;i<=n;i++){const tx=a+(X-a)*i/n,tz=b+(Z-b)*i/n,ty=walkStep(x,z,y,tx,tz)
     assert.notEqual(ty,null,JSON.stringify({reverse,tx,tz}));largest=Math.max(largest,Math.abs(ty-y));[x,z,y]=[tx,tz,ty];steps++}}
   assert(largest<.245)
   console.log('connected gate/bed/steps/porch',JSON.stringify({reverse,length,steps,largest}))
 }
})
test('First view is outside the complete traffic strip and looks into the gate',()=>{
 const [x,z,,X,Z]=visitFor('vankovich').views[0].pose
 let best=Infinity,axis,name,w;for(const [k,width,,ls,label] of city.roads)if(k>=2){
 for(let i=2;i<ls.length;i+=2){const a=ls[i-2],b=ls[i-1],dx=ls[i]-a,dz=ls[i+1]-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz))),d=Math.hypot(x-a-t*dx,z-b-t*dz)
 if(d-width/2<best){best=d-width/2;axis=d;name=label;w=width}}
 }
 const viewPose=visitFor('vankovich').views[0].pose
 // Both entrance pillars must read as pillars, not slivers at the edges.
 // Visit mode has a minimum horizontal half-angle; postcards use the fixed lens.
 for(const [aspect,fov] of [[1.08,2*Math.atan(.735/1.08)*180/Math.PI],[1.6,55]]){
   const cam=new T.PerspectiveCamera(fov,aspect,.18,1370)
   cam.position.set(x,ground(x,z)+viewPose[2],z);cam.lookAt(X,ground(X,Z)+viewPose[5],Z);cam.updateMatrixWorld()
   const ndc=[-1.83,1.83].map(u=>{const a=gate[0]+u*Math.cos(gateAngle),b=gate[1]-u*Math.sin(gateAngle);return new T.Vector3(a,ground(a,b)+1.4,b).project(cam)})
   assert(ndc.every(v=>v.z>0&&v.z<1&&Math.abs(v.x)<.78&&Math.abs(v.y)<.7));assert(Math.abs(ndc[1].x-ndc[0].x)>.45)
   console.log('gateposts in frame',JSON.stringify(ndc.map(v=>({screenX:(v.x+1)/2,screenY:(1-v.y)/2}))))
 }
 assert(best>1.6);assert(pass(x,z));console.log('camera 1',JSON.stringify({x,z,axis,edge:best,name,width:w}))
})
import {addLife} from '../src/life.js'
test('Gate camera stays clear during simulated street traffic (actual car instances)',()=>{
 const sc=new T.Scene(),life=addLife(sc,city,ground)
 const [x,z,h,X,Z,H]=visitFor('vankovich').views[0].pose
 const c=new T.PerspectiveCamera(68,390/362,.18,1400)
 c.position.set(x,ground(x,z)+h,z)
 const gatePoint=new T.Vector3(X,ground(X,Z)+H,Z), out=c.position.clone().multiplyScalar(2).sub(gatePoint)
 const names=['Car paint','Estate paint','City bus'],m=new T.Matrix4(),p=new T.Vector3()
 let traffic=0,near=Infinity,foreground=0
 for(let j=0;j<=180;j++){
  const seconds=j*.25
  // Turn outward from the same location to observe actual passing vehicles
  // (the renderer culls behind-camera vehicles), then test the gate view.
  for(const facingGate of [false,true]){
   c.lookAt(facingGate?gatePoint:out);life(seconds,c)
   for(const name of names){const mesh=sc.getObjectByName(name);for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m);const d=Math.hypot(p.x-x,p.z-z)
    if(!facingGate && d<9){traffic++;near=Math.min(near,d)}
    if(facingGate && d<9){
     // AABB of the rendered, transformed vehicle in clip space whose bounds
     // could intersect the near gate foreground (not just the vehicle centre).
     mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox.clone().applyMatrix4(m)
     const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
     if(f.intersectsBox(b))foreground++
    }
   }}
  }
 }
 console.log('moving traffic',{seconds:45,frames:181,nearbyInstances:traffic,nearestVehicleOrigin:near,foreground})
 assert(traffic>0);assert(near>2);assert.equal(foreground,0)
})

// Coordinator reproduction: sample the *rendered* joinery at eye height, from
// outside to inside, then approach with the same walkStep used by free walking.
// Signed gaps matter: an absolute distance would incorrectly pass inside a wall.
const openings=[['door',0],...[-6.7,-4.47,-2.235,2.235,4.47,6.7].map(u=>['window',u]),['wall',-3.36],['wall',3.36]]
const frontAt=(u,y)=>{
 const [x,z]=toStreet(u,2.4)
 ray.set(new T.Vector3(x,y,z),new T.Vector3(-Math.sin(bearing),0,-Math.cos(bearing)))
 const hit=ray.intersectObject(model,true)[0];assert(hit,'ray missed facade at '+u)
 return toManor(hit.point.x,hit.point.z)[1]
}
const playerEye=1.77, step=.027, nearPlane=.18
test('Facade stops normal and both diagonal approaches before actual frames, door and wall',()=>{
 for(const [name,target] of openings)for(const du of [0,-.012,.012]){
  // Aim all three approaches at the same opening rather than drifting to
  // another opening before contact. Start behind the column row on the deck.
  let u=target-du*22,v=2.4,accepted=0,stopped=false
  for(let j=0;j<100;j++){
   const p=toStreet(u,v),next=toStreet(u+du,v-step)
   assert(pass(...p),'last accepted position must be passable')
   if(walkStep(...p,surface(...p),...next)===null){stopped=true;break}
   u+=du;v-=step;accepted++
  }
  const eye=surface(...toStreet(u,v))+playerEye,front=frontAt(u,eye),gap=v-front
  assert(stopped && accepted>10 && accepted<40,name+' did not stop on the outside')
  assert(Math.abs(u-target)<.07,'wrong approach target '+u)
  // Bounding sphere of the near-plane corners, for both acceptance viewports,
  // is conservative even with yaw/pitch away from the wall normal.
  for(const a of [1350/875,390/844,16/9]){
    const t=Math.tan((a<1?68:55)*Math.PI/360)
    assert(gap>nearPlane*Math.hypot(1,t,t*a),'near plane enters '+name+'; signed gap='+gap)
  }
  assert(front>1 && front<1.4, 'ray hit something other than facade')
  console.log('facade',JSON.stringify({name,target,du,accepted,stopV:+v.toFixed(4),faceV:+front.toFixed(4),clearance:+gap.toFixed(4)}))
 }
})
test('Continuous sidestep across all six frames in both directions; no snag on the door',()=>{
 let u=-7.5,v=2.4
 for(let j=0;j<80;j++){const a=toStreet(u,v),b=toStreet(u,v-step);if(walkStep(...a,surface(...a),...b)===null)break;v-=step}
 assert(v>1.7 && v<2,'did not stop against facade')
 for(const direction of [1,-1])for(let i=0;i<500;i++){
  const a=toStreet(u,v),U=u+direction*.03,b=toStreet(U,v)
  assert.notEqual(walkStep(...a,surface(...a),...b),null,'cannot slide at '+U)
  // Pushing inward during the slide still cannot cut across the model.
  const inward=toStreet(U,v-step)
  assert.equal(walkStep(...a,surface(...a),...inward),null)
  u=U
 }
 assert(Math.abs(u+7.5)<EPS);console.log('facade lateral: 1000 accepted sidesteps, 1000 blocked inward diagonals')
})

test('Both close-up capture origins straddle the true walkable boundary to 0.01 mm and preserve the whole near plane',async()=>{
 const {readFile}=await import('node:fs/promises')
 const shots=JSON.parse(await readFile(new URL('../docs/evidence/manor-r3/poses.json',import.meta.url)))
 assert.deepEqual(shots.map(s=>s.id),['door','left-window'])
 for(const s of shots){
  const [u,v]=s.local, p=toStreet(u,v), b=toStreet(u,s.firstBlockedV), from=toStreet(u,s.lastFullStepV)
  assert(v-s.firstBlockedV>0 && v-s.firstBlockedV<1e-5)
  assert.notEqual(walkStep(...from,surface(...from),...p),null)
  assert.equal(walkStep(...p,surface(...p),...b),null)
  assert(Math.hypot(s.pose[0]-p[0],s.pose[1]-p[1])<1e-8)
  // Playback uses surface(x,z) for BOTH pose offsets, not bare terrain.
  const cameraY=surface(...p)+s.pose[2],targetY=surface(s.pose[3],s.pose[4])+s.pose[5]
  assert(Math.abs(cameraY-s.eye)<1e-8 && Math.abs(cameraY-9.328)<1e-8)
  assert(Math.abs(cameraY-surface(...p)-playerEye)<1e-8)
  assert(Math.abs(targetY-(cameraY-.05))<1e-8)
  const clearance=v-frontAt(u,s.eye)
  for(const [width,height,fov] of [[1350,875,55],[390,844,68],[1600,900,55]]){
   const h=Math.tan(fov*Math.PI/360)
   const remaining=clearance-nearPlane*Math.hypot(1,h,h*width/height)
   assert(remaining>.19)
   console.log('near-plane-sphere',JSON.stringify({id:s.id,width,height,fov,near:nearPlane,remaining:+remaining.toFixed(6)}))
  }
 }
})

test('Four R4 frames bind post-draw camera, direction, walked origins and WebP bytes',async()=>{
 const {readFile}=await import('node:fs/promises')
 const {execFileSync}=await import('node:child_process')
 const {fileURLToPath}=await import('node:url')
 const {createHash}=await import('node:crypto')
 const dir=new URL('../docs/evidence/manor-r3/',import.meta.url)
 const shots=JSON.parse(await readFile(new URL('poses.json',dir)))
 const generated=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('../tools/manor-facade-poses.mjs',import.meta.url))]))
 assert.deepEqual(shots,generated)
 const {frames,capture}=JSON.parse(await readFile(new URL('frames.json',dir)))
 assert.equal(capture,'startWorld/offline/post-draw')
 assert.deepEqual(frames.map(f=>[f.id,f.phase]),[['door',0],['left-window',0],['door',2],['left-window',2]])
 assert.equal(new Set(frames.map(f=>f.sha256)).size,4)
 for(const f of frames){
  const {pose}=shots.find(s=>s.id===f.id)
  const [x,z,,tx,tz]=pose
  assert(Math.hypot(f.x-x,f.z-z)<1e-8)
  assert(Math.abs(f.y-9.328)<1e-8 && Math.abs(f.eyeAboveSurface-1.77)<1e-8)
  assert(Math.abs(f.y-surface(f.x,f.z)-1.77)<1e-8 && Math.abs(f.surface-surface(f.x,f.z))<1e-8)
  assert(Math.abs(f.aimedY-9.278)<1e-8)
  const aim=new T.Vector3(tx-x,-.05,tz-z).normalize()
  assert(aim.distanceTo(new T.Vector3(...f.direction))<1e-8)
  assert.deepEqual([f.width,f.height],[1280,800])
  assert.equal(f.file,f.id+(f.phase===2?'-night':'')+'.webp')
  const bytes=await readFile(new URL(f.file,dir))
  assert.equal(bytes.toString('ascii',8,12),'WEBP')
  assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256)
 }
})
