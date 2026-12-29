"""Rebuild the isolated #84 scene only when the exact e9c43e75 base is local."""
import hashlib,json,pathlib,shutil,subprocess,sys,tempfile,zipfile,os
from compose import compose,wire
from stage_test_contracts import stage_contracts
P=pathlib.Path
PIN='e9c43e75ee9b2eb7f4756a231c21072d0e93bb36'
ARCHIVE='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f'
pins={'44':'f9a449c00eae41b2345a5884be20865805b73861','47':'6c568e6574c8ee559ed7d9925dbeae4f236feef4','48':'877c411d583de332b7b56bd5503cba46cd006381','26':'ae4003c9d5fea77b67b003b17966cf2fb5f50763','43':'861784abacbc14c4e946fd516486fbffba287308','27':'a892ca8a581f1906c525469ff4399ef94700d020','71':'67a9485a0c5ecea16d5a7e778ae2a79f51d7d40f'}
ids={'44':'music','47':'zybitskaya','48':'bridge','26':'trinity','43':'bogdanovich','27':'island'}
def fail(c,s):
 if not c:raise ValueError(s)
def require_unique_ids(ids, scope='resource'):
 fail(len(set(ids))==len(ids),'duplicate '+scope+' ID')
def require_archive_version(inp,pin,n):
 fail(inp['head']==pin,'wrong pinned version '+n)
def require_single_static(f,variants):
 fail(not f.startswith('public/') or len(set(variants))==1,'resource collision '+f)
def run(b,*a):
 env={k:v for k,v in os.environ.items() if not k.startswith('GIT_')}
 env.update(GIT_NO_LAZY_FETCH='1',GIT_ALLOW_PROTOCOL='',GIT_CONFIG_NOSYSTEM='1',GIT_CONFIG_GLOBAL='/dev/null',GIT_OPTIONAL_LOCKS='0')
 return subprocess.run(['git','-c','protocol.allow=never','-c','core.hooksPath=/dev/null','--no-replace-objects','-C',str(b),*a],capture_output=True,check=True,env=env).stdout
def oid(b):return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
def main():
 b,z,o=map(lambda s:P(s).resolve(),sys.argv[1:])
 fail(not o.exists() and b not in o.parents,'output must be new and separate from exact base')
 fail(hashlib.file_digest(z.open('rb'),'sha256').hexdigest()==ARCHIVE,'wrong or incomplete archive')
 tree={}
 for l in run(b,'ls-tree','-rz',PIN).split(b'\0'):
  if not l:continue
  h,f=l.split(b'\t',1);mode,kind,key=h.split()
  if kind==b'blob' and mode in [b'100644',b'100755']: tree[f.decode()]=key.decode()
 fail(all(k in tree for k in ('package.json','src/geo.js','data/old-town-walk.json')),'exact base tree unavailable')
 with tempfile.TemporaryDirectory(dir=o.parent) as tmp:
  stage=P(tmp)/'out';stage.mkdir()
  def put(f,d):
   (stage/f).parent.mkdir(parents=True,exist_ok=True);(stage/f).write_bytes(d)
  for f,k in tree.items():
   if not f.startswith(('src/','data/','public/','tests/','tools/','docs/','models/','licenses/')) and f not in ('SOURCES.md','PHOTO-CREDITS.md','package.json','package-lock.json'):continue
   d=run(b,'cat-file','blob',k);fail(oid(d)==k,'bad base bytes '+f)
   put(f,d)
  (stage/'node_modules').symlink_to((b/'node_modules').resolve(strict=True),target_is_directory=True)
  with zipfile.ZipFile(z) as Z:
   m=json.loads(Z.read('manifest.json'));fail(len(Z.namelist())==len(set(Z.namelist())),'duplicate ZIP members');w={}
   for n,k in pins.items():
    inp=m['inputs'][n];require_archive_version(inp,k,n)
    for f,a in inp['files'].items():
     member,sha,k=a;fail(not f.startswith('/') and set(f.split('/')).isdisjoint({'..','.',''}) and '\\' not in f,'invalid file name')
     if n=='71':
      if f in ('preview/center/README.md','preview/center/compatibility.md','preview/center/inputs.json'):
       d=Z.read(member);fail(oid(d)==k and hashlib.sha256(d).hexdigest()==sha,'wrong adapter source')
      continue
     if k==tree.get(f) or not f.startswith(('src/','data/','public/','models/','licenses/')) and f not in ('SOURCES.md','PHOTO-CREDITS.md'):continue
     d=Z.read(member);fail(oid(d)==k and hashlib.sha256(d).hexdigest()==sha,'wrong resource '+f)
     w.setdefault(f,{})[ids[n]]=d
   fail(all('data/visit-'+id+'.json' in w for id in ids.values()),'missing visit')
   require_unique_ids(list(ids.values()),'visit')
   for f,V in w.items():
    d0=(stage/f).read_bytes() if (stage/f).is_file() else b''
    if f=='data/places.json':
     p=json.loads(d0);require_unique_ids([o['id'] for o in p],'base');M={o['id']:o for o in p}
     for id,d in V.items():
      a=json.loads(d);require_unique_ids([p['id'] for p in a]);N={p['id']:p for p in a}
      if id in N:M[id]=N[id]
     put(f,json.dumps(list(M.values()),ensure_ascii=False,indent=2).encode());continue
    if f in ('SOURCES.md','PHOTO-CREDITS.md'):
     put(f,d0+b'\n\n'+b'\n\n'.join((f'### {id}\n\n'.encode()+d) for id,d in V.items()));continue
    dd=list(dict.fromkeys(V.values()))
    if len(dd)==1:put(f,dd[0]);continue
    require_single_static(f,dd)
    data=compose(f,d0.decode(),{id:d.decode() for id,d in V.items()})
    if data is not None:put(f,data.encode());continue
    d=d0
    for v in dd:
     A,B,C=(P(tmp)/k for k in 'ABC')
     A.write_bytes(d);B.write_bytes(d0);C.write_bytes(v)
     r=subprocess.run(['git','merge-file','-p',A,B,C],capture_output=True)
     fail(r.returncode==0,'unresolved shared paths '+f);d=r.stdout
    put(f,d)
  wire(stage)
  relief=stage/'src/oldfront.js'
  raw=relief.read_text()
  fail(raw.count("return g")==3,'opaque view optimization has stale anchors')
  (stage/'src/oldfront-preview-reference.js').write_text(raw)
  relief.write_text("import { hiddenOpaqueFaces } from './svislachOpaqueFaces.js'"+chr(10)+raw.replace('return g','return hiddenOpaqueFaces(g,cube)'))
  shutil.copyfile(P(__file__).with_name('opaque-faces.js'),stage/'src/svislachOpaqueFaces.js')
  shutil.copyfile(P(__file__).with_name('svislach-walk.json'),stage/'data/svislach-walk.json')
  stage_contracts(stage)
  stage.rename(o)
if __name__=='__main__':
 try: main()
 except (ValueError,KeyError,OSError,subprocess.CalledProcessError) as e:print('STOP:',e,file=sys.stderr);sys.exit(2)
