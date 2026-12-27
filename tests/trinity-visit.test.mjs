import assert from 'node:assert/strict'
import test from 'node:test'
import { city, houseAt, inside, pass, project, wet } from '../src/geo.js'
import { sample, stops } from '../src/trail.js'
import { visitFor } from '../src/visitData.js'
import { locations, projectSpot, stillLens } from '../src/visitSpots.js'

const v = visitFor('trinity')
test('Троицкое: берег, угол, двор и мост — шесть разных наружных поз на суше', () => {
  assert.equal(v.views.length, 6)
  for (const { pose: [x,z,h], interior } of v.views) {
    assert.ok(pass(x,z) && !wet(x,z), 'камера не должна находиться в реке или внутри дома')
    assert.ok(h >= 1.4 && h <= 2.2, 'вид с уровня глаз')
    assert.ok(!interior)
  }
  const [[westX,westZ],[eastX,eastZ]] = v.views.slice(0,2).map(s=>s.pose)
  const samples = Array.from({ length: 101 }, (_, i) => wet(westX+(eastX-westX)*i/100,westZ+(eastZ-westZ)*i/100))
  assert.ok(samples.filter(Boolean).length > 25, 'между первыми двумя позами должна быть река')
  assert.equal(new Set(v.views.map(x=>x.match)).size, 6)
  assert.equal(v.photos.find(p=>p.photo===v.views[1].match)?.credit, 'Eugene Zelenko')
})
test('Троицкое: дом № 2 распознаётся на двух независимо лицензированных источниках', () => {
  const b = city.buildings.find(b=>b[0] === 25387268)
  assert.match(b[6], / 2$/)
  for (const i of [1,2]) {
    const target = v.views[i].pose.slice(3)
    assert.equal(houseAt(target[0],target[1])?.[0], b[0])
    assert.ok(inside(target[0],target[1],b[1][0]))
  }
  const matched = [0,2].map(i=>v.photos.find(p=>p.photo===v.views[i].match))
  assert.deepEqual(matched.map(p=>p.credit),['This is Andy','Ludvig14'])
  assert.deepEqual(matched.map(p=>p.taken.slice(0,10)),['2019-10-27','2018-08-06'])
  assert.notEqual(matched[0].source, matched[1].source)
  assert.ok(matched.every(p=>p.source.startsWith('https://commons.wikimedia.org/wiki/File:') && p.changes && p.licenseUrl.includes('/by-sa/4.0/')))
  const street = project(53.908020,27.554992), yard = project(53.908721,27.556908)
  for (const [j,p] of [[2,street],[3,yard]]) {
    assert.ok(Math.hypot(p[0]-v.views[j].pose[0],p[1]-v.views[j].pose[1])<3,
      'модели разрешено небольшое смещение от привязки фотографа')
  }
})
test('Прогулка к мосту остаётся вдоль набережной в обе стороны и не проходит через двор', () => {
  const a=stops.find(s=>s.id==='trinity'), b=stops.find(s=>s.id==='bridge')
  const [yardX,yardZ]=v.views[3].pose
  assert.ok(Math.abs(b.at-a.at-263)<1)
  let count=0
  for(const [from,to] of [[a,b],[b,a]]) {
    const n=Math.ceil(Math.abs(to.at-from.at)/0.2)
    for(let i=0;i<=n;i++) {
      const [x,z]=sample(from.at+(to.at-from.at)*i/n)
      assert.ok(pass(x,z), 'препятствие в статическом контуре')
      assert.ok(Math.hypot(x-yardX,z-yardZ)>35,'двор не часть сквозного маршрута')
      count++
    }
  }
  assert.ok(count>2600)
})
test('У дома №2 метка в первом кадре привязана именно к его фасаду', () => {
  const spot=locations.trinity[1].find(s=>s.to===3)
  assert.ok(spot)
  const p=projectSpot(v,spot,stillLens(v.views[0].pose, v.views[0].lens))
  assert.ok(Math.abs(p.x)<0.92 && Math.abs(p.y)<0.9 && p.z>0 && p.z<1)
  assert.ok(Math.hypot(spot.at[0]+125,spot.at[1]+93)<8)
})

test('Двор не выдан за фотографическое совпадение; точный день и глава видео отделены от модели', () => {
  assert.ok(v.views.every(view => !view.documentary))
  assert.equal(v.views[3].match,'gallery/trinity-yard-p28.jpg')
  assert.equal(v.views[5].match,'gallery/trinity-bank-low.jpg')
  assert.ok(v.photos.some(p=>p.photo==='gallery/trinity-yard.jpg'))
  const [x,z,,tx,tz]=v.views[5].pose
  const crossing=Array.from({length:100},(_,i)=>wet(x+(tx-x)*i/99,z+(tz-z)*i/99))
  assert.ok(crossing.filter(Boolean).length>50,'панорама смотрит поперёк реки, а не с того же берега')
  assert.ok(!pass(4,-191),'наружный фасад не меняет проход сквозь здание')
  assert.match(v.chapters[0].text, /лужами/)
  assert.match(v.chapters[3].text, /3 октября 2010/)
  assert.equal(new URL(v.videos[0].url).searchParams.get('t'), '646')
  assert.ok(v.views[0].lens >= 3)
  assert.ok(v.views[5].lens < v.views[0].lens)
})
