# Entry for the exact checks used per profile. No application changes.
from pathlib import Path
import sys,runpy,json,hashlib
p=Path(__file__).parent; root=Path(sys.argv[1]); out=Path(sys.argv[2]); slug=sys.argv[3];w=int(sys.argv[4]); mode=sys.argv[5]; pref=('compact-live.py' if mode=='webgl' and w==1350 else 'full-grid.py');
import fcntl
lk=(out/f'.lock-{slug}-{mode}-{w}').open('a');fcntl.flock(lk,fcntl.LOCK_EX)
existing=out/f'{slug}-{mode}-{w}.json'
if existing.is_file():
 row=json.loads(existing.read_text());h=hashlib.sha256((root/'dist/index.html').read_bytes()).hexdigest()
 if row.get('success') and row.get('buildSHA256')==h: print('already verified',h);sys.exit(0)
runpy.run_path(str(p/pref),run_name='__main__')
