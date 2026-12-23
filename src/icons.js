const icons = {
  dew: '<path d="M12 2C9 7 4 12 4 15a8 8 0 0 0 16 0c0-3-5-8-8-13z" fill="#61edff" stroke="#c1fffa"/><path d="M8 15q0 3 3 3" stroke="#1672a7"/>',
  wings: '<path d="M12 12C9 6 6 5 1 4q3 3 2 7 4 0 4 5 4-1 5 4 1-5 5-4 0-5 4-5-1-4 2-7-5 1-11 8zm0 0v8m-9-9 9 4 9-4" stroke-width="1.6"/>',
  tide: '<path d="M2 8q2.5 2.5 5 0t5 0 5 0 5 0M2 13q2.5 2.5 5 0t5 0 5 0 5 0M2 18q2.5 2.5 5 0t5 0 5 0 5 0"/>',
  day: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v5m8-5v5M3 10h18m-13 5 3 3 5-5"/>',
  silk: '<ellipse cx="12" cy="14" rx="4" ry="5"/><circle cx="12" cy="7" r="2.5"/><path d="M9 10 6 6V2m9 8 3-4V2M8 12 4 10 2 6m14 6 4-2 2-4M8 14l-4 1-2 4m14-5 4 1 2 4M9 17l-3 2v3m9-5 3 2v3"/>',
  share: '<path d="M8 8H5v13h14V8h-3M12 15V2m-4 4 4-4 4 4"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M3 12h18"/>',
  cup: '<path d="M6 3h12v5c0 5-3 8-6 8s-6-3-6-8zM6 5H2c0 4 1 7 5 7m11-7h4c0 4-1 7-5 7m-5 4v5m-5 0h10"/>',
  audio: '<path d="M3 9h4l5-5v16l-5-5H3zm13-.8q3 3.8 0 7.6M19 5q6 7 0 14"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m0-6-6 6"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  exit: '<path d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/>',
  arrow: '<path stroke-width="3" d="m9 6 6 6-6 6"/>',
  back: '<path d="m10 5-7 7 7 7M4 12h17"/>',
  reset: '<path d="M4 4v6h6m-6 0a8.5 8.5 0 1 1 .5 6"/>',
  play: '<path d="M6 4 20 12 6 20Z"/>',
  flag: '<path d="M4 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0"/>',
  home: '<path d="m2 11 10-9 10 9m-2-1v11h-6v-7h-4v7H4V10"/>',
  keyboard:
    '<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15.5h8"/>',
  gear: '<circle cx="12" cy="12" r="3.4"/><path d="m10 2-.8 2.6-2 .9-2.6-.9-2 3.6L4.5 10v4l-1.9 1.8 2 3.6 2.6-.9 2 .9L10 22h4l.8-2.6 2-.9 2.6.9 2-3.6-1.9-1.8v-4l1.9-1.8-2-3.6-2.6.9-2-.9L14 2Z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  timer: '<path d="M9 2h6m-3 0v3m6 2 2-2m-8 8 4-4"/><circle cx="12" cy="13.5" r="8.4"/>',
}
export const icon = (key) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`
