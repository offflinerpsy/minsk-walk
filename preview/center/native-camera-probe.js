(() => {
 const P=WebGL2RenderingContext.prototype,loc=new WeakMap(),byProgram=new WeakMap(),current=new WeakMap(),vp=new WeakMap();
 const get=P.getUniformLocation,uniform=P.uniformMatrix4fv,use=P.useProgram,viewport=P.viewport;
 window.__nativeProbe={total:0,world:0,full:0,qualified:0,last:null}
 P.getUniformLocation=function(program,name){
   const l=get.call(this,program,name)
   if(l&&(name==='viewMatrix'||name==='projectionMatrix'))loc.set(l,[program,name])
   return l
 }
 P.uniformMatrix4fv=function(...args){
   const meta=loc.get(args[0]);
   if(meta){const u=byProgram.get(meta[0])||{};u[meta[1]]=Array.from(args[2]);byProgram.set(meta[0],u)}
   return uniform.apply(this,args)
 }
 P.useProgram=function(program){current.set(this,program);return use.call(this,program)}
 P.viewport=function(x,y,w,h){vp.set(this,[x,y,w,h]);return viewport.call(this,x,y,w,h)}
 function drawing(){
   const d=window.__nativeProbe;d.total++
   if(this.canvas.id!=='world')return
   d.world++
   const rect=vp.get(this);
   if(!rect)return
   const [x,y,w,h]=rect,U=byProgram.get(current.get(this));
   const m=U?.viewMatrix,proj=U?.projectionMatrix
   d.last={rect,canvas:[this.canvas.width,this.canvas.height],haveView:!!m,haveProjection:!!proj}
   if(x||y||Math.abs(w-this.canvas.width)>1||Math.abs(h-this.canvas.height)>1)return;
   d.full++
   if(!m||!proj||Math.abs(proj[11]+1)>.001||Math.abs(proj[15])>.001||Math.abs(m[15]-1)>.001||Math.abs(m[12])+Math.abs(m[14])<5)return;
   window.__seq=++d.qualified;
   window.__view=m.slice();window.__projection=proj.slice();window.__vp=[w,h]
 }
 for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){
  const draw=P[name];P[name]=function(...args){const done=draw.apply(this,args);drawing.call(this);return done}
 }
})()
