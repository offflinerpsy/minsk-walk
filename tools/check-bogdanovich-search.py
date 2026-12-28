"""Check search, map selection, street and aerial cards in the local build.
Set CHROME to a Chrome executable. Requires the optional Python Playwright package."""
import os,json,pathlib,hashlib,base64,re
from playwright.sync_api import sync_playwright,expect
base=pathlib.Path(__file__).resolve().parents[1]; html=base/'dist/index.html'; out=base/'docs/qa-43/map-search.json'
sha=lambda s:hashlib.sha256(s).hexdigest(); data={'build':sha(html.read_bytes()),'cases':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--disable-webgl','--disable-3d-apis','--disable-dev-shm-usage','--disable-background-networking'])
 for width,height in [(390,844),(1350,875)]:
  page=b.new_page(viewport={'width':width,'height':height},reduced_motion='reduce'); page.goto(html.as_uri()+'#gates',wait_until='domcontentloaded')
  page.locator('#loading').wait_for(state='hidden'); q=page.locator
  if q('#mobileSearch').is_visible():q('#mobileSearch').click()
  q('#query').fill('Музей Максима');result=q('#results button').first; expect(result).to_contain_text('Музей Максима Богдановича'); txt=result.inner_text(); q('#query').press('Enter')
  expect(q('#name')).to_have_text('Музей Максима Богдановича'); expect(page).to_have_url(re.compile(r'#bogdanovich$'))
  q('#map').click();pin=q('#labels button[aria-label="Музей Максима Богдановича"]'); expect(pin).to_be_visible();pin.click(); expect(q('#atlas')).to_be_hidden()
  pics={}
  for mode in ['fly','walk']:
   q('#'+mode).click(); expect(q('#'+mode)).to_have_class(re.compile(r'\bon\b'));page.wait_for_function('document.querySelector("#still").complete && document.querySelector("#still").naturalWidth>0')
   s=q('#still').get_attribute('src');pics[mode]=sha(base64.b64decode(s.split(',')[1]))
  assert pics['fly']!=pics['walk']; q('#read').click(); expect(q('#vCounter')).to_have_text(re.compile('01 / 07'))
  data['cases'].append({'viewport':[width,height],'mode':'no WebGL','query':'Музей Максима','keyboardResult':txt,'hash':'#bogdanovich','clickedMapMarker':pin.get_attribute('aria-label'),'streetAndAirImageSHA256':pics,'virtualVisitCounter':q('#vCounter').inner_text()});page.close()
 b.close()
out.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');print(data)
