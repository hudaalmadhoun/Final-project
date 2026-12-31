modules["icons.js"] = (() => {

const paths = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.2"/>',
  calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M8 3.5v4m8-4v4m-12 3h16m-13 4h2m3 0h2m3 0h1"/>',
  megaphone: '<path d="M4 10h4l10-4v12l-10-4H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Zm3 4 2 5h3l-2-4M21 10v4"/>',
  chart: '<path d="M4 4v15h16M8 15v-4m5 4V7m5 8V5"/>',
  sparkles: '<path d="M11 3l2.4 6.6L20 12l-6.6 2.4L11 21l-2.4-6.6L2 12l6.6-2.4L11 3Zm8 1v5m-2.5-2.5h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/>',
  edit: '<path d="M13 6 5 14l-1 5 5-1 8-8m-4-4 2-2a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3l-3 3m-4-6 4 4"/>',
  trash: '<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14m-8 4v6m4-6v6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  'chevron-left': '<path d="m14 6-6 6 6 6"/>',
  'chevron-right': '<path d="m10 6 6 6-6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  file: '<path d="M6 3.5h7l5 5v12H6zm7 0v5h5M9 12h6m-6 4h6"/>',
  play: '<circle cx="12" cy="12" r="8.5"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  'arrow-left': '<path d="M19 12H5m6-6-6 6 6 6"/>',
  'external-link': '<path d="M13 5h6v6m0-6-8 8m-1-7H5v13h13v-5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 4-1 2-2.2 1-2-.3-1 2 1.3 1.8v2.8L4 15l1 2 2.4-.3 1.6 1 1 2.3h3l1-2.3 2-1 2.2.3 1-2-1.2-1.8v-2.7L19.3 9l-1-2-2.4.2-2-1.2L13 4z"/>',
  sliders: '<path d="M5 4v6m0 4v6m7-16v10m0 4v2m7-16v2m0 4v10M3 10h4m3 8h4m3-12h4"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2"/>',
  inbox: '<path d="m3 13 3-8h12l3 8v6H3zm0 0h5l2 3h4l2-3h5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5m0-8v.1"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1"/>',
  home: '<path d="m3 11 9-7 9 7v9h-6v-6H9v6H3z"/>',
  moon: '<path d="M20.6 14.2A8.7 8.7 0 0 1 9.8 3.4a8.8 8.8 0 1 0 10.8 10.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4m0-13.4-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
  motion: '<path d="M4 8h6M2 12h8m-6 4h6m4-9 7 5-7 5z"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="3.5"/><path d="M17 7h.1"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
};

function icon(name, size = 20) {
  const path = paths[name];
  if (!path) return '';
  return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

if (typeof document !== "undefined") document.querySelectorAll('[data-icon]').forEach(node => {
  node.innerHTML = icon(node.dataset.icon, Number(node.dataset.size || 20));
});

return { icon };
})();
