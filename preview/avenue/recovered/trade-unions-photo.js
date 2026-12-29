// #86 composes accepted visits. Keep the on-device reference and the field source distinct.
function tradeUnionsPhoto(view, visitId, current, credit) {
  if (visitId !== 'trade-unions' || view.match !== current.photo) return
  const field = document.createElement('div')
  field.className = 'vFieldComparison'
  if (view.offlineNote) {
    const note = document.createElement('p')
    note.textContent = view.offlineNote
    field.append(note)
  }
  const refs = document.createElement('p')
  for (const [label, url] of [
    ['Натурный снимок (онлайн)', view.fieldSource],
    ['Оригинал натурного снимка (онлайн)', view.fieldOriginal],
  ]) {
    if (!url) continue
    if (refs.childElementCount) refs.append(' · ')
    const a = document.createElement('a')
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = label
    refs.append(a)
  }
  if (refs.childElementCount) field.append(refs)
  if (field.childElementCount) credit.append(field)
}
function tradeUnionsCropAlt(visitId, view, photo) {
  if (visitId !== 'trade-unions' || !view.compareCrop || view.match !== photo.photo)
    return view.compareAlt
  // Describe the bundled derivative, not the photograph behind the external link.
  const crops = {
    'gallery/trade-unions-guide-2.jpg': 'На панораме площади отмечен весь передний ряд колонн дворца.',
    'gallery/trade-unions-guide-3.jpg': 'Крупный фрагмент снимка: круглые базы колонн стоят на квадратных постаментах.',
    'gallery/trade-unions-guide-5.jpg': 'На фрагменте косого снимка видна пристенная капитель; это не свободно стоящая колонна.',
    'gallery/trade-unions-guide-6.jpg': 'Центральная группа скульптур фронтона отмечена на рисунке банкноты, не на фотографии.',
    'gallery/trade-unions-guide-7.jpg': 'Косой фрагмент снимка вдоль портика: ряд дверей за колоннами.',
    'gallery/trade-unions-guide-8.jpg': 'На обзорном изображении стрелка указывает на первый малый фронтон со стороны проспекта.',
  }
  return view.compareAlt || crops[view.compareCrop] || photo.alt || view.title
}
