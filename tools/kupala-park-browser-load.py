"""Usage: python3 tools/kupala-park-browser-load.py CHROMIUM BASELINE_OFFLINE_HTML
Uses the same actual 390x844 Chromium fallback for the base and the patch.
This isolates full HTML, JS startup and the default map; it is not physical device FPS.
"""
import hashlib,json,statistics,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]; files={'main':Path(sys.argv[2]).resolve(),'park':root/'dist/index.html'}
d={'mode':'one Chromium process, WebGL disabled, 390×844 DPR 1, eight new browser contexts in balanced order. Both URLs use avenue start; tested same unchanged view to avoid measuring different artwork. CPU timings are descriptive.', 'inputs':{},'trials':[]}
for k,p in files.items():d['inputs'][k]={'htmlBytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=sys.argv[1],args=['--disable-gpu','--disable-webgl','--disable-background-networking','--disable-dev-shm-usage','--no-sandbox'])
 d['chromium']=b.version
 for mode in ('main','park','park','main','park','main','main','park'):
  ct=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,has_touch=True)
  ct.route('http**://**/*',lambda r:r.abort()); pg=ct.new_page();sess=ct.new_cdp_session(pg);sess.send('Performance.enable')
  pg.goto(files[mode].as_uri()+'?walk=avenue',wait_until='domcontentloaded',timeout=150000);pg.locator('#loading').wait_for(state='hidden',timeout=150000);pg.locator('#trailPanel').wait_for();js=pg.evaluate("""async()=>{await document.fonts.ready; const s=document.getElementById('still');await s.decode(); const ns=performance.getEntriesByType('navigation')[0];return {domContentLoadedMs:ns.domContentLoadedEventEnd,wallToDecodedMs:performance.now(),image:[s.naturalWidth,s.naturalHeight],gl:document.body.classList.contains('live'),route:location.search}}""");m={a['name']:a['value'] for a in sess.send('Performance.getMetrics')['metrics']}
  assert js['image'][0]>0 and js['gl'] is False and js['route'].startswith('?walk=avenue'),js
  d['trials'].append({'variant':mode,**js,'jsHeapUsedMiB':m['JSHeapUsedSize']/1048576,'taskMs':m['TaskDuration']*1000});ct.close()
 b.close()
d['medians']={k:{p:statistics.median(a[p] for a in d['trials'] if a['variant']==k) for p in ['domContentLoadedMs','wallToDecodedMs','jsHeapUsedMiB','taskMs']} for k in files}
print(json.dumps(d,ensure_ascii=False,indent=2))
