"""Compare identical baseline/candidate route in headless Chromium. CLI: chromium old-dist/index.html new-dist/index.html [webgl]. No network."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys,hashlib,statistics,math
chrome,raw_a,raw_b=sys.argv[1:4];a=Path(raw_a).resolve();b=Path(raw_b).resolve();live='webgl' in sys.argv[4:]
out={'browser':None,'mode':'WebGL2 software' if live else 'WebGL disabled','viewport':[390,844],'url':'?walk=old-town#town-hall','trials':[],'note':'Same CPU and Chromium build, alternating fresh contexts. Wall clock includes other concurrent lanes and is not physical-device performance. 12 genuine rAF intervals; only identical common scene/route sampled.'}
with sync_playwright() as w:
 br=w.chromium.launch(executable_path=chrome,args=['--no-sandbox','--disable-dev-shm-usage','--disable-extensions','--disable-background-networking']+(['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if live else ['--disable-webgl']))
 out['browser']=br.version
 for lab,file in [('base',a),('wheel',b),('wheel',b),('base',a)]:
  c=br.new_context(viewport={'width':390,'height':844},device_scale_factor=1,reduced_motion='reduce');c.route('http**://**/*',lambda r:r.abort());p=c.new_page();p.goto(file.as_uri()+out['url'],wait_until='domcontentloaded',timeout=180000)
  p.wait_for_function("!document.getElementById('trailPanel').hidden && document.getElementById('loading').hidden",timeout=180000);assert p.evaluate("document.body.classList.contains('live')")==live
  raw=p.evaluate("""async()=>{const t=performance.now(),d=[];let last=t;for(let i=0;i<13;i++){await new Promise(ok=>requestAnimationFrame(ok));const k=performance.now();if(i)d.push(k-last);last=k}return{usableMs:t,frameMs:d}}""")
  raw.update(label=lab,bytes=file.stat().st_size,sha256=hashlib.sha256(file.read_bytes()).hexdigest(),jsHeapBytes=c.new_cdp_session(p).send('Runtime.getHeapUsage')['usedSize'])
  out['trials'].append(raw);c.close()
 br.close()
for key in ['wheel','base']:
 ss=[x for x in out['trials'] if x['label']==key];ints=sorted(x for r in ss for x in r['frameMs']);out[key]={'medianUsableMs':round(statistics.median(r['usableMs'] for r in ss),1),'p95FrameMs':round(ints[math.ceil(.95*len(ints))-1],1),'medianHeapBytes':int(statistics.median(r['jsHeapBytes'] for r in ss))}
print(json.dumps(out,indent=2))
