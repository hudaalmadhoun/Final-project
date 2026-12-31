modules["academy-home.js"] = (() => {
const { lessons } = modules["academy-curriculum.js"];



const stageArtwork = {
  idea: 'welcome', audience: 'audience', identity: 'draft', content: 'draft',
  assets: 'draft', campaign: 'flight', simulation: 'flight', measurement: 'audience',
};
const list = document.getElementById('program-stages');
for (const [index, lesson] of lessons.entries()) {
  const card = document.createElement('li');
  card.className = 'program-card';
  const meta = document.createElement('div');
  meta.className = 'program-meta';
  const symbol = document.createElement('span');
  symbol.className = 'program-icon';
  const image = document.createElement('img');
  image.src = new URL(`./assets/marketpilot-mirsal-3d-${stageArtwork[lesson.id]}.webp`, document.baseURI).href;
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  symbol.append(image);
  const order = document.createElement('span');
  order.textContent = 'المرحلة ' + new Intl.NumberFormat('ar', { numberingSystem: 'arab' }).format(index + 1);
  meta.append(symbol, order);
  const title = document.createElement('h3');
  title.textContent = lesson.title;
  const summary = document.createElement('p');
  summary.textContent = lesson.short;
  card.append(meta, title, summary);
  list.append(card);
}

return {  };
})();
