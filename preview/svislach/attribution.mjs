import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const root=resolve(process.argv[2])
const {visits}=await import(pathToFileURL(resolve(root,'src/visitData.js')))
const esc=s=>String(s??'').replace(/\|/g,'\\|').replace(/\n/g,' ')
const href=(label,url)=>url&&/^https?:\/\//.test(url)?'['+esc(label)+']('+url.replace(/\)/g,'%29')+')':esc(label)
console.log('# №84 · Фотографии и первоисточники шести исходных визитов\n\nСведения прочитаны из закреплённых карточек и исходных материалов. Пустое поле означает «не указано в карточке», а не отсутствие авторства. Фото не перекодировались; кадрирование сравнения (если указано в карточке) не заменяет оригинал.\n')
for(const v of visits.slice(5)){
 console.log('## '+v.title+'\n\nПрямой локальный вход '+v.id+'; '+v.views.length+' ракурсов. '+v.intro+'\n')
 for(const c of v.chapters){const src=v.sources[c.source]; console.log('- '+esc(c.title)+': '+href(src.title,src.url))}
 console.log('\n| Фото | Автор | Дата или год | Лицензия | Оригинал | Обработка |\n|---|---|---|---|---|---|')
 for(const p of v.photos)console.log('| '+[href(p.title,p.source),esc(p.credit),esc(p.date??p.taken??p.year??'не указано'),href(p.license,p.licenseUrl),p.original?href('Файл',p.original):'Через страницу источника',esc(p.processing??p.changes??'без дополнительной обработки при совмещении')].join(' | ')+' |')
 console.log('\nВидео издателей (внешние, не входят в пакет):')
 for(const p of v.videos){
  const u=new URL(p.url),t=u.searchParams.get('t')??u.searchParams.get('start')??(u.hash.startsWith('#t=')?u.hash.slice(3):'')
  console.log('- '+href(p.title,p.url)+' · '+esc(p.publisher)+' · '+(t?'таймкод в ссылке: '+t:(/\d{1,2}:\d{2}/.test(p.title)?'позиции указаны в подписи; ссылка открывает ролик с начала':'отдельный таймкод не указан в исходной карточке')))
 }
 console.log()
}
