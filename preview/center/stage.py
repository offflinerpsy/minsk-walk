"""Prepare one unpublished offline build using ONLY the four local, pinned input trees.
Usage: python preview/center/stage.py OUT CIRCUS SQUARE THEATRE GATES
All inputs are read-only. OUT is newly created and must not already exist.
"""
import sys,hashlib,json,subprocess,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE=HERE.parent.parent
MANIFEST=json.loads((HERE/'inputs.json').read_text())
def digest(data):return hashlib.sha256(data).hexdigest()
def register(ids,new):
 if new in ids:raise ValueError('Duplicate ID '+new)
 ids.add(new)
def checked(root,rel,expected):
 path=(root/rel).resolve()
 if not path.is_relative_to(root) or not path.is_file():raise ValueError('Missing or outside resource '+rel)
 buf=path.read_bytes()
 if digest(buf)!=expected:raise ValueError('Content mismatch '+rel)
 return buf
def verify(root,pack):
 got=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD'],text=True).strip()
 if got!=pack['head']:raise ValueError('Incorrect SHA '+got+'; expected '+pack['head'])
 return {p:checked(root,p,h) for p,h in pack['files'].items()}
def stage(out,roots):
 if len(roots)!=4:raise ValueError('Four source directories required in order: circus, square, theatre, gates')
 roots=[r.resolve() for r in roots];out=out.resolve()
 if out.exists() or any(out.is_relative_to(r) for r in [BASE,*roots]):raise ValueError('Output must be new and outside source trees')
 places=json.loads((BASE/'data/places.json').read_text()); ids={p['id'] for p in places}
 files={};used={}
 for (slug,pack),root in zip(MANIFEST.items(),roots):
  data=verify(root,pack);register(ids,slug);matching=[p for p in json.loads(data.pop('data/places.json')) if p['id']==slug]
  if len(matching)!=1:raise ValueError('Missing/duplicate place '+slug)
  places+=matching
  for rel,buf in data.items():
   if rel.startswith('docs/') or rel in ('PHOTO-CREDITS.md','SOURCES.md'):rel='credits/'+slug+'/'+rel
   if rel in files or (BASE/rel).exists():raise ValueError('Duplicate resource '+rel)
   used[rel]=slug;files[rel]=buf
 if not (BASE/'node_modules').is_dir():raise ValueError('Prepare base dependencies first: npm ci')
 out.mkdir()
 for rel in ('data','src','tools','tests','public','models','licenses'):
  shutil.copytree(BASE/rel,out/rel)
 for rel in ('package.json','package-lock.json','PHOTO-CREDITS.md','SOURCES.md','LICENSE','README.md'):
  shutil.copy2(BASE/rel,out/rel)
 (out/'node_modules').symlink_to(BASE/'node_modules',target_is_directory=True)
 for rel,buf in files.items():
  dest=out/rel;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(buf)
 for rel in HERE.joinpath('overrides').rglob('*'):
  if rel.is_file():shutil.copy2(rel,out/rel.relative_to(HERE/'overrides'))
 (out/'data/places.json').write_text(json.dumps(places,ensure_ascii=False,indent=2)+'\n')
 print('Prepared',len(ids),'places;',len(files),'unique imported files in',out)
if __name__=='__main__':stage(Path(sys.argv[1]),[Path(p) for p in sys.argv[2:]])
