"""Own CPU browser checks (four emulated profiles); does not contact the network."""
import argparse,json,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser()
ap.add_argument('html',type=Path);ap.add_argument('out',type=Path)
ap.add_argument('--chromium',default='/tmp/mw-shared-chrome/chrome-headless-shell-linux64/chrome-headless-shell')
ap.add_argument('--mode',choices=['fallback','webgl'],required=True)
ap.add_argument('--width',type=int,required=True);a=ap.parse_args()
a.out.mkdir(exist_ok=True,parents=True)
href=a.html.resolve().as_uri()
w=a.width;h=844 if w==390 else 875
errs=[];network=[];results={'mode':a.mode,'viewport':[w,h],'screens':[],'checks':[]}
def sign(page,selector):
 return page.locator(selector).first.get_attribute('value')
with sync_playwright() as p:
 args=['--no-sandbox','--no-zygote','--disable-dev-shm-usage']
 args+=['--disable-webgl','--disable-gpu'] if a.mode=='fallback' else ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 browser=p.chromium.launch(executable_path=a.chromium,args=args)
 ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=w==390,has_touch=w==390,reduced_motion='reduce')
 page=ctx.new_page();page.set_default_timeout(22_000)
 page.route('http**', lambda r:(network.append(r.request.url),r.abort()))
 page.on('pageerror',lambda e:errs.append(str(e)))
 def snap(name):
  page.screenshot(path=str(a.out/(name+'.jpg')),type='jpeg',quality=84,timeout=22_000)
  results['screens'].append(name)
 def pos():
  return page.locator('#trailBar').evaluate('e=>Number(e.value)')
 try:
  start=time.monotonic()
  page.goto(href+'?walk=preview-avenue&metres=270#october',wait_until='domcontentloaded')
  page.locator('#trailPanel').wait_for(state='visible')
  page.locator('#loading').wait_for(state='hidden')
  results['firstVisibleTrailMs']=(time.monotonic()-start)*1000
  results['gl']=page.evaluate('''()=>{const c=document.createElement('canvas'),g=c.getContext('webgl2');return g?{renderer:g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||g.RENDERER)}:null}''')
  assert bool(results['gl'])==(a.mode=='webgl'),results['gl']
  snap('route-day')
  basePos=pos()
  if a.mode=='webgl':
   page.locator('#trailReverse').click()
   assert abs(pos()-basePos)<.2,(pos(),basePos)
   results['checks'].append('route link and reverse kept distance')
  else:results['checks'].append('discrete fallback: direction button is intentionally unavailable')
  page.locator('#trailMap').click()
  snap('route-map')
  results['checks'].append('map opened and captured')
  page.locator('#closeMap').click()
  stored=pos()
  page.locator('#trailPhoto').click()
  page.locator('#openVisit').click()
  page.locator('#vPair').click()
  page.wait_for_function("""()=>{const f=document.getElementById('vImage');return f?.complete&&f?.naturalWidth>0}""")
  page.locator('#vReturn').click()
  page.locator('#vClose').click()
  page.locator('#trailPanel').wait_for(state='visible')
  assert abs(pos()-stored)<.04,(pos(),stored)
  results['checks'].append('route to visit, paired photo, same route metre on return')
  if w==390:page.locator('#mobileSearch').click()
  page.locator('#query').fill('Дворец профсоюзов')
  page.wait_for_function("document.querySelector('#results')?.innerText.includes('профсоюзов')")
  results['checks'].append('search returns new landmark')
  for visit,i in [('october',4),('trade-unions',4),('victory',4)]:
   for phase in ['day','night']:
    page.goto(href+'?visit='+visit+'&angle='+str(i)+('&time=night' if phase=='night' else ''),wait_until='domcontentloaded')
    page.locator('#vPair').wait_for(state='visible')
    page.locator('#loading').wait_for(state='hidden')
    snap(visit+'-view4-'+phase)
    if phase=='night':continue
    title=page.locator('#vTitle').inner_text()
    page.locator('#vPair').click()
    page.wait_for_function('''()=>{const f=document.getElementById('vImage');return f?.complete&&f?.naturalWidth>0}''')
    if visit=='victory':
     link=page.locator('#vCredit a[href*="nemiga.info/karta-minska"]').get_attribute('href')
     assert link=='https://www.nemiga.info/karta-minska/victory-square/bembel.htm'
     loc=page.locator('#vLocatorOverlay rect')
     assert tuple(int(loc.get_attribute(k)) for k in ('x','y','width','height'))==(528,434,67,40)
    snap(visit+'-photopair')
    page.locator('#vReturn').click()
    assert page.locator('#vTitle').inner_text()==title
    results['checks'].append('photo return to '+visit+' same camera')
  page.goto(href+'?walk=preview-avenue&metres=270#october',wait_until='domcontentloaded')
  page.locator('#trailPanel').wait_for(state='visible')
  page.locator('#loading').wait_for(state='hidden')
  results['frameTiming']=page.evaluate('''()=>new Promise(resolve=>{const ds=[];let last;function f(t){if(last!==undefined)ds.push(t-last);last=t;if(ds.length>=30){ds.sort((a,b)=>a-b);resolve({p95:ds[Math.ceil(ds.length*.95)-1],n:ds.length,usedHeap:performance.memory?.usedJSHeapSize??null})}else requestAnimationFrame(f)}requestAnimationFrame(f)})''')
  results['status']='pass' if not errs and not network else 'review-errors'
 except BaseException as e:results['status']='blocked';results['error']=str(e)
 finally:
  results.update(errors=errs,externalRequests=network)
  (a.out/'receipt.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
  browser.close()
if results['status']!='pass':raise SystemExit(2)
