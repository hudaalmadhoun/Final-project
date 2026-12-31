(() => {
  const preferenceKey = 'marketpilot-theme';
  const root = document.documentElement;
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const lightColor = themeColor?.content;
  let savedTheme = readTheme();
  let toggle;

  function readTheme() {
    try {
      const value = window.localStorage.getItem(preferenceKey);
      return value === 'dark' || value === 'light' ? value : null;
    } catch {
      return null;
    }
  }

  function applyTheme() {
    const theme = savedTheme ?? (systemTheme.matches ? 'dark' : 'light');
    const dark = theme === 'dark';
    root.dataset.theme = theme;
    if (themeColor) themeColor.content = dark ? '#160f23' : lightColor;
    if (toggle) {
      const label = dark ? 'التبديل إلى النمط النهاري' : 'التبديل إلى النمط الليلي';
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
    }
  }

  function switchTheme() {
    savedTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(preferenceKey, savedTheme);
    } catch {
      // The preference still applies to the current page.
    }
    applyTheme();
  }

  function mount() {
    toggle = document.querySelector('[data-theme-toggle]');
    if (!toggle) return;
    applyTheme();
    toggle.addEventListener('click', switchTheme);
    toggle.hidden = false;
  }

  function syncTheme() {
    savedTheme = readTheme();
    applyTheme();
  }

  applyTheme();
  if (systemTheme.addEventListener) systemTheme.addEventListener('change', applyTheme);
  else systemTheme.addListener(applyTheme);
  window.addEventListener('storage', event => {
    if (event.key === preferenceKey || event.key === null) syncTheme();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) syncTheme();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
