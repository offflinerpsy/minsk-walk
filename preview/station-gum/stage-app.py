#!/usr/bin/env python3
"""Build a disposable app preview from exact pinned local Git and offline archive."""
import argparse,hashlib,json,os,pathlib,shutil,subprocess,tempfile,zipfile
D=pathlib.Path(__file__).resolve().parent; R=D.parent.parent
BASE='e9c43e75ee9b2eb7f4756a231c21072d0e93bb36'
PINS={8:'664a94bffb6516034c2fccc5a0b7bd0c48c00cfe',51:'54f53d3efc831ccd3f4ba89e38eb12b42c5f8427',52:'1324394170651d68a4ff3d0ac88ad339c23d6393',55:'47fcda9f443eec9e5318594aae4f01b4e1c14f9c',71:'67a9485a0c5ecea16d5a7e778ae2a79f51d7d40f'}
ARCHIVE='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f'
def require(ok,msg):
 if not ok:raise RuntimeError(msg)
def hashobj(t,b):return hashlib.sha1(t.encode()+b' '+str(len(b)).encode()+b'\0'+b).hexdigest()
def git(repo,*cmd):
 e={**os.environ,'GIT_NO_LAZY_FETCH':'1','GIT_ALLOW_PROTOCOL':'','GIT_OPTIONAL_LOCKS':'0','GIT_TERMINAL_PROMPT':'0','GIT_NO_REPLACE_OBJECTS':'1'}
 for k in ('GIT_DIR','GIT_WORK_TREE','GIT_ALTERNATE_OBJECT_DIRECTORIES','GIT_OBJECT_DIRECTORY','GIT_INDEX_FILE'):e.pop(k,None)
 return subprocess.check_output(['git','-C',str(repo),'-c','protocol.allow=never','-c','core.hooksPath=/dev/null',*cmd],env=e)
def tree(repo,h):
 b=git(repo,'cat-file','commit',h); require(hashobj('commit',b)==h,'wrong commit bytes')
 t=b.splitlines()[0].split()[1].decode(); require(hashobj('tree',git(repo,'cat-file','tree',t))==t,'wrong tree bytes')
 return {s.split(b'\t')[1].decode():s.split(b'\t')[0].split()[2].decode() for s in git(repo,'ls-tree','-rz',h).split(b'\0') if s and s.split()[0] in (b'100644',b'100755')}
def once(s,a,b):
 require(s.count(a)==1,'unexpected context: '+a);return s.replace(a,b)
def stable_json(pairs):
 seen={}
 for k,v in pairs:
  require(k not in seen,'duplicate resource ID: '+k);seen[k]=v
 return seen
def checked_inputs(path,repo):
 with open(path,'rb') as f:require(hashlib.file_digest(f,'sha256').hexdigest()==ARCHIVE,'wrong archive SHA')
 with zipfile.ZipFile(path) as z:
  names=z.namelist();require(len(names)==len(set(names)),'duplicate zip entry')
  m=json.loads(z.read('manifest.json'));require(m['repository']=='offflinerpsy/minsk-walk' and m['routes']['85']==[8,51,52,55],'wrong group inputs')
  B={}; counts={}
  reference=json.loads((D/'inputs.json').read_text(),object_pairs_hook=stable_json)
  require(set(r['issue'] for r in reference.values())==set(PINS) and len(reference)==len(PINS),'invalid input IDs')
  for k,one in reference.items():
   n=one['issue'];src=m['inputs'][str(n)]
   require(one['head']==src['head'] and one['head']==PINS[n],'wrong ID/SHA '+k)
   for p,s in one['files'].items():
    require(p in src['files'] and src['files'][p][1]==s,'missing/conflicting hash '+k+':'+p)
  for n,h in PINS.items():
   src=m['inputs'][str(n)];require(src['head']==h,'wrong SHA '+str(n));t=tree(repo,h);B[n]={}
   for p,(f,s,o) in src['files'].items():
    pp=pathlib.PurePosixPath(f);require(not pp.is_absolute() and '..' not in pp.parts,'unsafe input path '+f)
    i=z.getinfo(f);require(i.file_size<100000000 and not i.is_dir() and i.external_attr>>28!=10,'unsafe zip entry')
    require(t.get(p)==o,f'pinned tree mismatch {n}:{p}, expected={t.get(p)}, archive={o}')
    b=z.read(i);require(hashobj('blob',b)==o and hashlib.sha256(b).hexdigest()==s,f'wrong bytes {n}:{p}')
    B[n][p]=b
   counts[n]=len(B[n])
  return B,counts
def stage(o):
 require(o.archive.is_file() and o.deps.is_dir(),'offline input or dependencies not available')
 B,count=checked_inputs(o.archive,o.git)
 base={}
 for p,h in tree(R,BASE).items():
  if p=='index.html' or p.startswith(('docs/qa/','tools/')) and p not in ('tools/build.mjs','tools/check-guide.mjs'):continue
  if p not in ('package.json','package-lock.json','LICENSE','SOURCES.md','PHOTO-CREDITS.md') and not p.startswith(('data/','licenses/','models/','public/','src/','tools/','tests/')):continue
  b=(R/p).read_bytes();require(hashobj('blob',b)==h,'changed exact base path '+p);base[p]=b
 o.output.mkdir()
 def put(p,b):
  dest=o.output/p;dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(b)
 def common(p,inputs):
  with tempfile.TemporaryDirectory() as t:
   t=pathlib.Path(t);(t/'base').write_bytes(base[p]);b=base[p]
   for n in inputs:
    (t/'a').write_bytes(b);(t/'b').write_bytes(B[n][p])
    k=subprocess.run(['git','merge-file','-p',str(t/'a'),str(t/'base'),str(t/'b')],capture_output=True)
    require(k.returncode==0,'conflicting changes to '+p)
    b=k.stdout
  return b
 for p,b in base.items():put(p,b)
 exact={8:['src/additions/station-stop.js','src/additions/station-stop-rider.js'],51:['src/plazaFootprints.js','src/map.js'],52:['src/additions/post-office.js','src/postOfficeGround.js','src/world.js','src/life.js','src/visits.js','src/visits.css','data/places.json','src/main.js','src/walkPanel.js'],55:['src/gumSite.js','src/curbs.js']}
 ids={51:'independence',52:'post-office',55:'gum'}
 media={}
 for n,pp in exact.items():
  for p in pp:put(p,B[n][p])
 for n,id in ids.items():
  p='data/visit-'+id+'.json';require(json.loads(B[n][p])['id']==id,'wrong visit '+id);put(p,B[n][p])
  for p,b in B[n].items():
   if p.startswith('public/') and b!=base.get(p):
    require(p not in media or media[p]==b,'conflicting asset '+p);media[p]=b
 for p,b in media.items():put(p,b)
 g="import { inPlazaFixture } from './plazaFootprints.js'\nimport { postLocal, postFloor, postCollision } from './postOfficeGround.js'\n"+B[55]['src/geo.js'].decode()
 g=once(g,'gumWalkY(x,z,roadHeight) ?? ground(x, z)','gumWalkY(x,z,roadHeight) ?? postFloor(postLocal(x,z),ground) ?? ground(x, z)')
 i=g.index('export const pass =');j=g.index('\nexport function landing',i)
 g=g[:i]+'''export function pass(x,z) {
  if(Math.abs(x)>=edge || Math.abs(z)>=edge || wet(x,z) || inPlazaFixture(x,z) || gumWall(x,z)) return false
  const exterior=postCollision(postLocal(x,z)), house=houseAt(x,z)
  return exterior===false ? false : !house || (exterior===true && house[0]===25387549)
}'''+g[j:]
 put('src/geo.js',g.encode());put('src/avenue.js',common('src/avenue.js',[51,55]))
 s="import independence from '../data/visit-independence.json' with {type:'json'}\nimport gum from '../data/visit-gum.json' with {type:'json'}\n"+B[52]['src/visitData.js'].decode()
 put('src/visitData.js',once(s,'[station, gates, church, hall, opera, postOffice]','[station, gates, church, hall, opera, independence, postOffice, gum]').encode())
 s=B[52]['src/visitSpots.js'].decode()
 w='export const locations = {'
 for n in (51,55):
  probe=B[n]['src/visitSpots.js'].decode();section=probe.split(w,1)[1].split('\n  station:',1)[0]
  s=once(s,w,w+section)
 put('src/visitSpots.js',s.encode())
 # Commit exact dependencies are cloned as an inert fixture, never stage input tests/entrypoints.
 for f in ('adapt.mjs','actor.mjs','verify-transport.mjs','browser.mjs'):
  if (D/f).exists():shutil.copyfile(D/f,o.output/f)
 shutil.copyfile(D/'geometry-transit-receipt.json',o.output/'geometry-transit-receipt.json')
 shutil.copyfile(D/'station-gum.test.mjs',o.output/'tests/station-gum.test.mjs')
 for n in (51,52,55):
  for f in ('SOURCES.md','PHOTO-CREDITS.md'):put('attribution/'+str(n)+'/'+f,B[n][f])
 (o.output/'node_modules').symlink_to(o.deps.resolve())
 put('assembly-inputs.json',json.dumps({'base':BASE,'verifiedBaseFilesWritten':len(base),'filesReadByInput':count,'pinned':PINS,'archiveSHA256':ARCHIVE,'noInputScriptsRun':True,'disabledExitsIssue16':True},indent=2).encode())
if __name__=='__main__':
 a=argparse.ArgumentParser(description=__doc__);a.add_argument('--archive',type=pathlib.Path,required=True);a.add_argument('--git',type=pathlib.Path,required=True);a.add_argument('--deps',type=pathlib.Path,required=True);a.add_argument('--output',type=pathlib.Path,required=True);stage(a.parse_args())
