// Locate small known waiting-pavement/road samples on each side, for photometry on complete real nocturnal renders.
import * as T from 'three';import {spawnSync} from 'node:child_process';
import {at,length,edgeProfile} from '../src/additions/kupala-crossing-logic.js';import {ground,crossingBase} from '../src/geo.js';
import visit from '../data/visit-kupala-crossing.json' with {type:'json'}
const px=(x,z,y)=>new T.Vector3(x,y,z), results=[];
for(const [view,park] of [[2,false],[3,true]]){
 const [x,z,h,a,b,hh]=visit.views[view-1].pose,cam=new T.PerspectiveCamera(55,1280/800,.18,1370);
 cam.position.copy(px(x,z,ground(x,z)+h));cam.lookAt(px(a,b,ground(a,b)+hh));cam.updateMatrixWorld();cam.updateProjectionMatrix();
 const patches={apron:[],road:[]};for(const name of Object.keys(patches)){
 for(let i=0;i<7;i++)for(let j=0;j<8;j++)for(const side of [-1,1]){
  const s=(park?length:0)+(park?-1:1)*(name==='apron'?-1.0-i*.10:2.2+i*.1),n=side*(.98+j*.076),[mx,mz]=at(s,n),v=px(mx,mz,crossingBase(mx,mz)+edgeProfile(s,n)+.02).project(cam);
  const u=Math.round((v.x+1)*639.5),w=Math.round((1-v.y)*399.5);if(u>=0&&u<1280&&w>=0&&w<800)patches[name].push([u,w]);
 }}results.push({view,patches})
}
const r=spawnSync('python',['tools/kupala-waiting-pixels.py'],{input:JSON.stringify(results),encoding:'utf8'});process.stdout.write(r.stdout);if(r.status!==0)throw Error(r.stderr)
