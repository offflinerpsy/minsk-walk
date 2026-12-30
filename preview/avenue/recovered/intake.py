"""Recover inert accepted #86 resources from the authorized offline snapshot.
Pass --objects for reproducible independent Git attestation where available.
Do NOT substitute export hash validation for pre-loss git tree verification.
"""
import argparse, hashlib, json, os, re, subprocess, zipfile
from pathlib import Path,PurePosixPath
P={'9':'2ae23cf9914f35428341ff453c0f3ad5879f58fe','57':'e0b562eb2740662df39db54f9ff39ba5fe5bd6aa','10':'6ecef31ea1b589b2f779044bfb2e2f748b0781d0','30':'6b72915de244f3f21cd7133e5390c5d6b565ccc8','71':'67a9485a0c5ecea16d5a7e778ae2a79f51d7d40f'}
SHA='76d839132c8415026556dde6a62dda2df37cfef2e2b94dabb28a717cd680400f'
def require(v,e):
 if not v:raise ValueError(e)
def unique_object(items):
 out={}
 for k,v in items:
  require(k not in out,'Duplicate resource or ID: '+k)
  out[k]=v
 return out
def validate_record(issue,record):
 require(record['head']==P[issue],'Wrong SHA '+issue)
 require('files' in record and isinstance(record['files'],dict),'Missing resource table '+issue)
 return record
def resource(path,record,b,expected=None):
 member,sha,oid=record
 require(hashlib.sha256(b).hexdigest()==sha and obj('blob',b)==oid,'Mismatched byte hashes '+path)
 require(expected is None or expected.get(path)==oid,'Pin tree mismatch '+path)
 return True
def obj(t,b):return hashlib.sha1((t+' '+str(len(b))+'\0').encode()+b).hexdigest()
def git(repo,*args):
 env={k:v for k,v in os.environ.items() if not k.startswith('GIT_')}
 env.update(GIT_NO_LAZY_FETCH='1',GIT_ALLOW_PROTOCOL='',GIT_CONFIG_NOSYSTEM='1',GIT_CONFIG_GLOBAL=os.devnull,GIT_NO_REPLACE_OBJECTS='1',GIT_OPTIONAL_LOCKS='0')
 return subprocess.run(['git','-C',str(repo),'-c','protocol.allow=never','-c','core.hooksPath=/dev/null',*args],capture_output=True,check=True,env=env).stdout
def files(repo,ref):
 ret={};b=git(repo,'cat-file','commit',ref);require(obj('commit',b)==ref,'Bad commit reference')
 root=b.splitlines()[0].split()[1].decode();require(obj('tree',git(repo,'cat-file','tree',root))==root,'Bad tree')
 for l in git(repo,'ls-tree','-rz',ref).split(b'\0'):
  if not l:continue
  h,p=l.split(b'\t',1);mode,t,oid=h.decode().split()
  if t=='blob' and mode in ('100644','100755'):ret[p.decode()]=oid
 return ret
def intake(archive,out,objects=None):
 require(not out.exists() or not any(out.iterdir()),'Output must be empty')
 require(hashlib.sha256(archive.read_bytes()).hexdigest()==SHA,'Wrong offline snapshot SHA')
 verified={}
 with zipfile.ZipFile(archive) as z:
  names=set(z.namelist());require(len(names)==len(z.namelist()),'Duplicate ZIP names')
  require(all(x and not PurePosixPath(x).is_absolute() and '..' not in PurePosixPath(x).parts for x in names),'Unsafe ZIP path')
  M=json.loads(z.read('manifest.json'),object_pairs_hook=unique_object)['inputs']
  for issue,ref in P.items():
   record=validate_record(issue,M[issue])
   expected=files(objects,ref) if objects else None
   selected=0
   for path,(member,sha,oid) in record['files'].items():
    require(path and not PurePosixPath(path).is_absolute() and '..' not in PurePosixPath(path).parts,'Unsafe path')
    require(member in names,'Missing resource '+issue+':'+path)
    b=z.read(member);resource(path,(member,sha,oid),b,expected)
    if path.startswith(('data/','src/','models/','public/')) or issue=='71' and path in ('preview/center/inputs.json','preview/center/compatibility.md') or path in ('PHOTO-CREDITS.md','SOURCES.md'):
     dest=out/issue/path;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b);selected+=1
   verified[issue]={'head':ref,'manifestRows':len(record['files']),'selected':selected,'recheckedAgainstLocalGit':expected is not None}
 return verified
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('archive',type=Path);ap.add_argument('out',type=Path);ap.add_argument('--objects',type=Path);a=ap.parse_args()
 print(json.dumps(intake(a.archive,a.out,a.objects),indent=2))
