"""Photograph each frozen Chromium-WebGL2 exhibit, as rendered in its entire viewport with its actual controls; real-time application clock, ordinary compositor screenshot. Uses only the same build's loopback web form. No browser injection other than observation of WebGL camera matrices."""
from pathlib import Path
import os,sys,json,time,hashlib
from datetime import datetime,timezone
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from threading import Thread
from urllib.parse import urlsplit
root=Path(sys.argv[1]).resolve();dest=Path(sys.argv[2]);slug=sys.argv[3];w=int(sys.argv[4]);h={390:844,1350:875}[w]
views=json.loads((root/'data'/('visit-'+slug+'.json' if slug!='trade-unions' else 'trade-unions-visit.json')).read_text())['views']
sha=lambda b:hashlib.sha256(b).hexdigest();par=json.loads((dest/'online-offline-parity.json').read_text());assert par['localWebPackageSHA256']==sha((root/'index.html').read_bytes()) and par['everyOtherByteIdentical']
probe=Path(__file__).with_name('online.py').read_text().split('probe="""',1)[1].split('"""',1)[0]
class NoNet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(NoNet,directory=str(root)));Thread(target=s.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{s.server_port}'
f=dest/f'{slug}-native-gallery-{w}.json'
out={'slug':slug,'viewport':[w,h],'artifactSHA256':par['localWebPackageSHA256'],'correspondingStandaloneSHA256':par['offlinePackageSHA256'],'success':False,'capture':'full UI with labels, ordinary application real-time RAF, native chromium compositor, DPR1, live WebGL2 not fallback; photon comparison panes independently validated in interactive test','frames':[],'errors':[]}
if f.exists():
 old=json.loads(f.read_text()); assert old['artifactSHA256']==out['artifactSHA256'];out['frames']=[a for a in old['frames'] if (dest/a['file']).is_file() and sha((dest/a['file']).read_bytes())==a['sha256']];print('resume',len(out['frames']),flush=True)
done={(a['phase'],a['view']) for a in out['frames']}
def persist():f.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--disable-component-update','--disable-extensions','--use-gl=angle','--use-angle=gl-egl','--disable-vulkan','--ignore-gpu-blocklist','--disable-gpu-watchdog','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
  p=b.new_page(viewport=dict(width=w,height=h),device_scale_factor=1,reduced_motion='reduce');p.add_init_script(probe);p.context.set_default_timeout(20000);p.on('pageerror',lambda e:out['errors'].append(str(e)));p.route('http**://**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  p.goto(origin+f'/index.html?visit={slug}&angle=1#{slug}',wait_until='domcontentloaded',timeout=120000);p.locator('#loading').wait_for(state='hidden',timeout=180000);p.wait_for_function("document.body.classList.contains('live') && document.getElementById('vImage').hidden && !!window.__view",timeout=180000)
  g=p.evaluate("()=>{let g=document.querySelector('#world').getContext('webgl2');return [g.getParameter(g.VERSION),g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),innerWidth,innerHeight,devicePixelRatio]}");assert g[2:]==[w,h,1] and 'llvmpipe' in g[1];out['gpu']=g[:2];out['browser']=b.version
  for nm,tag in [('day','День'),('night','Ночь')]:
   for i,v in enumerate(views,1):
    if (nm,i) in done:continue
    js="""async([i,tag,x,z])=>{const k=x=>document.getElementById(x);document.querySelector('[data-camera="'+(i-1)+'"]').click();for(let j=0;j<4&&!k('vTime').title.includes(tag);j++)k('vTime').click();let n=0,good=0;for(;n<20&&good<2;n++){await new Promise(requestAnimationFrame);const m=window.__view;if(m){const ax=-(m[0]*m[12]+m[1]*m[13]+m[2]*m[14]),az=-(m[8]*m[12]+m[9]*m[13]+m[10]*m[14]);good=Math.hypot(ax-x,az-z)<.015?good+1:0}}if(good<2||!k('vImage').hidden)throw Error('Native camera unresolved '+i);let r=e=>{let a=e.getBoundingClientRect();return [a.x,a.y,a.width,a.height]};return {camera:window.__view.slice(),phaseTitle:k('vTime').title,viewTitle:k('vTitle').innerText,overlay:r(k('vStage')),pins:[...k('vSpots').querySelectorAll('button')].map(e=>[e.innerText,r(e)]),frameCheck:n,actualURL:location.search+location.hash}}"""
    row=p.evaluate(js,[i,tag,v['pose'][0],v['pose'][1]]);assert tag in row['phaseTitle'] and row['viewTitle']==v['title'] and row['pins'];name=f'{slug}-{i:02d}-{nm}-native-viewport-{w}x{h}.jpg'
    data=p.screenshot(type='jpeg',quality=76,timeout=22000,scale='css',animations='allow');im=Image.open(BytesIO(data));assert im.size==(w,h);st=row['overlay'];box=(max(0,int(st[0])),max(0,int(st[1])),min(w,int(st[0]+st[2])),min(h,int(st[1]+st[3])));ext=im.crop(box).convert('L').getextrema();assert ext[1]-ext[0]>8,ext;(dest/name).write_bytes(data);row.update(phase=nm,view=i,file=name,sha256=sha(data),stageLumaExtrema=list(ext),bytes=len(data));out['frames'].append(row);persist();print(nm,i,ext,len(data),flush=True)
  assert len(out['frames'])==2*len(views) and not out['errors'];out['success']=True;persist();b.close()
except BaseException as e:
 out['failure']=repr(e);persist();raise
finally:s.shutdown()
