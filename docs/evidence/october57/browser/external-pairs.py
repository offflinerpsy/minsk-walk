import sys,json,os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]);doc=(r/'dist/index.html').as_uri()
c=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-webgl','--disable-dev-shm-usage'])
 for w,h in [(390,844),(1350,875)]:
  p=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
  for i,f in [(3,100),(4,99)]:
   url='https://commons.wikimedia.org/wiki/File:20260915_Minsk_'+str(f)+'.jpg'
   p.goto(doc+'?visit=october&angle='+str(i)+'#october',wait_until='domcontentloaded');p.locator('#vTitle').wait_for()
   for st,sel,caption in [('render','#vExternalPair','Встроенное фото показывает окружение'),('photo','#vCredit','Здесь показано окружение')]:
    if st=='photo':p.locator('#vPair').evaluate('e=>e.click()')
    panel=p.locator(sel);assert panel.is_visible()
    a=panel.locator('a[href="'+url+'"]');assert a.count()==1 and a.is_visible()
    assert caption in panel.inner_text();assert 'Sergey A.' in a.inner_text() and '15.09.2026' in a.inner_text()
    c.append({'view':i,'viewport':[w,h],'state':st,'link':a.get_attribute('href'),'attribution':a.inner_text(),'context':caption,'visible':True,'externalOnly':a.get_attribute('target')=='_blank','zeroOriginalInSrc':p.evaluate("document.querySelector('#vImage').src.includes('20260915_Minsk_99') || document.querySelector('#vImage').src.includes('20260915_Minsk_100')")})
   p.locator('#vReturn').evaluate('e=>e.click()');assert p.evaluate("Number(document.querySelector('[data-camera][aria-pressed=true]').dataset.camera)+1")==i
  p.close()
 b.close()
(out/'external-photo-pairs.json').write_text(json.dumps(c,ensure_ascii=False,indent=2)+'\n'); print('context caption, exact external link and author confirmed',len(c))
