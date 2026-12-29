"""Silent, accelerated look around the actual meshes, with water and UI omitted."""
import json,subprocess,os
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
repo=Path(__file__).resolve().parents[1]
d=json.loads(subprocess.check_output(['node','tools/vianok-orbit-r3.mjs'],cwd=repo))
w,h=d['width'],d['height']; out=repo/'docs/proof-77/r3'
a=np.array(d['triangles']); xyz=a[:,:9].reshape((-1,3,3)); cols=a[:,9:12]
n=np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]);n/=np.maximum(1e-12,np.sqrt((n*n).sum(axis=1,keepdims=True)))
light=np.array([-.50,.78,.45]);light/=np.linalg.norm(light)
colors=np.minimum(250,cols*(.49+.62*np.clip(n@light,0,1))[:,None]).astype(int)
pts=np.concatenate([xyz,np.ones_like(xyz[:,:,:1])],axis=-1)
nodes=xyz.mean(axis=1)
proc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','12','-i','-','-an','-c:v','libvpx-vp9','-crf','27','-b:v','0','-pix_fmt','yuv420p',str(out/'continuous-mesh-walk.webm')],stdin=subprocess.PIPE)
for part,seq in [(0,d['frames'])]:
 for i,r in enumerate(seq):
  view=np.array(r['view']).reshape((4,4),order='F');proj=np.array(r['projection']).reshape((4,4),order='F'); fr=pts@(proj@view).T
  valid=(fr[:,:,3]>.175).all(axis=1)&((n*(np.array(r['eye'])-nodes)).sum(axis=1)>0)
  v=np.flatnonzero(valid);q=fr[v,:,:3]/fr[v,:,3:]
  active=(np.min(q[:,:,0],axis=1)<1.05)&(np.max(q[:,:,0],axis=1)>-1.05)&(np.min(q[:,:,1],axis=1)<1.1)&(np.max(q[:,:,1],axis=1)>-1.12)
  v=v[active];q=q[active];order=np.argsort(q[:,:,2].mean(axis=1))[::-1]
  q[:,:,0]=(1+q[:,:,0])*w/2;q[:,:,1]=(1-q[:,:,1])*h/2
  img=Image.new('RGB',(w,h),'#e7e9e1');g=ImageDraw.Draw(img)
  for j in order:g.polygon(list(q[j,:,:2].flatten()),fill=tuple(colors[v[j]]))
  g.rectangle((0,0,w,35),fill='#182f2c');g.text((12,11),'MINSK WALK / R3    actual model geometry / jets OFF / accelerated',fill='#f4f4e9')
  g.text((w-130,h-25),f"{r['metres']:05.2f} m / 95.35 m",fill='#254339')
  proc.stdin.write(img.tobytes())
proc.stdin.close();assert proc.wait()==0
(out/'continuous-mesh-walk.json').write_text(json.dumps({'lengthMetres':d['metres'],'frames':len(d['frames']),'fps':12,'geometricTriangles':len(d['triangles']),'cameraFrames':d['frames'],'audio':False,'scope':'CPU inspection of the actual opaque model and actual path positions, no jets/markers; not city WebGL footage. Perspective camera placement interpolation unchanged by the proof.'},indent=2)+'\n')
