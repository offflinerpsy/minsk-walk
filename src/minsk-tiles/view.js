import {ShapeUtils,Vector2,WebGLRenderer,BufferGeometry,BufferAttribute,Mesh,Scene,PerspectiveCamera,MeshBasicMaterial,DoubleSide,Color,Fog,SRGBColorSpace,CanvasTexture,LinearFilter} from 'three';
import {buildScene} from './scene.js';
const ears=p=>ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[]);
export class View{
 constructor(canvas,walk,nogl){this.canvas=canvas;this.walk=walk;this.gen=-1;this.calls=0;this.canvas2d=nogl;
  if(!nogl){try{this.renderer=new WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});this.renderer.outputColorSpace=SRGBColorSpace;this.renderer.setPixelRatio(1);this.scene=new Scene();this.cam=new PerspectiveCamera(68,1,.08,1200);this.mat=new MeshBasicMaterial({vertexColors:true,side:DoubleSide});}catch(e){this.renderer=null;this.canvas2d=true;}}
  if(!this.renderer)this.ctx=canvas.getContext('2d',{alpha:false});this.resize();
 }
 resize(){this.w=innerWidth;this.h=innerHeight;this.key='';if(this.renderer){this.renderer.setSize(this.w,this.h,false);this.cam.aspect=this.w/this.h;this.cam.updateProjectionMatrix();}
  else{this.canvas.width=this.w;this.canvas.height=this.h;}}
 bake(){if(this.gen===this.walk.version&&this.lodZone===Math.floor(this.walk.s/65)&&this.lodH===this.h)return;const tri=buildScene(this.walk,ears,this.h);this.lodZone=Math.floor(this.walk.s/65);this.lodH=this.h;this.tri=tri;if(!this.renderer){
   const bins=new Map();for(const face of tri){const [a,b,c]=face,cx=(a[0]+b[0]+c[0])/3,cz=(a[2]+b[2]+c[2])/3,k=Math.floor(cx/32)+','+Math.floor(cz/32);
   let bin=bins.get(k);if(!bin)bins.set(k,bin={minX:Infinity,minZ:Infinity,maxX:-Infinity,maxZ:-Infinity,faces:[]});bin.faces.push(face);
   for(const vertex of [a,b,c]){bin.minX=Math.min(bin.minX,vertex[0]);bin.maxX=Math.max(bin.maxX,vertex[0]);bin.minZ=Math.min(bin.minZ,vertex[2]);bin.maxZ=Math.max(bin.maxZ,vertex[2]);}}
   this.bins=[...bins.values()].map(b=>({...b,cx:(b.maxX+b.minX)/2,cz:(b.maxZ+b.minZ)/2,r:Math.hypot(b.maxX-b.minX,b.maxZ-b.minZ)/2}));
  }this.gen=this.walk.version;this.key='';
  if(this.renderer){if(this.mesh){this.scene.remove(this.mesh);this.mesh.geometry.dispose();for(const m of this.mesh.material){m.map?.dispose();m.dispose();}}
   const sets=[...Array(4)].map(()=>[]);for(const face of tri)sets[face[4]+1].push(face);
   const geometry=new BufferGeometry();const pos=[],col=[],uv=[],mats=[];
   for(let i=0;i<sets.length;i++){const t=this.walk.loaded.get(i-1),atlas=t?.atlas;let tex;
    if(atlas){tex=new CanvasTexture(atlas.surface);tex.colorSpace=SRGBColorSpace;tex.minFilter=LinearFilter;tex.magFilter=LinearFilter;tex.generateMipmaps=false;}
    const off=pos.length/3;for(const [a,b,c,clr] of sets[i])for(const pt of [a,b,c]){pos.push(...pt);
     for(const n of clr){let raw=n/255;col.push(raw<=.04045?raw/12.92:((raw+.055)/1.055)**2.4);}
     if(atlas)uv.push((pt[0]-t.box[0])/(t.box[2]-t.box[0]),1-(pt[2]-t.box[1])/(t.box[3]-t.box[1]));else uv.push(0,0);}
    geometry.addGroup(off,pos.length/3-off,i);mats.push(new MeshBasicMaterial({vertexColors:true,side:DoubleSide,map:tex||null}));}
   geometry.setAttribute('position',new BufferAttribute(new Float32Array(pos),3));geometry.setAttribute('color',new BufferAttribute(new Float32Array(col),3));geometry.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));this.mesh=new Mesh(geometry,mats);this.scene.add(this.mesh);}

 }
 render(){if(!this.walk.usable())return;const p=this.walk.pose();if(p.y===null)return;this.bake();const day=this.walk.day,key=[p.x.toFixed(2),p.z.toFixed(2),p.y.toFixed(2),p.heading.toFixed(2),day,this.gen,this.w,this.h].join(':');if(this.key===key)return;this.key=key;
  const rad=p.heading*Math.PI/180,sn=Math.sin(rad),cs=Math.cos(rad),night=!day;
  if(this.renderer){const sky=day?0xb8d8df:0x223349;this.scene.background=new Color(sky);this.scene.fog=new Fog(sky,120,700);for(const m of this.mesh.material)m.color.set(day?0xffffff:0x849cbb);
   this.cam.position.set(p.x,p.y,p.z);this.cam.lookAt(p.x+sn*40,p.y-2.1,p.z-cs*40);this.renderer.render(this.scene,this.cam);this.calls=this.renderer.info.render.calls;return;}
  // Software z-buffer. Terrain UVs are perspective-correct; no sorted polygons can punch
  // holes in a sidewalk or a roof when a visitor turns around at the streaming boundary.
  const c=this.ctx,nativeW=this.w,nativeH=this.h,scale=Math.min(1,500/nativeW,540/nativeH),w=Math.round(nativeW*scale),h=Math.round(nativeH*scale),f=h*.5/Math.tan(34*Math.PI/180),horizon=h*.455;
  if(!this.soft||this.soft.width!==w||this.soft.height!==h){this.soft=document.createElement('canvas');this.soft.width=w;this.soft.height=h;this.softCtx=this.soft.getContext('2d',{alpha:false});this.img=this.softCtx.createImageData(w,h);this.depth=new Float32Array(w*h);}
  const sky=night?[34,51,73]:[184,216,223],pixel=new Uint32Array(this.img.data.buffer),depth=this.depth;
  pixel.fill((255<<24)|(sky[2]<<16)|(sky[1]<<8)|sky[0]);depth.fill(0);
  const tx=this.walk.loaded;
  const slope=w/(2*f),cone=Math.sqrt(slope*slope+1);
  for(const bin of this.bins){const dx=bin.cx-p.x,dz=bin.cz-p.z,front=dx*sn-dz*cs,side=dx*cs+dz*sn;
   if(front+bin.r<.12||front-bin.r>820||Math.abs(side)>front*slope+bin.r*cone)continue;
  for(const [p0,p1,p2,clr,id] of bin.faces){let poly=[p0,p1,p2].map(([x,y,z])=>[(x-p.x)*cs+(z-p.z)*sn,y-p.y,(x-p.x)*sn-(z-p.z)*cs,x,z]);
   if(poly.every(a=>a[2]<.12)||poly.every(a=>a[2]>820))continue;
   if(poly.some(a=>a[2]<.12)){const clip=[];for(let i=0;i<3;i++){const a=poly[i],b=poly[(i+1)%3];if(a[2]>=.12)clip.push(a);if((a[2]<.12)!==(b[2]<.12)){const t=(.12-a[2])/(b[2]-a[2]);clip.push(a.map((n,j)=>n+t*(b[j]-n)));}}poly=clip;}
   const pts=poly.map(a=>[w*.5+f*a[0]/a[2],horizon-f*a[1]/a[2],1/a[2],a[3]/a[2],a[4]/a[2]]);
   for(let j=1;j+1<pts.length;j++){const A=pts[0],B=pts[j],C=pts[j+1],x0=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0]))),x1=Math.min(w-1,Math.ceil(Math.max(A[0],B[0],C[0]))),y0=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1]))),y1=Math.min(h-1,Math.ceil(Math.max(A[1],B[1],C[1])));
    if(x0>x1||y0>y1)continue;const ca=C[1]-A[1],cx=A[0]-C[0],bc=B[1]-C[1],bx=C[0]-B[0],det=bc*(A[0]-C[0])+bx*(A[1]-C[1]);if(Math.abs(det)<1e-10)continue;
    const tile=id>=0?tx.get(id):null,atlas=tile?.atlas,aa=atlas?.data,fac=night?.46:1;
    for(let y=y0;y<=y1;y++){for(let x=x0;x<=x1;x++){const sx=x+.5-C[0],sy=y+.5-C[1],u=(bc*sx+bx*sy)/det,v=(ca*sx+cx*sy)/det,g=1-u-v;if(u<-.00000001||v<-.00000001||g<-.00000001)continue;
     const iz=u*A[2]+v*B[2]+g*C[2],ix=y*w+x;if(iz<=depth[ix])continue;depth[ix]=iz;
     let r=clr[0],gg=clr[1],bb=clr[2];if(aa){const wx=(u*A[3]+v*B[3]+g*C[3])/iz,wz=(u*A[4]+v*B[4]+g*C[4])/iz,fx=Math.max(0,Math.min(atlas.w-1.0001,(wx-tile.box[0])*atlas.scale)),fz=Math.max(0,Math.min(atlas.h-1.0001,(wz-tile.box[1])*atlas.scale)),xx=fx|0,zz=fz|0,ax=fx-xx,az=fz-zz,i0=(zz*atlas.w+xx)*4,i1=i0+4,i2=i0+atlas.w*4,i3=i2+4,wa=(1-ax)*(1-az),wb=ax*(1-az),wc=(1-ax)*az,wd=ax*az;
     r=aa[i0]*wa+aa[i1]*wb+aa[i2]*wc+aa[i3]*wd;gg=aa[i0+1]*wa+aa[i1+1]*wb+aa[i2+1]*wc+aa[i3+1]*wd;bb=aa[i0+2]*wa+aa[i1+2]*wb+aa[i2+2]*wc+aa[i3+2]*wd;}
     const haze=Math.min(.85,Math.max(0,(1/iz-120)/580)),fc=fac*(1-haze);pixel[ix]=(255<<24)|((bb*fc+sky[2]*haze)<<16)|((gg*fc+sky[1]*haze)<<8)|(r*fc+sky[0]*haze);
    }}
   }
  }
  }
  this.softCtx.putImageData(this.img,0,0);c.drawImage(this.soft,0,0,nativeW,nativeH);
  this.calls=null;
 }
}
