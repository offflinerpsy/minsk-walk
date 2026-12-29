"""Select each real stop from the route map and find the park by its title; works unchanged in live and static modes."""
import json,hashlib,sys,os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];build=root/'dist/index.html';data=json.loads((root/'data/kupala-park-walk.json').read_text());dump=root/os.environ.get('KUPALA_EVIDENCE','docs/evidence/kupala-park')/'browser'
def map_and_find(page,w,h,mode):
 path=data['path'];xs,zs=zip(*path);a=(max(xs)+min(xs))*.5;b=(max(zs)+min(zs))*.5;s=min(3.4,max(.12,min((w-100)/(max(xs)-min(xs)),(h-190)/(max(zs)-min(zs)))))
 rows=[]
 # Begin the ordered ten-stop map exercise at the start. The separate caller
 # already measured its return to the museum; the coincident start/end node
 # otherwise intentionally resolves to whichever endpoint is closer along the route.
 page.locator('#trailBar').evaluate("e=>{e.value='0';e.dispatchEvent(new Event('input'))}")
 page.evaluate("""()=>{window.pEvents=[];for(const nm of ['pointerdown','pointerup','pointercancel','click'])document.getElementById('atlas').addEventListener(nm,e=>window.pEvents.push([nm,e.target.id,e.clientX,e.clientY]),true)}""")
 for k,stop in enumerate(data['stops']):
  page.locator('#trailMap').evaluate('(e)=>e.click()');assert page.locator('#atlas').is_visible();x,z=path[stop['index']];u=w/2+(x-a)*s;v=h/2+(z-b)*s
  got=page.evaluate('([u,v])=>{let e=document.elementFromPoint(u,v);return e?.closest(\'button\')?.getAttribute(\'aria-label\')||e?.id}',[u,v]);(page.touchscreen.tap(u,v) if w==390 else page.mouse.click(u,v))
  try:page.wait_for_function("document.getElementById('atlas').hidden",polling=50,timeout=6000)
  except Exception as exc:raise AssertionError(('map did not close after the one genuine pointer',w,h,k,u,v,got,page.evaluate("window.pEvents.slice(-8)"),page.locator('#atlasTop').inner_text())) from exc
  label=page.locator('#trailStage').inner_text();dist=float(page.locator('#trailBar').input_value());assert re.search(r'\b'+str(k+1)+r'\s+из\s+10\b',label.lower()) and (not rows or dist>rows[-1]['metres']), (k,label,dist,u,v,got)
  rows.append({'stop':k+1,'screenXY':[round(u,2),round(v,2)],'target':got,'metres':dist,'caption':label})
 page.locator('#trailExit').evaluate('(e)=>e.click()')
 if page.locator('#mobileSearch').is_visible():page.locator('#mobileSearch').evaluate('(e)=>e.click()')
 query=page.locator('#query');query.evaluate("e=>{e.focus();e.value='парк янки купалы';e.dispatchEvent(new Event('input',{bubbles:true}))}");assert 'Парк Янки Купалы' in page.locator('#results').inner_text();query.press('Enter');assert page.locator('#name').inner_text()=='Парк Янки Купалы';assert page.evaluate('location.hash')=='#kupala-park'
 result={'profile':[w,h,mode],'buildSHA256':hashlib.sha256(build.read_bytes()).hexdigest(),'stops':rows,'searchSelection':page.locator('#name').inner_text(),'routeAfterSearch':page.evaluate('location.search+location.hash')};(dump/f'map-search-{mode}-{w}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');return result
if __name__=='__main__':
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=sys.argv[1],args=['--no-sandbox','--disable-gpu','--disable-webgl','--disable-dev-shm-usage']);
  for w,h in [(390,844),(1350,875)]:
   c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=w==390);c.route('http**://**/*',lambda r:r.abort());page=c.new_page();page.goto(build.as_uri()+'?walk=kupala-park#kupala-park',wait_until='domcontentloaded');page.locator('#trailPanel').wait_for();print(map_and_find(page,w,h,'fallback'),flush=True);c.close()
  b.close()
