"""Check the tracked web edition over ephemeral loopback HTTP, not a web publication."""
import functools,hashlib,json,threading,sys,os
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse,unquote
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve();d=Path(sys.argv[2]).resolve();slug=sys.argv[3];v=json.loads((root/'data'/('visit-'+slug+'.json')).read_text());h=lambda b:hashlib.sha256(b).hexdigest()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));t=threading.Thread(target=srv.serve_forever,daemon=True);t.start()
base='http://127.0.0.1:'+str(srv.server_address[1]);D={'entrySHA256':h((root/'index.html').read_bytes()),'mode':'Local HTTP server serving repository web entry, no deployment','rows':[],'pageErrors':[],'failedLocalAssets':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-webgl','--disable-dev-shm-usage']);p=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
  p.on('pageerror',lambda e:D['pageErrors'].append(str(e)));p.on('response',lambda r:(D['failedLocalAssets'].append([r.status,r.url.replace(base,'')]) if r.status>=400 and r.url.startswith(base) else None))
  for i,angle in enumerate(v['views'],1):
   path='/?visit='+slug+'&angle='+str(i)+'#'+slug;p.goto(base+path,wait_until='domcontentloaded');p.locator('#vTitle').wait_for()
   def asset(expected):
    e=p.locator('#vImage');e.evaluate('e=>e.decode()');src=e.evaluate('e=>e.currentSrc');response=p.request.get(src);assert response.ok and unquote(urlparse(src).path)=='/public/'+expected
    actual=h(response.body());assert actual==h((root/'public'/expected).read_bytes());return {'path':unquote(urlparse(src).path),'sha256':actual}
   assert p.locator('#vTitle').inner_text()==angle['title'];poster=asset(f'visits/{slug}-{i}.webp');p.locator('#vPair').evaluate('e=>e.click()');photo=asset(angle.get('compareCrop') or angle['match']);p.locator('#vReturn').evaluate('e=>e.click()');assert int(p.locator('[data-camera][aria-pressed=true]').get_attribute('data-camera'))+1==i
   D['rows'].append({'angle':i,'url':path,'poster':poster,'pairedPhoto':photo})
  b.close()
 assert not D['pageErrors'] and not D['failedLocalAssets'],D
 D['success']=True
finally:
 srv.shutdown();srv.server_close();d.mkdir(exist_ok=True,parents=True);(d/'served-web-entry.json').write_text(json.dumps(D,ensure_ascii=False,indent=2)+'\n')
