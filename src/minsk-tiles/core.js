// X east, Z south. All chunks use the same world metres and absolute heights.
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const degrees=(r)=>(r*180/Math.PI+360)%360;
const number=(q,k)=>{const n=Number(q.get(k));return Number.isFinite(n)?n:0;};
const angle=y=>((y%360)+360)%360;
export function viewState(w){return {s:w.s,offset:w.offset,yaw:angle(w.yaw),day:w.day};}
function applyView(w,v){
 const a=w.at(v.s,v.offset);w.s=a.s;w.offset=a.offset;w.yaw=angle(v.yaw);w.day=v.day;
}
export function restoreView(w,p){
 applyView(w,{s:number(p,'s'),offset:number(p,'offset'),yaw:number(p,'yaw'),day:p.get('light')!=='night'});
}
export function shareView(w,fallback){
 const q=new URLSearchParams({s:String(w.s),yaw:String(angle(w.yaw)),offset:String(w.offset)});
 if(!w.day)q.set('light','night');if(fallback)q.set('nogl','1');return '?'+q;
}
export function routeLine(rows){
 let length=0;
 const seg=rows.slice(1).map((row,i)=>{const a=rows[i],b=row,dx=b.p[0]-a.p[0],dz=b.p[1]-a.p[1],
  l=Math.hypot(dx,dz),s=length;length+=l;return {a:a.p,b:b.p,u:dx/l,v:dz/l,l,s,w:a.w,way:a.way};});
 return {length,seg,at(s,offset=0){s=clamp(s,0,length);const i=seg.findIndex(q=>s<q.s+q.l),n=i<0?seg.length-1:i,q=seg[n];
  const t=clamp((s-q.s)/q.l,0,1);let u=q.u,v=q.v;
  // Interpolated normals preserve both soles across OSM way/node boundaries.
  const prev=seg[Math.max(0,n-1)],next=seg[Math.min(seg.length-1,n+1)];
  const turn=(other,k)=>{let x=mix(u,other.u,k),z=mix(v,other.v,k),h=Math.hypot(x,z)||1;u=x/h;v=z/h;};
  if(t*q.l<1)turn(prev,(1-t*q.l)*.5);else if((1-t)*q.l<1)turn(next,(1-(1-t)*q.l)*.5);
  const cap=(width)=>Math.max(0,Math.min(1.6,width/2-.24));let w=cap(q.w);
  if(t*q.l<1) w=mix(Math.min(w,cap(prev.w)),w,t*q.l);else if((1-t)*q.l<1)w=mix(Math.min(w,cap(next.w)),w,(1-t)*q.l);
  offset=clamp(offset,-w,w);return {s,x:mix(q.a[0],q.b[0],t)-v*offset,z:mix(q.a[1],q.b[1],t)+u*offset,u,v,offset,way:q.way,heading:degrees(Math.atan2(u,-v))};}};
}
export function heightOf(t,x,z){
 const xx=clamp((x-t.box[0])/t.step,0,t.nx-1),zz=clamp((z-t.z0)/t.step,0,t.nz-1);
 const i=Math.min(Math.floor(xx),t.nx-2),j=Math.min(Math.floor(zz),t.nz-2),a=xx-i,b=zz-j,k=j*t.nx+i,H=t.heights;
 // Intersect the actual ground triangles A-B-C and A-C-D, not a different bilinear saddle.
 return (a>=b?(1-a)*H[k]+(a-b)*H[k+1]+b*H[k+t.nx+1]:(1-b)*H[k]+(b-a)*H[k+t.nx]+a*H[k+t.nx+1])/1000;
}
export function validate(t,row,v){
 if(t.id!==row.id||t.v!==v||t.box?.join(',')!==row.box.join(',')||!Array.isArray(t.features)||!Array.isArray(t.heights)||t.nx*t.nz!==t.heights.length||t.nx<2||t.nz<2||!t.heights.every(Number.isFinite)||new Set(t.features.map(f=>f.id)).size!==t.features.length)throw Error('invalid local tile '+row.id);return t;
}
export function insidePoly(x,z,p){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){
 const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
}return inside;}
export class TileWalk{
 constructor(manifest,read){this.m=manifest;this.read=read;this.line=routeLine(manifest.route);this.loaded=new Map();this.pending=new Map();this.errors=new Map();this.wanted=new Set();this.events=[];this.s=0;this.offset=0;this.yaw=0;this.day=true;this.dir=1;this.version=0;this.savedFailure=null;this.probe=new Set();this.restoring=false;this.parked=false;}
 tileAt(x){return this.m.tiles.find(t=>x>=t.box[0]&&(x<t.box[2]||t===this.m.tiles.at(-1)&&x<=t.box[2]))?.id;}
 at(s=this.s,off=this.offset){return this.line.at(s,off);}
 floor(x,z){let t=this.loaded.get(this.tileAt(x));if(!t){t=[...this.loaded.values()].find(t=>x>=t.box[0]&&x<=t.box[2]);}return t?heightOf(t,x,z):null;}
 pose(){const a=this.at();const floor=this.floor(a.x,a.z);return {...a,y:floor===null?null:floor+1.68,heading:(a.heading+this.yaw+720)%360};}
 support(a=this.at()){return this.loaded.has(this.tileAt(a.x));}
 usable(){return this.support()&&(!this.savedFailure||this.parked);}
 needed(s=this.s,offset=this.offset){
  // Keep R2 parity: ordinary residency depends only on the pose, not approach or facing.
  const {x}=this.at(s,offset),cur=this.tileAt(x),before=this.at(s-100,offset).x,after=this.at(s+100,offset).x;
  const lo=Math.min(x-80,before,after),hi=Math.max(x+80,before,after);
  return new Set([cur,...this.m.tiles.filter(t=>t.box[0]<=hi&&t.box[2]>=lo).map(t=>t.id)].filter(id=>id!==undefined));
 }
 schedule(dir=this.dir){
  this.dir=Math.sign(dir)||this.dir;
  const wanted=new Set([...this.needed(),...this.probe]);this.wanted=wanted;
  for(const id of [...this.loaded.keys()])if(!wanted.has(id)){this.loaded.delete(id);this.events.push(['evict',id]);this.version++;}
  for(const id of wanted)if(!this.loaded.has(id)&&!this.pending.has(id)&&!this.errors.has(id)){
   this.events.push(['read',id]);const row=this.m.tiles[id];
   const job=Promise.resolve().then(()=>this.read(row)).then(data=>validate(data,row,this.m.version)).then(t=>{
    if(!this.wanted.has(id)){this.events.push(['discard',id]);return;}
    this.loaded.set(id,t);this.events.push(['ready',id]);this.version++;
   }).catch(err=>{if(this.wanted.has(id)){this.errors.set(id,String(err.message));this.events.push(['fault',id]);}}).finally(()=>this.pending.delete(id));
   this.pending.set(id,job);
  }
 }
 async settle(){await Promise.all([...this.pending.values()]);}
 retry(){this.errors.clear();this.schedule();}
 preserveLink(){
  if(!this.support()&&!this.savedFailure){
   const v=viewState(this);this.savedFailure={...v,tile:this.tileAt(this.at().x),heading:this.pose().heading};
  }
  return this.savedFailure;
 }
 availableBoundary(){
  const target=this.savedFailure;if(!target)return null;
  if(this.boundaryCache?.saved===target&&this.boundaryCache.version===this.version)return this.boundaryCache.result;
  const out=[],{s,offset,tile}=target;
  for(const dir of [-1,1]){
   let last=s;
   for(let q=0.5;q<=this.line.length+0.5;q+=0.5){
    const next=clamp(s+q*dir,0,this.line.length);
    if(next===last)break;
    const id=this.tileAt(this.at(next,offset).x);
    if(id===tile){last=next;continue;}
    if(!this.loaded.has(id))break; // There is no verified path past another missing strip.
    let inside=next,outside=last;
    for(let k=0;k<20;k++){
     const m=(inside+outside)/2;
     if(this.tileAt(this.at(m,offset).x)===id)inside=m;else outside=m;
    }
    for(let q=0.35;q<=4;q+=0.25){
     const a=this.at(inside+dir*q,offset);
     if(this.tileAt(a.x)===id&&this.support(a)&&!this.blocked(a.x,a.z)){
      out.push({s:a.s,offset:a.offset,x:a.x,z:a.z,dir,tile:id,seam:this.at(inside,offset).x});break;
     }
    }
    break;
   }
  }
  out.sort((a,b)=>Math.abs(a.s-s)-Math.abs(b.s-s));
  const result=out[0]??null;this.boundaryCache={saved:target,version:this.version,result};
  return result;
 }
 goToAvailable(){
  const a=this.availableBoundary();
  if(this.restoring||this.parked||!a||!this.support(a)||this.blocked(a.x,a.z))return false;
  applyView(this,{...a,yaw:a.dir<0?180:0,day:this.day});this.parked=true;this.barrier='';this.schedule(a.dir);return true;
 }
 async retrySaved(){
  const v=this.savedFailure;if(!v||this.restoring)return false;
  this.restoring=true;this.probe=this.needed(v.s,v.offset);
  for(const id of this.probe)this.errors.delete(id);
  this.schedule();
  try{
   await this.settle();const a=this.at(v.s,v.offset);
   if(!this.support(a)||this.blocked(a.x,a.z)){
    if(this.support(a))this.errors.set(v.tile,'Сохранённая точка занята препятствием');
    return false;
   }
   applyView(this,v);this.savedFailure=null;this.parked=false;this.barrier='';return true;
  }finally{
   this.restoring=false;this.probe.clear();this.schedule(this.facing());
  }
 }
 *residentTiles(){for(const row of this.m.tiles)if(this.loaded.has(row.id))yield this.loaded.get(row.id);}
 features(){const unique=new Map();for(const t of this.residentTiles())for(const f of t.features)if(!unique.has(f.id))unique.set(f.id,f);return unique;}
 blocked(x,z){const seen=new Set();for(const t of this.residentTiles())for(const f of t.features){if(seen.has(f.id))continue;seen.add(f.id);if(f.k==='building'&&(!f.minH||f.minH<2.1)&&insidePoly(x,z,f.p))return f.id;if(f.k==='lamp'&&Math.hypot(x-f.p[0],z-f.p[1])<.28)return f.id;}return false;}
 facing(){return Math.cos(this.yaw*Math.PI/180)>=0?1:-1;}
 move(forward,side=0){const s=this.facing();return this.step(forward*s,side*s);}
 step(delta,lateral=0){
  if(!Number.isFinite(delta)||Math.abs(delta)>4||!Number.isFinite(lateral)||Math.abs(lateral)>2||this.restoring||!this.usable())return false;
  if(delta)this.schedule(Math.sign(delta));
  const a=this.at(this.s+delta,this.offset+lateral),t=this.tileAt(a.x);
  if(!this.loaded.has(t)){this.barrier=this.errors.has(t)?'Данные участка недоступны. Можно вернуться.':'Следующий участок ещё читается. Можно вернуться.';return false;}
  if(this.blocked(a.x,a.z)){this.barrier='Препятствие';return false;}
  this.barrier='';this.s=a.s;this.offset=a.offset;this.schedule();return true;
 }
}
