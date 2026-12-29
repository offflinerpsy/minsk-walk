"""Called by the local Chromium test. Distinct entries at the same map coordinate select outward and return legs."""
def verify(page,w,h,mode):
 former=page.locator('#trailBar').input_value()
 rows=[]
 for i in range(6):
  page.locator('#trailMap').evaluate('e=>e.click()'); assert page.locator('#atlas').is_visible()
  p=page.locator('#museumRouteStops summary');p.focus();page.keyboard.press('Enter')
  b=page.locator('#museumRouteStops button').nth(i)
  title=b.inner_text()
  if w==390: b.tap()
  else: b.focus();page.keyboard.press('Enter')
  assert not page.locator('#atlas').is_visible()
  dist=float(page.locator('#trailBar').input_value());assert not rows or dist>rows[-1]['m'],(i,rows[-1],dist)
  rows.append({'label':title,'m':dist})
 page.locator('#trailExit').evaluate('e=>e.click()');search=[]
 for query in ['Государственный литературный музей Янки Купалы','Дзяржаўны літаратурны музей Янкі Купалы']:
  if page.locator('#mobileSearch').is_visible():page.locator('#mobileSearch').evaluate('e=>e.click()')
  g=page.locator('#query');g.evaluate("(e,q)=>{e.focus();e.value=q;e.dispatchEvent(new Event('input',{bubbles:true}))}",query)
  assert 'Литературный музей Янки Купалы' in page.locator('#results').inner_text()
  g.press('Enter');assert page.evaluate('location.hash')=='#kupala-museum'
  search.append(query)
 return {'sixDifferentRouteDistances':rows,'ruBe':search}
