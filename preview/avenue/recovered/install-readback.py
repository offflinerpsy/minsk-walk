"""Install opt-in diagnostics in an isolated #86 stage or baseline copy."""
from pathlib import Path
from intake import require
def install(root):
 p=Path(root)/'src/world.js';s=p.read_text()
 a='  camera.rotation.order = \'YXZ\''
 require(s.count(a)==1,'Unexpected world readback install target')
 s=s.replace(a,a+'''
  // QA-only readback. It is inert without ?p86probe=1 and sends no data.
  const probe86 = !offline && new URLSearchParams(location.search).get('p86probe')==='1';
  let sampled86=-Infinity, painted86=0;
  if(probe86)renderer.info.autoReset=false;''',1)
 a='    optics.draw(scene)\n'
 require(s.count(a)==1,'Unexpected draw call target')
 s=s.replace(a,'    if(probe86)renderer.info.reset()\n'+a,1)
 a='    cp.y -= lift\n    frame(camera, change, !!trip)'
 require(s.count(a)==1,'Unexpected world frame call')
 s=s.replace(a,'''    cp.y -= lift
    if(probe86 && now-sampled86>=100){
      sampled86=now
      const {calls,triangles}=renderer.info.render
      const gl=renderer.getContext(),vendor=gl.getExtension('WEBGL_debug_renderer_info')
      canvas.dataset.p86Readback=JSON.stringify({frame:++painted86,t:now,
        pose:[cp.x,cp.y,cp.z,camera.rotation.y,camera.rotation.x],fov:camera.fov,
        matrix:camera.matrixWorld.elements,phase:solarMode,calls,triangles,
        gl:vendor?gl.getParameter(vendor.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)})
    }
    frame(camera, change, !!trip)''',1)
 p.write_text(s)
if __name__=='__main__':
 import sys;install(sys.argv[1])
