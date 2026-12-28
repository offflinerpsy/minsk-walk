# python deeplinks-47-48.py REPOSITORY OUT SLUG ; fresh fallback document for every public URL.
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json,hashlib,base64,os
repo=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True,parents=True)
slug=sys.argv[3];views=json.loads((repo/'data'/('visit-'+slug+'.json')).read_text())['views']
file=(repo/'dist/index.html').resolve();url=file.as_uri();sha=lambda b:hashlib.sha256(b).hexdigest()
D={'release':sha(file.read_bytes()),'profiles':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','chrome-headless-shell'),args=['--no-sandbox','--disable-webgl','--disable-dev-shm-usage','--disable-extensions'])
 D['browser']=b.version
 for w,h in [(390,844),(1350,875)]:
  pg=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce')
  logs=[];pg.on('pageerror',lambda e:logs.append(str(e))); rows=[]
  for i,v in enumerate(views,1):
   location='?visit='+slug+'&angle='+str(i)+'#'+slug
   pg.goto(url+location,wait_until='domcontentloaded',timeout=90000)
   pg.locator('#vTitle').wait_for()
   state=pg.evaluate('''async()=>{const img=document.querySelector('#vImage');await img.decode();return {angle:+document.querySelector('[data-camera][aria-pressed=true]').dataset.camera+1,title:document.querySelector('#vTitle').textContent,visiting:document.body.classList.contains('visiting'),live:document.body.classList.contains('live'),src:img.src,labels:[...document.querySelectorAll('#vSpots button')].map(b=>b.textContent),url:location.search+location.hash}}''')
   got=sha(base64.b64decode(state.pop('src').split(',',1)[1]));assert got==sha((repo/'public/visits'/f'{slug}-{i}.webp').read_bytes());assert state['angle']==i and state['title']==v['title'] and state['visiting'] and not state['live'] and state['labels'],state;rows.append({'requested':location,'posterSHA256':got,**state})
  assert not logs;D['profiles'].append({'width':w,'height':h,'rows':rows,'exceptions':logs}); pg.close()
 b.close()
(out/'fresh-deep-links.json').write_text(json.dumps(D,ensure_ascii=False,indent=2));print(len(views)*2,'fresh opened links passed')
