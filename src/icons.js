const icons = {
  museum: 'M2 8l10-5 10 5H2ZM4 18h16M2 21h20M5 11v4m5-4v4m4-4v4m5-4v4',
  external: 'M10 5H4v15h15v-6M14 4h6v6M20 4 9 15',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  collapse: 'M3 9h6V3M21 15h-6v6M3 15h6v6M21 9h-6V3',
  camera: 'M21 19H3V7h4l2-3h6l2 3h4zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z',
  share: 'M9 15l6-6M8 10l-3 3a4 4 0 0 0 6 6l3-3m-4-8 3-3a4 4 0 0 1 6 6l-3 3',
  reverse: 'M4 8h16l-4-4M20 16H4l4 4',
  play: 'M7 4v16l13-8z',
  pause: 'M8 4v16M16 4v16',
  photo: 'M3 5h18v14H3zM3 16l6-6 6 6 3-3 3 3M16 9h.2',
  search: 'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  dusk: 'M2 17h20M6 21h12M7 14a5 5 0 1 1 10 0M12 3v3M4 6l2 2m14-2-2 2M2 13h2m16 0h2',
  night: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11M17 3v6m-3-3h6',
  help: 'M5 5L19 19M5 19L19 5',
  x: 'M5 5L19 19M5 19L19 5',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 16v-5m0-3v-.5',
  full: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  expand: 'M5 8V4h4m6 16h4v-4M5 4l5 5m4 6 5 5',
  fly: 'M3 10l18-7-7 18-3-8-8-3Zm8 3L21 3',
  walk: 'M15 4a1.8 1.8 0 1 1-3.6 0A1.8 1.8 0 0 1 15 4M6 13l1-4 5-2 3 4 4 1M12 7l-2 7 5 3 1 5M10 14l-2 5-4 3',
  map: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2V5Zm6-2v15m6-12v15',
  route:
    'M6 18h11a3 3 0 1 0 0-6H7a3 3 0 1 1 0-6h10M8 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M21 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
  left: 'M14.5 6l-6 6 6 6',
  right: 'M9.5 6l6 6-6 6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  book: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  locate: 'M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0M12 2v5m0 10v5M2 12h5m10 0h5',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
}
export const icon = (id) =>
  '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  icons[id] +
  '"/></svg>'
for (let e of document.querySelectorAll('[data-icon]')) e.innerHTML = icon(e.dataset.icon)
