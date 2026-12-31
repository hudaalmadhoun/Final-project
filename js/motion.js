(() => {
  const preferenceKey = 'marketpilot-reduced-motion';
  const root = document.documentElement;
  const systemPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let toggles = [];
  let reducedByChoice = readPreference();

  function readPreference() {
    try {
      return window.localStorage.getItem(preferenceKey) === 'true';
    } catch {
      return false;
    }
  }

  function updateMotion() {
    const reduced = systemPreference.matches || reducedByChoice;
    root.dataset.motion = reduced ? 'reduced' : 'full';
    if (reduced) {
      for (const section of document.querySelectorAll('[data-motion-visible]')) {
        delete section.dataset.motionVisible;
      }
    }
    for (const toggle of toggles) {
      toggle.setAttribute('aria-pressed', String(reduced));
      toggle.disabled = systemPreference.matches;
      toggle.title = systemPreference.matches ? 'يتبع إعداد تقليل الحركة في جهازك' : (toggle.getAttribute('aria-label') ?? '');
    }
  }

  function toggleMotion() {
    if (systemPreference.matches) return;
    reducedByChoice = !reducedByChoice;
    try {
      if (reducedByChoice) window.localStorage.setItem(preferenceKey, 'true');
      else window.localStorage.removeItem(preferenceKey);
    } catch {
      // Keep the selection for this visit when storage is unavailable.
    }
    updateMotion();
  }

  function mount() {
    toggles = Array.from(document.querySelectorAll('[data-motion-toggle]'));
    updateMotion();
    for (const toggle of toggles) {
      toggle.addEventListener('click', toggleMotion);
      toggle.hidden = false;
    }

    if (!('IntersectionObserver' in window)) return;
    const reveals = document.querySelectorAll('[data-motion-reveal], .program-card');
    if (!reveals.length) return;
    document.querySelectorAll('.program-card').forEach((card, index) => {
      card.style.setProperty('--motion-order', index % 4);
    });
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (root.dataset.motion === 'full') entry.target.dataset.motionVisible = '';
        observer.unobserve(entry.target);
      }
    }, { threshold: .1 });
    for (const reveal of reveals) observer.observe(reveal);
  }

  updateMotion();
  if (systemPreference.addEventListener) systemPreference.addEventListener('change', updateMotion);
  else if (systemPreference.addListener) systemPreference.addListener(updateMotion);
  window.addEventListener('storage', event => {
    if (event.key !== preferenceKey && event.key !== null) return;
    reducedByChoice = readPreference();
    updateMotion();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
