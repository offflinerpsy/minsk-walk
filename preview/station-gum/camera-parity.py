"""Compare exact accepted camera assignments in three separate owned data fixtures."""
import argparse,json,pathlib,subprocess,tempfile
from importlib.util import spec_from_file_location,module_from_spec
D=pathlib.Path(__file__).resolve().parent
spec=spec_from_file_location('stage_app',D/'stage-app.py')
M=module_from_spec(spec);spec.loader.exec_module(M)
R=lambda p:str(p.resolve())
args=argparse.ArgumentParser(description=__doc__)
args.add_argument('--archive',required=True,type=pathlib.Path);args.add_argument('--git',required=True,type=pathlib.Path);args.add_argument('--group',required=True,type=pathlib.Path)
a=args.parse_args();data,counts=M.checked_inputs(a.archive,a.git)
result={}
for n,id,extra in [(51,'independence',['plazaFootprints.js']),(52,'post-office',['postOfficeGround.js']),(55,'gum',['gumSite.js'])]:
 with tempfile.TemporaryDirectory() as scratch:
  w=pathlib.Path(scratch)
  for p in ['src/geo.js','src/underpasses.js',*[f'src/{k}' for k in extra],
     'data/city.json','data/heights.json','data/places.json',f'data/visit-{id}.json']:
   q=w/p;q.parent.mkdir(exist_ok=True,parents=True);q.write_bytes(data[n][p])
  q=w/'parity.mjs';q.write_text('''
import {pathToFileURL} from 'node:url'
import {readFileSync as read} from 'node:fs'
import {surface as isolated} from './src/geo.js'
const [path,id]=process.argv.slice(2)
const {surface:group}=await import(pathToFileURL(path+'/src/geo.js').href)
const file='/data/visit-'+id+'.json'
const raw=read('.'+file)
if(!raw.equals(read(path+file)))throw Error('card changed '+id)
const v=JSON.parse(raw)
function w(surface,[x,z,h,a,b,t]){
  const y=surface(x,z)+h,d=surface(a,b)+t-y
  return {eye:[x,y,z],target:[a,y+d,b],yaw:Math.atan2(x-a,z-b),pitch:Math.atan2(d,Math.hypot(x-a,z-b))}
}
const proof=v.views.map((s,i)=>{
 const u=w(isolated,s.pose),v=w(group,s.pose)
 if(JSON.stringify(u)!==JSON.stringify(v))throw Error('pose differs '+id+' '+i)
 return {angle:i+1,link:'?visit='+id+'&angle='+(i+1),...v}
})
console.log(JSON.stringify(proof))
''')
  r=subprocess.check_output(['node','parity.mjs',R(a.group),id],cwd=w,text=True)
  result[id]=json.loads(r)
print(json.dumps({'perCameraExactIsolatedParity':result,'cameras':sum(map(len,result.values())),'scope':'Source poses, eye positions, targets, yaw and pitch; not lighting or occlusion pixels'},indent=2,ensure_ascii=False))
