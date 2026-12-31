modules["mascot.js"] = (() => {
const { lessons } = modules["academy-curriculum.js"];

const ACADEMY_STORAGE_KEY = 'marketpilot-academy-v1';

const completeRoute = 'portfolio';
const countFormat = new Intl.NumberFormat('ar', { numberingSystem: 'arab' });
const poses = {
  welcome: 'welcome',
  curious: 'audience',
  builder: 'draft',
  celebrate: 'flight',
};
const guideName = 'مِرسال';
const tips = {
  idea: ['ابدأ من شيء يهمّك', 'اختر فكرة تقدر تحكي عنها في جملة. جرّب أن تبدأ بـ «أريد أن أساعد…».'],
  audience: ['تخيّل شخصًا سيقرأ منشورك', 'فكّر في اهتمامه وما الذي يمنعه من المشاركة. من هنا ستجد رسالتك.'],
  identity: ['جرّب صوتًا يشبه مشروعك', 'اكتب الجملة نفسها بنبرتين مختلفتين، ثم اختر النبرة التي تلائم جمهورك.'],
  content: ['أعطِ جمهورك خطوة واحدة', 'اقرأ نصّك بصوت مسموع. هل يتّضح ما الذي تطلب من جمهورك فعله؟'],
  assets: ['خلّ الملف يخدم الفكرة', 'عاين ملفّك مع وصف واضح قبل اختياره للحملة. انتبه للوجوه والبيانات الخاصة واذكر المصدر.'],
  campaign: ['ضع موعدًا للمتابعة أيضًا', 'اختر وقت عرض المنشور وحدّد بعده موعدًا لمراجعة الاستجابة.'],
  simulation: ['ألقِ نظرة أخيرة على المنشور', 'راجع العنوان والنص والملف معًا، ثم جرّب النشر في المحاكاة.'],
  measurement: ['جرّب تحسينًا واحدًا', 'اختر رقمًا له صلة بهدفك. حدّد تغييرًا واحدًا يحتمل أن يحسّن النتيجة في المحاولة التالية.'],
  portfolio: ['حملتك جاهزة للعرض', 'راجع اختياراتك من الفكرة إلى النتيجة واطبع ملف الحملة حين تكون جاهزًا.'],
};

function mascotPose(completed) {
  if (completed >= lessons.length) return 'celebrate';
  if (completed >= 4) return 'builder';
  if (completed >= 2) return 'curious';
  return 'welcome';
}

function textElement(tag, className, content) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function renderMascot(host, { completed, lessonId, location, milestone, animate = true, pose = mascotPose(completed), launch = false }) {
  if (!host) return;
  const [title, text] = tips[lessonId] ?? tips.idea;
  const figure = document.createElement('div');
  figure.className = animate ? 'mascot-figure motion-mascot' : 'mascot-figure';
  const image = document.createElement('img');
  image.className = 'mascot-image';
  const format = location === 'home' ? '3d-' : '';
  image.src = new URL(`./assets/marketpilot-mirsal-${format}${poses[pose]}.webp`, document.baseURI).href;
  image.alt = '';
  image.decoding = 'async';
  if (location === 'home') image.fetchPriority = 'high';
  figure.append(image);
  if (launch) {
    const card = image.cloneNode();
    card.src = new URL('./assets/marketpilot-mirsal-welcome.webp', document.baseURI).href;
    card.classList.add('mascot-fold-image');
    figure.classList.add('is-launching');
    figure.append(card);
  }

  const bubble = document.createElement('div');
  bubble.className = 'mascot-bubble';
  bubble.append(
    textElement('p', 'mascot-guide-label', location === 'home' ? `${guideName} · مرشد الرحلة` : guideName),
    textElement(location === 'academy' && lessonId !== completeRoute ? 'h3' : 'h2', 'mascot-guide-title', title),
    textElement('p', 'mascot-guide-text', text),
  );
  if (location === 'home' && completed > 0) {
    const count = `${countFormat.format(completed)} من ${countFormat.format(lessons.length)}`;
    bubble.append(textElement('p', 'mascot-guide-progress', `المراحل المكتملة · ${count}`));
  }
  if (milestone) bubble.append(textElement('p', 'mascot-milestone', `أكملت مرحلة «${milestone}».`));

  host.setAttribute('role', 'region');
  host.setAttribute('aria-label', `${guideName}، مرشد الرحلة`);
  host.dataset.mascotPose = pose;
  host.dataset.mascotLocation = location;
  host.replaceChildren(figure, bubble);
}

function readHomeProgress() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ACADEMY_STORAGE_KEY));
    const completedIds = new Set(Array.isArray(saved?.completed) ? saved.completed : []);
    const firstIncomplete = lessons.findIndex(lesson => !completedIds.has(lesson.id));
    const completed = firstIncomplete < 0 ? lessons.length : firstIncomplete;
    const hasDraft = Object.values(saved?.exercises ?? {}).some(draft =>
      draft && typeof draft === 'object' && Object.values(draft).some(value => String(value ?? '').trim()));
    return { completed, started: completed > 0 || hasDraft };
  } catch {
    return { completed: 0, started: false };
  }
}

function setupHomeGuide() {
  const host = document.querySelector('[data-mascot-home]');
  if (!host) return;
  const startLinks = document.querySelectorAll('[data-start]');
  let previousCount = -1;

  function syncGuide() {
    const { completed, started } = readHomeProgress();
    const finished = completed === lessons.length;
    const lessonId = lessons[completed]?.id ?? completeRoute;
    if (completed !== previousCount) {
      renderMascot(host, {
        completed,
        lessonId,
        location: 'home',
        animate: previousCount < 0 || mascotPose(previousCount) !== mascotPose(completed),
      });
      previousCount = completed;
    }

    for (const link of startLinks) {
      const destination = new URL('academy.html', document.baseURI);
      if (started) destination.hash = lessonId;
      link.href = destination.href;
      link.textContent = finished ? 'افتح ملف حملتك' : started ? 'واصل رحلتك' : 'ابدأ الرحلة';
    }
  }

  syncGuide();
  window.addEventListener('pageshow', syncGuide);
  window.addEventListener('storage', event => {
    if (event.key === ACADEMY_STORAGE_KEY || event.key === null) syncGuide();
  });
}

if (typeof document !== 'undefined') setupHomeGuide();

return { ACADEMY_STORAGE_KEY, mascotPose, renderMascot };
})();
