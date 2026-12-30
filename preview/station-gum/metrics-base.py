"""Prepare exact main with read-only browser measurement hook in an isolated copy."""
import argparse,os,pathlib,shutil,subprocess
D=pathlib.Path(__file__).resolve().parents[2]
a=argparse.ArgumentParser();a.add_argument('out',type=pathlib.Path);a.add_argument('deps',type=pathlib.Path);o=a.parse_args()
o.out.mkdir()
for p in ('package.json','package-lock.json','licenses','public','models','data','src'):
 s=D/p;v=o.out/p
 if s.is_dir():shutil.copytree(s,v)
 else:shutil.copyfile(s,v)
(o.out/'tools').mkdir();shutil.copyfile(D/'tools'/'build.mjs',o.out/'tools'/'build.mjs')
(o.out/'node_modules').symlink_to(o.deps.resolve())
p=o.out/'src/world.js';s=p.read_text();k='    optics.draw(scene)'
if s.count(k)!=1:raise RuntimeError('baseline instrumentation changed')
s=s.replace(k,k+'''\n    if(new URLSearchParams(location.search).has('previewStats')) window.__stationGumStats={camera:[cp.x,cp.y,cp.z,camera.rotation.y,camera.rotation.x],draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,frames:(window.__stationGumStats?.frames||0)+1,frameMs:dt*1000};''')
p.write_text(s)
