modules["academy.js"] = (() => {
const { lessons, profitFields } = modules["academy-curriculum.js"];
const { lectures } = modules["academy-lectures.js"];
const { lectureSeconds } = modules["academy-video-durations.js"];
const { createAssetPreview, getAsset, getSelectedAsset, mountFileLab } = modules["academy-files.js"];
const { icon } = modules["icons.js"];
const { ACADEMY_STORAGE_KEY, mascotPose, renderMascot } = modules["mascot.js"];






const PORTFOLIO = 'portfolio';
const PROGRESS_VERSION = 2;
const SIMULATION_METRICS = { impressions: 120, interactions: 24, clicks: 8 };
const lessonsById = new Map(lessons.map(lesson => [lesson.id, lesson]));
const toolsBeforePractice = new Set(['assets', 'simulation', 'measurement']);
const exerciseTitles = {
  projectName: 'سمِّ مشروعك',
  problem: 'حدّد الحاجة والهدف',
  audience: 'اختر جمهورك',
  message: 'اكتب رسالتك',
  tone: 'حدّد نبرة المشروع وألوانه',
  visual: 'تصوّر شكل هويتك',
  platform: 'اختر القناة والشكل',
  headline: 'اكتب نص المنشور',
  assetUse: 'قرّر كيف تستخدم الملف',
  campaignName: 'حدّد حملتك',
  publishDate: 'اضبط موعد النشر',
  followUpDate: 'حدّد موعد المراجعة',
  review: 'راجع منشورك',
  checklist: 'أكمل المراجعة',
  result: 'فسّر الأرقام',
  nextMetric: 'اختر ما ستقيسه',
};
const exerciseNotes = {
  projectName: 'اختَر اسمًا تستطيع شرح فكرته بجملة واحدة.',
  problem: 'تخيّل اليوم الذي ستراجع فيه النتيجة. ما الشيء الذي ستعدّه؟',
  audience: 'ابدأ بمن تستطيع الوصول إليه فعلًا، مثل طلاب صفك أو أعضاء نادٍ.',
  message: 'اقرأ دعوتك بصوت مسموع. هل يفهم القارئ كيف يشارك؟',
  tone: 'اختَر نبرة تبدو طبيعية عندما تخاطب جمهورك.',
  visual: 'جرّب تخيّل الرمز بحجم أيقونة صغيرة على الهاتف.',
  platform: 'اختر مكانًا يلتقي فيه جمهورك، ثم اختر شكلًا يناسب الرسالة.',
  headline: 'جرّب أن تجعل السطر الأول مفهومًا لشخص يسمع بالفكرة للمرة الأولى.',
  assetUse: 'صِف تعديلًا واحدًا تستطيع رؤيته عندما تفتح المعاينة مرة أخرى.',
  campaignName: 'اربط هدف الحملة بنتيجة واحدة تستطيع متابعتها.',
  publishDate: 'اترك لنفسك وقتًا لمراجعة النص والملف قبل موعد العرض.',
  followUpDate: 'تخيّل كم يحتاج الجمهور من الوقت لينفّذ خطوة المشاركة.',
  review: 'ارجع إلى المعاينة للتأكد من أن آخر تعديل ظهر فيها.',
  checklist: 'راجع التفاصيل بالترتيب قبل الضغط على زر المحاكاة.',
  result: 'ابدأ من الرقم الأقرب إلى هدف الحملة.',
  nextMetric: 'استخدم المقياس نفسه قبل التغيير وبعده كي تتمكّن من المقارنة.',
};
const slidesByLesson = new Map(lessons.map(lesson => [lesson.id, createSlides(lesson)]));
const numerals = new Intl.NumberFormat('ar-PS');
const percentages = new Intl.NumberFormat('ar-PS', { style: 'percent', maximumFractionDigits: 1 });
const dateFormatter = new Intl.DateTimeFormat('ar-PS', {
  calendar: 'gregory', dateStyle: 'long', timeZone: 'UTC',
});

const main = document.getElementById('academy-main');
const navigation = document.getElementById('academy-navigation');
const progress = document.getElementById('academy-progress');
const journeyMap = document.getElementById('academy-map');
const storageNote = document.getElementById('academy-storage');
const toast = document.getElementById('academy-toast');

let storage;
let storageBlocked = false;
try {
  storage = window.localStorage;
} catch {
  storageBlocked = true;
}

let state = readState();
let active = resolveRoute(location.hash.slice(1) || state.current);
let activeSlide = 'learn';
let disposeActiveFile = () => {};
let toastTimer;
let previousMascotPose;
let pendingMilestone = '';

function emptyState() {
  return {
    version: PROGRESS_VERSION, current: lessons[0].id, completed: [], slides: {},
    exercises: {}, submitted: {}, quizzes: {}, publication: null,
  };
}

function createSlides(lesson) {
  const practice = [];
  for (let index = 0; index < lesson.fields.length;) {
    const first = lesson.fields[index];
    const second = lesson.fields[index + 1];
    const fields = second && first.type !== 'checklist' && second.type !== 'checklist' ? [first, second] : [first];
    practice.push({ key: first.id, kind: 'practice', fields });
    index += fields.length;
  }
  const tools = { key: 'tools', kind: 'tools' };
  const lectureOrder = lesson.id === 'measurement' ? ['measurement', 'profit'] : [lesson.id];
  const questions = lesson.quizzes.map((quiz, index) => ({
    key: quiz.key, kind: 'quiz', quiz, questionNumber: index + 1,
  }));
  return [
    ...lectureOrder.flatMap((lecture, index) => [
      { key: index === 0 ? 'learn' : 'watch-profit', kind: 'learn', lecture },
      ...questions.filter(({ quiz }) => (quiz.lecture ?? lesson.id) === lecture),
    ]),
    ...(toolsBeforePractice.has(lesson.id) ? [tools] : []),
    ...practice,
    ...(lesson.id === 'campaign' ? [tools] : []),
    ...(lesson.id === 'measurement' ? [{ key: 'profit-practice', kind: 'practice', fields: profitFields }] : []),
  ];
}

function readState() {
  try {
    const raw = storage?.getItem(ACADEMY_STORAGE_KEY);
    if (!raw) return emptyState();
    const saved = JSON.parse(raw);
    const base = emptyState();
    if (!saved || typeof saved !== 'object') return base;

    const completed = Array.isArray(saved.completed) ? new Set(saved.completed) : new Set();
    for (const lesson of lessons) {
      if (!completed.has(lesson.id)) break;
      base.completed.push(lesson.id);
    }
    for (const lesson of lessons) {
      const values = saved.exercises?.[lesson.id];
      if (values && typeof values === 'object') base.exercises[lesson.id] = values;
      const submitted = saved.submitted?.[lesson.id] ?? (completed.has(lesson.id) ? values : null);
      if (submitted && typeof submitted === 'object') base.submitted[lesson.id] = submitted;
      const attempts = saved.quizzes?.[lesson.id];
      const answers = {};
      for (const quiz of lesson.quizzes) {
        const answer = attempts?.[quiz.key] ?? (quiz.key === 'quiz' ? attempts : null);
        if (Number.isInteger(answer?.choice) && answer.choice >= 0 && answer.choice < quiz.options.length) {
          answers[quiz.key] = { choice: answer.choice, verified: answer.verified === true };
        }
      }
      if (Object.keys(answers).length) base.quizzes[lesson.id] = answers;
      const slide = saved.slides?.[lesson.id];
      if (saved.version === PROGRESS_VERSION && slidesByLesson.get(lesson.id).some(entry => entry.key === slide)) {
        base.slides[lesson.id] = slide;
      }
    }
    if (saved.publication && typeof saved.publication === 'object' && saved.publication.headline) {
      base.publication = saved.publication;
    }
    if (lessonsById.has(saved.current) || saved.current === PORTFOLIO) base.current = saved.current;
    return base;
  } catch {
    return emptyState();
  }
}

function updateState(apply) {
  const latest = storage && !storageBlocked ? readState() : state;
  state = latest;
  apply(state);
  if (!storage || storageBlocked) return;
  try {
    storage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    storageBlocked = true;
    storageNote.hidden = true;
    announce('تعذّر الحفظ على هذا المتصفح. سيبقى عملك في الصفحة ما دامت مفتوحة.');
  }
}

function escape(value) {
  const chars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => chars[character]);
}

function number(value) {
  return numerals.format(value);
}

function formatDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return 'لم تحدد بعد';
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? 'لم تحدد بعد' : dateFormatter.format(date);
}

function announce(message) {
  if (!toast) return;
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
    toast.textContent = '';
  }, 4500);
}

function nextIncomplete() {
  return lessons.find(lesson => !state.completed.includes(lesson.id))?.id || PORTFOLIO;
}

function canOpen(id) {
  if (id === PORTFOLIO) return state.completed.length === lessons.length;
  const index = lessons.findIndex(lesson => lesson.id === id);
  return index >= 0 && index <= state.completed.length;
}

function resolveRoute(requested) {
  return canOpen(requested) ? requested : nextIncomplete();
}

function move(id) {
  if (!canOpen(id)) return;
  if (location.hash.slice(1) === id) return;
  location.hash = id;
}

function activateRoute(focus = false) {
  const previous = active;
  active = resolveRoute(location.hash.slice(1) || state.current);
  if (location.hash !== `#${active}`) history.replaceState(null, '', `#${active}`);
  updateState(saved => { saved.current = active; });
  const savedSlide = state.slides[active] || 'learn';
  const lesson = lessonsById.get(active);
  const question = lesson && unansweredBeforeApplication(lesson, savedSlide, state);
  activeSlide = question?.key ?? savedSlide;
  render(focus, previous === active ? undefined : previous);
}

function renderNavigation({ entering = false, earnedStage } = {}) {
  if (!navigation) return;
  const entries = lessons.map((lesson, index) => {
    const done = state.completed.includes(lesson.id);
    const enabled = canOpen(lesson.id);
    const selected = active === lesson.id;
    const common = `class="lesson-nav-item nav-link${done ? ' is-done' : ''}${enabled ? '' : ' is-locked'}"`;
    const motion = `${selected && entering ? ' data-stage-enter' : ''}${done && earnedStage === lesson.id ? ' data-stage-earned' : ''}`;
    const label = `<span class="lesson-nav-index">${done ? icon('check', 17) : enabled ? number(index + 1) : icon('lock', 17)}</span>
      <span class="lesson-nav-text">${escape(lesson.short || lesson.title)}</span>
      <span class="lesson-nav-status">${done ? 'مكتملة' : selected ? 'الحالية' : enabled ? 'متاحة' : 'لاحقًا'}</span>`;
    return enabled
      ? `<li><a ${common} href="#${lesson.id}"${selected ? ' aria-current="step"' : ''}${motion}>${label}</a></li>`
      : `<li><span ${common}>${label}</span></li>`;
  });
  if (canOpen(PORTFOLIO)) {
    const selected = active === PORTFOLIO;
    entries.push(`<li><a class="lesson-nav-item nav-link" href="#portfolio"${selected ? ' aria-current="step"' : ''}${selected && entering ? ' data-stage-enter' : ''}>
      <span class="lesson-nav-index">${icon('bookmark', 17)}</span><span class="lesson-nav-text">ملف الحملة</span>
      <span class="lesson-nav-status">${selected ? 'الحالي' : 'متاح'}</span></a></li>`);
  }
  navigation.innerHTML = `<ol class="lesson-nav-list">${entries.join('')}</ol>`;
  journeyMap.hidden = false;
}

function renderProgress() {
  if (!progress) return;
  const completed = state.completed.length;
  const label = `${number(completed)} من ${number(lessons.length)} مراحل مكتملة`;
  const ratio = completed / lessons.length;
  const percentage = percentages.format(ratio);
  const width = `${ratio * 100}%`;
  const track = progress.querySelector('.progress-track');
  storageNote.hidden = storageBlocked;
  if (!track) {
    progress.innerHTML = `<div class="progress-copy">
        <div><p class="progress-title">تقدّم الرحلة</p><p class="progress-count">${label}</p></div>
        <bdi class="progress-percentage" aria-hidden="true">${percentage}</bdi>
      </div>
      <div class="progress-track" role="progressbar" aria-label="تقدّم الرحلة" aria-valuemin="0" aria-valuemax="${lessons.length}" aria-valuenow="${completed}" aria-valuetext="${label}">
        <span class="progress-fill" style="width:${width}"></span>
      </div>`;
    return;
  }
  progress.querySelector('.progress-count').textContent = label;
  progress.querySelector('.progress-percentage').textContent = percentage;
  track.setAttribute('aria-valuenow', completed);
  track.setAttribute('aria-valuetext', label);
  track.querySelector('.progress-fill').style.width = width;
}

function renderAcademyGuide(milestone = '') {
  const host = main.querySelector('[data-mascot-academy]');
  const completed = state.completed.length;
  const launch = Boolean(milestone) && active === 'measurement';
  const pose = launch ? 'celebrate' : mascotPose(completed);
  if (!host || (host.dataset.mascotPose === pose && !milestone)) return;
  renderMascot(host, {
    completed,
    lessonId: active,
    location: 'academy',
    milestone,
    pose,
    launch,
    animate: previousMascotPose !== pose,
  });
  previousMascotPose = pose;
}

function renderHeader(lesson) {
  const index = lessons.indexOf(lesson);
  const duration = `${number(lesson.minutes)} ${lesson.minutes <= 10 ? 'دقائق' : 'دقيقة'} تقريبًا`;
  return `<header class="lesson-header lesson-slide-header">
    <span class="lesson-stage-icon">${icon(lesson.icon, 28)}</span>
    <div class="lesson-stage-heading">
      <div class="lesson-meta"><span>المرحلة ${number(index + 1)} من ${number(lessons.length)}</span>
        <span>${icon('clock', 17)} ${duration}</span></div>
      <h1 class="lesson-title" tabindex="-1">${escape(lesson.title)}</h1>
    </div>
  </header>`;
}

function renderQuiz(lesson, slide) {
  const { quiz } = slide;
  const answer = state.quizzes[lesson.id]?.[quiz.key];
  const correct = quizVerified(lesson, quiz);
  const incorrect = answer?.verified && !correct;
  const feedback = correct ? quiz.feedback : incorrect ? 'راجع التلميح وجرّب اختيارًا آخر.' : '';
  return `<section class="lesson-card lesson-quiz" aria-labelledby="quiz-title">
    <span class="lesson-section-label">${icon('check', 18)} السؤال ${number(slide.questionNumber)} من ${number(lesson.quizzes.length)}</span>
    <h2 id="quiz-title">${escape(quiz.question)}</h2>
    <details class="lesson-hint-panel" data-quiz-hint${incorrect ? ' open' : ''}>
      <summary><img src="assets/marketpilot-mirsal-mark.png" alt=""> تلميح من مِرسال ${icon('chevron-down', 15)}</summary>
      <div class="quiz-hint-copy"><img src="assets/marketpilot-mirsal-audience.webp" alt="" loading="lazy"><p>${escape(quiz.hint)}</p></div>
    </details>
    <form id="lesson-quiz-form" class="lesson-quiz-form" data-quiz="${quiz.key}">
      <div class="quiz-options" role="group" aria-labelledby="quiz-title">${quiz.options.map((choice, index) => `<label class="quiz-option">
        <input type="radio" name="answer" value="${index}" required${index === answer?.choice ? ' checked' : ''}>
        <span>${escape(choice)}</span>
      </label>`).join('')}</div>
      <p class="lesson-feedback${correct ? ' is-success' : ''}" data-quiz-feedback role="status">${escape(feedback)}</p>
    </form>
  </section>`;
}

function optionValues(field) {
  return (field.options ?? []).map(option => typeof option === 'object' ? option : { value: option, label: option });
}

function renderField(field, value, { required = !field.optional } = {}) {
  const key = `exercise-${field.id}`;
  const label = `<span>${escape(field.label)}${field.optional ? ' <small>(اختياري)</small>' : ''}</span>`;
  const hint = field.hint ? `<span class="lesson-hint" id="${key}-hint">${escape(field.hint)}</span>` : '';
  const common = `id="${key}" name="${field.id}"${required ? ' required' : ''}${hint ? ` aria-describedby="${key}-hint"` : ''}`;
  const placeholder = field.placeholder ? ` placeholder="${escape(field.placeholder)}"` : '';
  const type = field.type || 'text';
  const options = optionValues(field);
  if (type === 'checklist') {
    return `<fieldset class="lesson-field lesson-checklist">
      <legend>${label}</legend>${hint}
      ${options.map(option => `<label class="lesson-check"><input name="${field.id}" type="checkbox" value="${escape(option.value)}"${Array.isArray(value) && value.includes(option.value) ? ' checked' : ''}><span>${escape(option.label)}</span></label>`).join('')}
    </fieldset>`;
  }
  let control;
  if (type === 'select') {
    control = `<select ${common}><option value="">${escape(field.placeholder || 'اختر من القائمة')}</option>
      ${options.map(option => `<option value="${escape(option.value)}"${String(option.value) === String(value) ? ' selected' : ''}>${escape(option.label)}</option>`).join('')}</select>`;
  } else if (type === 'textarea') {
    control = `<textarea ${common}${placeholder} rows="4" maxlength="${field.max ?? 700}">${escape(value)}</textarea>`;
  } else {
    const inputType = ['date', 'time', 'number'].includes(type) ? type : 'text';
    const bounds = inputType === 'number'
      ? [field.min !== undefined ? ` min="${field.min}"` : '', field.max !== undefined ? ` max="${field.max}"` : '',
        field.step !== undefined ? ` step="${field.step}"` : '', ` inputmode="${field.step === 1 ? 'numeric' : 'decimal'}"`].join('')
      : inputType === 'text' ? ` maxlength="${field.max ?? 200}"` : '';
    control = `<input ${common} type="${inputType}" value="${escape(value)}"${placeholder}${bounds}>`;
  }
  return `<label class="lesson-field" for="${key}">${label}${control}${hint}</label>`;
}

function renderPractice(lesson, slide) {
  const values = state.exercises[lesson.id] || {};
  if (slide.key === 'profit-practice') {
    return `<section class="lesson-card lesson-task" aria-labelledby="profit-title">
      <span class="lesson-section-label">${icon('chart', 18)} طبّق على مشروعك</span>
      <h2 id="profit-title">حاسبة الربح لمشروعك</h2>
      <p>استخدم العملة نفسها وفترة واحدة. يمكنك إدخال أرقام تخيّلية لتجربة الحساب، أو إكمال المرحلة بالحقول فارغة.</p>
      <form id="lesson-exercise-form" class="lesson-form profit-form" data-exercise="${lesson.id}" novalidate>
        ${profitFields.map(field => renderField(field, values[field.id], { required: false })).join('')}
      </form>
      <div class="profit-results" data-profit-results aria-live="polite">${renderProfitResults(values)}</div>
      ${renderMirsalNote('اكتب تكلفة القطع في خانتها وحدها. ضع الإعلان ورسوم المشاركة في خانة المصاريف الأخرى.')}
    </section>`;
  }
  return `<section class="lesson-card lesson-task" aria-labelledby="task-title">
    <span class="lesson-section-label">${icon('edit', 18)} طبّق على مشروعك</span>
    <h2 id="task-title">${escape(exerciseTitles[slide.key] || 'طبّق على مشروعك')}</h2>
    ${slide.fields[0] === lesson.fields[0] ? `<p>${escape(lesson.task)}</p>` : ''}
    <form id="lesson-exercise-form" class="lesson-form" data-exercise="${lesson.id}" novalidate>
      ${slide.fields.map(field => renderField(field, values[field.id])).join('')}
    </form>
    ${renderMirsalNote(exerciseNotes[slide.key])}
  </section>`;
}

function renderMirsalNote(note, pose = 'draft') {
  return `<aside class="mirsal-note" aria-label="ملاحظة من مِرسال">
    <img src="assets/marketpilot-mirsal-${pose}.webp" alt="" loading="lazy" decoding="async">
    <div><strong>مِرسال</strong><p>${escape(note)}</p></div>
  </aside>`;
}

function renderStudy(lesson, slide) {
  const lecture = lectures[slide.lecture];
  const time = lectureSeconds[slide.lecture];
  const duration = `${number(Math.floor(time / 60))}:${new Intl.NumberFormat('ar-PS', { minimumIntegerDigits: 2 }).format(time % 60)}`;
  const media = `assets/lectures/${slide.lecture}`;
  return `<section class="lesson-card lesson-lecture" aria-labelledby="lecture-title">
    <p class="lesson-section-label lecture-label">${icon('play', 18)} فيديو الدرس <span aria-hidden="true">·</span> <bdi dir="ltr">${duration}</bdi></p>
    <h2 id="lecture-title">${escape(lecture.title)}</h2>
    <p class="lesson-goal">${escape(lecture.objective)}</p>
    <video class="lecture-player" controls playsinline preload="none" poster="${media}.webp" src="${media}.mp4" aria-labelledby="lecture-title">
      <track kind="captions" src="${offlineCaptionUrl(slide.lecture)}" srclang="ar" label="العربية">
      يمكنك قراءة نص الدرس أدناه.
    </video>
    <p class="lesson-notice" data-lecture-error role="status" hidden>تعذّر تشغيل الفيديو. افتح نص الدرس أدناه لمتابعة الشرح.</p>
    <details class="lecture-transcript">
      <summary>${icon('file', 18)} اقرأ نص الدرس ${icon('chevron-down', 16)}</summary>
      <div class="lecture-transcript-copy">
        ${lecture.scenes.map(scene => `<section><h3>${escape(scene.title)}</h3><p>${escape(scene.narration)}</p></section>`).join('')}
        ${slide.lecture === lesson.id ? `<section class="lecture-example"><h3>${escape(lesson.example.title)}</h3><p>${escape(lesson.example.text)}</p></section>` : ''}
      </div>
    </details>
    <div data-mascot-academy></div>
  </section>`;
}

function renderTimeline(values = {}) {
  return `<div class="campaign-timeline">
    <p><strong>موعد النشر</strong><span>${escape(formatDate(values.publishDate))}${values.publishTime ? ` · <bdi>${escape(values.publishTime)}</bdi>` : ''}</span></p>
    <p><strong>موعد المراجعة</strong><span>${escape(formatDate(values.followUpDate))}</span></p>
  </div>`;
}

function renderMetrics(publication) {
  const data = publication?.metrics;
  if (!data) return '<p>ستظهر الأرقام بعد تشغيل محاكاة النشر.</p>';
  const rate = Math.round(data.interactions / data.impressions * 100);
  return `<p>أرقام تدريبية من سيناريو الحملة المحاكى.</p>
    <dl class="simulation-metrics">
      <div><dt>المشاهدات</dt><dd>${number(data.impressions)}</dd></div>
      <div><dt>التفاعلات</dt><dd>${number(data.interactions)}</dd></div>
      <div><dt>النقرات</dt><dd>${number(data.clicks)}</dd></div>
      <div><dt>معدّل التفاعل</dt><dd>${number(rate)}٪</dd></div>
    </dl>`;
}

function validProfitAmount(field, raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return false;
  const value = Number(raw);
  const stepped = Math.round(value / field.step) * field.step;
  return Number.isFinite(value) && value >= field.min && value <= field.max && Math.abs(value - stepped) < 1e-8;
}

function validateProfit(values, form) {
  const input = field => form?.elements.namedItem(field.id);
  const started = profitFields.some(field => input(field)?.validity.badInput || String(values?.[field.id] ?? '').trim());
  if (!started) return null;
  for (const field of profitFields) {
    if (input(field)?.validity.badInput || !validProfitAmount(field, values?.[field.id])) {
      const message = field.step === 1 ? 'أدخل عددًا صحيحًا من صفر إلى مليون.' : 'أدخل مبلغًا من صفر إلى مليون بمنزلتين عشريتين كحد أقصى.';
      return { message: `${field.label}. ${message}`, field: field.id };
    }
  }
  return null;
}

function renderProfitResults(values) {
  if (!profitFields.every(field => validProfitAmount(field, values?.[field.id]))) return '';
  const count = Number(values.salesCount);
  const revenue = Math.round(Number(values.salePrice) * 100) * count;
  const productCost = Math.round(Number(values.unitCost) * 100) * count;
  const gross = revenue - productCost;
  const expenses = Math.round(Number(values.otherExpenses) * 100);
  const net = gross - expenses;
  const totals = [
    ['إيرادات البيع', revenue], ['تكلفة القطع المباعة', productCost],
    ['إجمالي الربح', gross], ['التكاليف والمصاريف مجتمعة', productCost + expenses],
    ['صافي الربح', net],
  ];
  const outcome = net > 0 ? 'ربح' : net < 0 ? 'خسارة' : 'تعادل';
  return `<dl class="profit-summary">
    ${totals.map(([label, value]) => `<div><dt>${label}</dt><dd>${number(value / 100)}</dd></div>`).join('')}
  </dl><p class="profit-outcome" data-outcome="${Math.sign(net)}">نتيجة الفترة · ${outcome}</p>`;
}

function displayValue(lessonId, fieldId) {
  const value = state.submitted[lessonId]?.[fieldId];
  const field = lessonsById.get(lessonId)?.fields.find(entry => entry.id === fieldId);
  return optionValues(field ?? {}).find(option => String(option.value) === String(value))?.label || value || '';
}

function draftSnapshot(asset) {
  const { idea = {}, content = {}, audience = {}, campaign = {} } = state.submitted;
  return {
    projectName: idea.projectName,
    platform: displayValue('content', 'platform'),
    headline: content.headline,
    caption: content.caption,
    callToAction: audience.callToAction,
    publishDate: campaign.publishDate,
    publishTime: campaign.publishTime,
    assetId: asset?.id || '',
    description: asset?.description || '',
    credit: asset?.credit || '',
  };
}

function renderPost(draft, published = false) {
  return `<article class="post-preview">
    <div class="post-preview-header">
      <span class="post-preview-avatar" aria-hidden="true">${icon('megaphone', 17)}</span>
      <div><strong>${escape(draft.projectName || 'مشروعك')}</strong><span>${escape(draft.platform || 'المنصة')}</span></div>
      <span class="post-preview-state">${published ? 'نشر محاكى' : 'مسودة'}</span>
    </div>
    ${draft.assetId ? '<div class="post-media" data-post-media></div>' : '<p class="lesson-notice">اختر ملفًا من <a href="#assets" data-open-file-lab>مختبر الملفات</a> ليظهر في المعاينة.</p>'}
    <div class="post-preview-copy">
      <h3>${escape(draft.headline || 'عنوان المنشور')}</h3>
      <p>${escape(draft.caption)}</p>
      ${draft.callToAction ? `<p><strong>الخطوة المطلوبة من الجمهور</strong> ${escape(draft.callToAction)}</p>` : ''}
      ${draft.credit ? `<p class="lesson-hint">مصدر الملف · ${escape(draft.credit)}</p>` : ''}
      ${draft.publishDate ? `<p class="lesson-hint">موعدك في الخطة · ${escape(formatDate(draft.publishDate))}${draft.publishTime ? ` · <bdi>${escape(draft.publishTime)}</bdi>` : ''}</p>` : ''}
    </div>
  </article>`;
}

function renderTools(lesson) {
  if (lesson.id === 'assets') {
    return `<section class="lesson-card" aria-labelledby="files-title">
      <span class="lesson-section-label">${icon('folder', 18)} أدوات المرحلة</span>
      <h2 id="files-title">مختبر الملفات</h2>
      <div data-file-lab></div>
      ${renderMirsalNote('افتح الملف بعد اختياره وتحقّق من النسخة التي ستظهر في المنشور.')}
    </section>`;
  }
  if (lesson.id === 'campaign') {
    return `<section class="lesson-card simulation-card" aria-labelledby="timeline-title">
      <span class="lesson-section-label">${icon('calendar', 18)} تقويمك</span>
      <h2 id="timeline-title">ترتيب الحملة</h2>
      <div data-campaign-timeline>${renderTimeline(state.exercises.campaign)}</div>
      ${renderMirsalNote('تأكّد أن موعد المراجعة يترك للجمهور وقتًا كافيًا للمشاركة.', 'flight')}
    </section>`;
  }
  if (lesson.id === 'simulation') {
    return `<section class="lesson-card simulation-card" aria-labelledby="simulation-title">
      <span class="lesson-section-label">${icon('megaphone', 18)} محاكاة</span>
      <h2 id="simulation-title">معاينة المنشور قبل النشر</h2>
      <p>تُعرض النتيجة داخل مساحة التدريب. يمكنك تعديل النص من مرحلة صناعة المحتوى.</p>
      <div data-publication-preview>${renderPost(draftSnapshot(null))}</div>
      <div data-mascot-academy></div>
    </section>`;
  }
  if (lesson.id === 'measurement') {
    return `<section class="lesson-card simulation-card" aria-labelledby="results-title">
      <span class="lesson-section-label">${icon('chart', 18)} نتائج المحاكاة</span>
      <h2 id="results-title">كيف أدّت الحملة؟</h2>
      ${renderMetrics(state.publication)}
      ${renderMirsalNote('اختر رقمًا تستطيع ربطه بهدف مشروعك، وفسّر ما يعنيه بكلماتك.', 'audience')}
    </section>`;
  }
  return '';
}

function quizVerified(lesson, quiz, progress = state) {
  const answer = progress.quizzes[lesson.id]?.[quiz.key];
  return answer?.verified && answer.choice === quiz.correct;
}

function unansweredBeforeApplication(lesson, slideKey, progress = state) {
  if (progress.completed.includes(lesson.id)) return;
  const slides = slidesByLesson.get(lesson.id);
  const end = slideKey ? slides.findIndex(slide => slide.key === slideKey) : slides.length;
  if (end > 0) return slides.slice(0, end).find(slide => slide.quiz && !quizVerified(lesson, slide.quiz, progress));
}

function finishLabel(lesson) {
  const completed = state.completed.includes(lesson.id);
  if (lesson.id === 'simulation') return completed ? 'أعد محاكاة النشر' : 'حاكِ النشر وأكمل';
  return completed ? 'احفظ التعديلات' : 'أكمل المرحلة';
}

function slideActionLabel(lesson, slide, nextSlide) {
  if (!nextSlide) return finishLabel(lesson);
  if (slide.quiz && !quizVerified(lesson, slide.quiz)) return 'تحقّق من الإجابة';
  if (nextSlide.kind === 'learn') return 'شاهد فيديو حساب الربح';
  if (nextSlide.kind === 'quiz') return slide.kind === 'learn' ? 'ابدأ أسئلة الفهم' : 'السؤال التالي';
  if (slide.kind === 'quiz') return 'طبّق على مشروعك';
  if (nextSlide.key === 'profit-practice') return 'احسب ربح مشروعك';
  return 'التالي';
}

function renderSlideFooter(lesson, slide, slideIndex) {
  const index = lessons.indexOf(lesson);
  const nextSlide = slidesByLesson.get(lesson.id)[slideIndex + 1];
  const next = lessons[index + 1];
  const nextId = next?.id || PORTFOLIO;
  const previous = lessons[index - 1];
  const back = slideIndex > 0
    ? '<button type="button" class="btn btn-secondary" data-slide-action="previous">السابق</button>'
    : previous
      ? `<a href="#${previous.id}" class="btn btn-secondary">المرحلة السابقة</a>`
      : '<a href="index.html" class="btn btn-secondary">عن البرنامج</a>';
  const form = slide.kind === 'quiz' ? 'lesson-quiz-form' : slide.kind === 'practice' ? 'lesson-exercise-form' : '';
  const forward = `<button ${form ? `type="submit" form="${form}"` : 'type="button"'} class="btn btn-primary" data-slide-action="${nextSlide ? 'next' : 'finish'}">${slideActionLabel(lesson, slide, nextSlide)}</button>`;
  const nextLink = !nextSlide && state.completed.includes(lesson.id)
    ? `<a class="btn btn-secondary" href="#${nextId}">${next ? 'المرحلة التالية' : 'اعرض ملف الحملة'}</a>`
    : '';
  return `<footer class="lesson-footer lesson-slide-controls">${back}${nextLink}${forward}
  </footer>`;
}

function renderSlide(lesson, slide, index, total) {
  const content = slide.kind === 'learn' ? renderStudy(lesson, slide)
    : slide.kind === 'quiz' ? renderQuiz(lesson, slide)
      : slide.kind === 'practice' ? renderPractice(lesson, slide) : renderTools(lesson);
  const phase = slide.kind === 'tools' ? 'practice' : slide.kind;
  const phases = [['learn', 'شاهد'], ['quiz', 'اختبر'], ['practice', 'طبّق']];
  const path = phases.map(([kind, label]) => `<li${kind === phase ? ' aria-current="step"' : ''}>${label}</li>`).join('');
  const markers = Array.from({ length: total }, (_, step) => {
    const status = step === index ? 'current' : step < index ? 'previous' : 'upcoming';
    return `<span class="lesson-slide-step" data-state="${status}"></span>`;
  }).join('');
  const position = `الخطوة ${number(index + 1)} من ${number(total)}`;
  return `<div class="lesson-slide-progress">
    <div class="lesson-slide-progress-copy">
      <ol class="lesson-phases" aria-label="ترتيب الدرس">${path}</ol>
      <p class="lesson-slide-counter">${position}</p>
    </div>
    <div class="lesson-slide-steps" role="progressbar" aria-label="خطوات المرحلة" aria-valuemin="1" aria-valuemax="${total}" aria-valuenow="${index + 1}" aria-valuetext="${position}">${markers}</div>
  </div>
  <div class="lesson-slide-body" data-lesson-slide data-slide-kind="${slide.kind}">${content}</div>
  <p class="lesson-slide-error" data-slide-error role="alert" hidden></p>
  ${renderSlideFooter(lesson, slide, index)}`;
}

function renderLesson(lesson) {
  return `${renderHeader(lesson)}
    ${storageBlocked ? '<p class="lesson-notice">تعذّر الحفظ تلقائيًا. تبقى مدخلاتك متاحة ما دامت هذه الصفحة مفتوحة.</p>' : ''}
    <div class="lesson-slides" data-lesson-slides></div>`;
}

const portfolioFields = [
  { id: 'idea', title: 'فكرة المشروع', fields: ['projectName', 'projectType', 'problem', 'goal'] },
  { id: 'audience', title: 'الجمهور والرسالة', fields: ['audience', 'need', 'message', 'callToAction'] },
  { id: 'identity', title: 'الهوية', fields: ['tone', 'palette', 'visual'] },
  { id: 'content', title: 'المحتوى', fields: ['platform', 'format', 'headline', 'caption'] },
  { id: 'assets', title: 'استخدام الملف', fields: ['assetUse', 'assetAdjustment'] },
  { id: 'campaign', title: 'خطة الحملة', fields: ['campaignName', 'campaignGoal', 'publishDate', 'publishTime', 'followUpDate'] },
  { id: 'measurement', title: 'ما ستطوّره', fields: ['result', 'improvement', 'nextMetric'] },
];

function renderPortfolioCard(section) {
  const lesson = lessonsById.get(section.id);
  const items = section.fields.map(id => {
    const field = lesson?.fields.find(entry => entry.id === id);
    const value = displayValue(section.id, id);
    if (!field || !value) return '';
    return `<div class="summary-item"><dt>${escape(field.label)}</dt><dd>${escape(field.type === 'date' ? formatDate(value) : value)}</dd></div>`;
  });
  return `<section class="lesson-card lesson-summary">
    <h2>${escape(section.title)}</h2>
    <dl>${items.join('')}</dl>
    <a class="btn btn-secondary" href="#${section.id}">راجع المرحلة</a>
  </section>`;
}

function renderPortfolio() {
  const publication = state.publication;
  const profit = renderProfitResults(state.submitted.measurement);
  return `<header class="lesson-header">
    <div class="lesson-meta"><span>${icon('check', 18)} أكمَلت المراحل ${number(lessons.length)}</span></div>
    <h1 class="lesson-title" tabindex="-1">ملف حملة ${escape(state.submitted.idea?.projectName || 'مشروعك')}</h1>
    <p class="lesson-goal">جمعت هنا خلاصة حملتك، من قرارك الأول إلى التحسين الذي ستجربه في المرة القادمة.</p>
  </header>
  <div data-mascot-academy></div>
  ${publication ? `<div class="lesson-grid portfolio-preview">
    <section class="lesson-card simulation-card" aria-labelledby="portfolio-post">
      <h2 id="portfolio-post">المنشور الذي حاكيت نشره</h2>
      <div data-saved-publication>${renderPost(publication, true)}</div>
    </section>
    <section class="lesson-card simulation-card" aria-labelledby="portfolio-results">
      <h2 id="portfolio-results">نتائج الحملة المحاكاة</h2>${renderMetrics(publication)}
    </section>
  </div>` : ''}
  <div class="lesson-summary-grid">${portfolioFields.map(renderPortfolioCard).join('')}
    ${profit ? `<section class="lesson-card lesson-summary"><h2>حساب ربح المشروع</h2>${profit}</section>` : ''}
  </div>
  <footer class="lesson-footer">
    <a class="btn btn-secondary" href="index.html">الصفحة الرئيسية</a>
    <button class="btn btn-primary" type="button" data-print-portfolio>اطبع ملف الحملة</button>
  </footer>`;
}

async function connectMedia(renderedPage) {
  const draftHost = main.querySelector('[data-publication-preview]');
  const savedHost = main.querySelector('[data-saved-publication]');
  if (!draftHost && !savedHost) return;

  const host = draftHost || savedHost;
  try {
    const asset = draftHost ? await getSelectedAsset() : await getAsset(state.publication.assetId);
    if (active !== renderedPage || !host.isConnected) return;
    if (draftHost) host.innerHTML = renderPost(draftSnapshot(asset));
    const media = host.querySelector('[data-post-media]');
    if (!media) return;
    if (!asset) {
      media.textContent = 'الملف المرفق غير متاح في هذا المتصفح.';
      return;
    }
    // Keep the original description in the saved simulation and place its credit with the post copy.
    const description = draftHost ? asset.description : state.publication.description ?? asset.description;
    const preview = createAssetPreview({ ...asset, description, credit: '' });
    media.append(preview.element);
    disposeActiveFile = preview.dispose;
  } catch {
    if (active !== renderedPage || !host.isConnected) return;
    const target = host.querySelector('[data-post-media], .lesson-notice') || host;
    target.textContent = 'تعذّر فتح معاينة الملف في هذا المتصفح.';
  }
}

function stageIndex(id) {
  return id === PORTFOLIO ? lessons.length : lessons.indexOf(lessonsById.get(id));
}

function render(focus, previousStage) {
  disposeActiveFile();
  disposeActiveFile = () => {};
  const entering = Boolean(previousStage);
  const direction = entering && (stageIndex(previousStage) < stageIndex(active) ? 'forward' : 'backward');
  renderNavigation({ entering, earnedStage: pendingMilestone ? previousStage : undefined });
  renderProgress();
  const lesson = lessonsById.get(active);
  document.title = lesson ? `${lesson.title} | Mirsal Go` : 'ملف الحملة | Mirsal Go';
  main.innerHTML = lesson ? renderLesson(lesson) : renderPortfolio();
  if (lesson) renderCurrentSlide(lesson, direction);
  else connectSlideContent();
  if (focus) {
    main.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }
}

function connectSlideContent() {
  renderAcademyGuide(pendingMilestone);
  pendingMilestone = '';
  const video = main.querySelector('.lecture-player');
  const videoError = main.querySelector('[data-lecture-error]');
  video?.addEventListener('error', () => { videoError.hidden = false; }, { once: true });
  const files = main.querySelector('[data-file-lab]');
  if (files) {
    disposeActiveFile = mountFileLab(files, { onChange: () => {} });
  }
  connectMedia(active);
}

function slidePosition(lesson) {
  const slides = slidesByLesson.get(lesson.id);
  const index = Math.max(slides.findIndex(slide => slide.key === activeSlide), 0);
  return { slides, index, slide: slides[index] };
}

function renderCurrentSlide(lesson, direction) {
  const host = main.querySelector('[data-lesson-slides]');
  if (!host) return;
  disposeActiveFile();
  disposeActiveFile = () => {};
  if (direction) host.dataset.slideDirection = direction;
  const { slides, index, slide } = slidePosition(lesson);
  host.innerHTML = renderSlide(lesson, slide, index, slides.length);
  connectSlideContent();
}

function showSlide(lesson, key) {
  const { slides, index } = slidePosition(lesson);
  const nextIndex = slides.findIndex(slide => slide.key === key);
  if (nextIndex < 0 || nextIndex === index) return;
  activeSlide = key;
  updateState(saved => { saved.slides[lesson.id] = key; });
  renderCurrentSlide(lesson, nextIndex > index ? 'forward' : 'backward');
  const heading = main.querySelector('[data-lesson-slide] h2');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: true });
  main.querySelector('.lesson-slide-progress')?.scrollIntoView({ block: 'start' });
}

function exerciseValues(form, fields) {
  const entries = new FormData(form);
  return Object.fromEntries(fields.map(field => [field.id, field.type === 'checklist'
    ? entries.getAll(field.id).map(String)
    : String(entries.get(field.id) || '')]));
}

function saveExerciseFields(lesson, form, fields) {
  const values = exerciseValues(form, fields);
  updateState(saved => { saved.exercises[lesson.id] = { ...saved.exercises[lesson.id], ...values }; });
  return state.exercises[lesson.id];
}

function setSlideError(message = '', fieldId) {
  const error = main.querySelector('[data-slide-error]');
  if (!error) return;
  const previous = main.querySelector('[data-lesson-slide] [aria-invalid="true"]');
  previous?.removeAttribute('aria-invalid');
  error.textContent = message;
  error.hidden = !message;
  if (fieldId) {
    const input = main.querySelector(`[data-exercise] [name="${fieldId}"]`);
    input?.setAttribute('aria-invalid', 'true');
    input?.focus();
  }
}

function validateFields(lesson, values, fields, form) {
  for (const field of fields) {
    const value = values?.[field.id];
    const input = form?.querySelector(`[name="${field.id}"]`);
    if (field.type === 'checklist') {
      const checked = Array.isArray(value) ? new Set(value) : new Set();
      if (!field.optional && optionValues(field).some(option => !checked.has(option.value))) {
        return { message: 'أكمل قائمة المراجعة.', field: field.id };
      }
      continue;
    }
    const text = String(value ?? '').trim();
    if (!text && !field.optional) return { message: `أكمل حقل «${field.label}».`, field: field.id };
    if (text && input && !input.validity.valid) return { message: `راجع «${field.label}».`, field: field.id };
    if (text && ['text', 'textarea', undefined].includes(field.type) && field.min && text.length < field.min) {
      return { message: `اكتب ${number(field.min)} أحرف على الأقل في «${field.label}».`, field: field.id };
    }
  }
  if (lesson.id === 'campaign' && fields.some(field => field.id === 'followUpDate')
    && values?.followUpDate && values.followUpDate < values.publishDate) {
    return { message: 'اختر يوم المراجعة في يوم النشر أو بعده.', field: 'followUpDate' };
  }
  return null;
}

function reviewFieldError(lesson, error) {
  const target = slidesByLesson.get(lesson.id).find(slide => slide.fields?.some(field => field.id === error.field));
  if (target && target.key !== activeSlide) showSlide(lesson, target.key);
  setSlideError(error.message, error.field);
}

function nextSlide(lesson) {
  const { slides, index } = slidePosition(lesson);
  if (slides[index + 1]) showSlide(lesson, slides[index + 1].key);
  else completeExercise(lesson);
}

function submitPractice(form, lesson) {
  const { slide } = slidePosition(lesson);
  if (slide.kind !== 'practice') return;
  const values = saveExerciseFields(lesson, form, slide.fields);
  const invalid = slide.fields === profitFields ? validateProfit(values, form) : validateFields(lesson, values, slide.fields, form);
  if (invalid) {
    setSlideError(invalid.message, invalid.field);
    return;
  }
  nextSlide(lesson);
}

function applicationError(lesson, values) {
  return validateFields(lesson, values, lesson.fields)
    ?? (lesson.id === 'measurement' ? validateProfit(values) : null);
}

async function completeExercise(lesson) {
  const submit = main.querySelector('[data-slide-action="finish"]');
  if (!submit || submit.disabled) return;
  const unanswered = unansweredBeforeApplication(lesson);
  if (unanswered) {
    showSlide(lesson, unanswered.key);
    setSlideError('تحقّق من إجابتك قبل إنهاء المرحلة.');
    return;
  }
  let invalid = applicationError(lesson, state.exercises[lesson.id]);
  if (invalid) {
    reviewFieldError(lesson, invalid);
    return;
  }

  setSlideError();
  let asset;
  if (['assets', 'simulation'].includes(lesson.id)) {
    submit.disabled = true;
    try {
      asset = await getSelectedAsset();
    } catch {
      if (submit.isConnected) setSlideError('تعذّر فتح ملفك. راجع مختبر الملفات.');
      return;
    } finally {
      submit.disabled = false;
    }
    if (!submit.isConnected) return;
    if (!asset) {
      showSlide(lesson, 'tools');
      setSlideError('اختر ملفًا للمنشور من مختبر الملفات.');
      return;
    }
  }

  let newlyCompleted = false;
  let pendingQuestion;
  updateState(saved => {
    pendingQuestion = unansweredBeforeApplication(lesson, null, saved);
    if (pendingQuestion || !canOpen(lesson.id)) return;
    const values = saved.exercises[lesson.id];
    invalid = applicationError(lesson, values);
    if (invalid) return;
    saved.submitted[lesson.id] = values;
    if (lesson.id === 'simulation') saved.publication = { ...draftSnapshot(asset), metrics: SIMULATION_METRICS };
    if (saved.completed.includes(lesson.id)) return;
    saved.completed.push(lesson.id);
    newlyCompleted = true;
  });
  if (pendingQuestion) {
    showSlide(lesson, pendingQuestion.key);
    setSlideError('تحقّق من إجابتك قبل إنهاء المرحلة.');
    return;
  }
  if (!canOpen(lesson.id)) {
    activateRoute();
    return;
  }
  if (invalid) return reviewFieldError(lesson, invalid);
  announce(lesson.id === 'simulation' ? 'اكتملت المحاكاة. النتائج جاهزة في القياس.'
    : newlyCompleted ? 'أكملت هذه المرحلة.' : 'حُفظت تعديلاتك.');
  if (!newlyCompleted) {
    renderNavigation();
    renderProgress();
    return;
  }
  pendingMilestone = lesson.short || lesson.title;
  const next = lessons[lessons.indexOf(lesson) + 1]?.id || PORTFOLIO;
  move(next);
}

function saveQuizAnswer(lesson, quiz, choice, verified) {
  updateState(saved => {
    saved.quizzes[lesson.id] = { ...saved.quizzes[lesson.id], [quiz.key]: { choice, verified } };
  });
}

function refreshQuiz(form, lesson) {
  const { slides, index, slide } = slidePosition(lesson);
  const { quiz } = slide;
  const answer = state.quizzes[lesson.id]?.[quiz.key];
  const correct = quizVerified(lesson, quiz);
  const feedback = form.querySelector('[data-quiz-feedback]');
  feedback.textContent = correct ? quiz.feedback : answer?.verified ? 'راجع التلميح وجرّب اختيارًا آخر.' : '';
  feedback.classList.toggle('is-success', correct);
  if (answer?.verified && !correct) main.querySelector('[data-quiz-hint]').open = true;
  main.querySelector('.lesson-slide-controls .btn-primary').textContent = slideActionLabel(lesson, slide, slides[index + 1]);
}

function submitQuiz(form, lesson) {
  const { slide } = slidePosition(lesson);
  if (!slide.quiz || slide.quiz.key !== form.dataset.quiz) return;
  const selected = new FormData(form).get('answer');
  if (selected === null) return;
  const choice = Number(selected);
  if (choice === slide.quiz.correct && quizVerified(lesson, slide.quiz)) {
    nextSlide(lesson);
    return;
  }
  saveQuizAnswer(lesson, slide.quiz, choice, true);
  refreshQuiz(form, lesson);
}

function onDraftInput(event) {
  if (event.isComposing) return;
  const form = event.target.closest('form[data-exercise]');
  const lesson = form && lessonsById.get(form.dataset.exercise);
  if (!lesson) return;
  const { slide } = slidePosition(lesson);
  if (slide.kind !== 'practice') return;
  const values = saveExerciseFields(lesson, form, slide.fields);
  const profit = main.querySelector('[data-profit-results]');
  if (profit) profit.innerHTML = renderProfitResults(values);
  setSlideError();
}

function wireEvents() {
  document.getElementById('academy-skip')?.addEventListener('click', event => {
    event.preventDefault();
    main.focus();
  });
  navigation.addEventListener('click', event => {
    const link = event.target.closest('a.lesson-nav-item');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    journeyMap.open = false;
    if (link.getAttribute('href') !== location.hash) return;
    event.preventDefault();
    main.querySelector('h1')?.focus();
  });
  main.addEventListener('input', onDraftInput);
  main.addEventListener('compositionend', onDraftInput);
  main.addEventListener('change', event => {
    const quizForm = event.target.closest('form[data-quiz]');
    const lesson = lessonsById.get(active);
    if (!quizForm || !lesson) return;
    const { quiz } = slidePosition(lesson).slide;
    if (!quiz) return;
    const choice = Number(event.target.value);
    saveQuizAnswer(lesson, quiz, choice, false);
    refreshQuiz(quizForm, lesson);
  });
  main.addEventListener('submit', event => {
    const form = event.target;
    const lesson = lessonsById.get(active);
    if (!lesson || (!form.dataset.exercise && !form.dataset.quiz)) return;
    event.preventDefault();
    if (form.dataset.quiz) submitQuiz(form, lesson);
    else submitPractice(form, lesson);
  });
  main.addEventListener('click', event => {
    if (event.target.closest('[data-print-portfolio]')) window.print();
    const lesson = lessonsById.get(active);
    if (!lesson) return;
    if (event.target.closest('[data-open-file-lab]')) {
      updateState(saved => { saved.slides.assets = 'tools'; });
      return;
    }
    const button = event.target.closest('button[type="button"][data-slide-action]');
    if (!button) return;
    if (button.dataset.slideAction === 'next' || button.dataset.slideAction === 'finish') nextSlide(lesson);
    if (button.dataset.slideAction === 'previous') {
      const { slides, index } = slidePosition(lesson);
      if (slides[index - 1]) showSlide(lesson, slides[index - 1].key);
    }
  });
  window.addEventListener('hashchange', () => activateRoute(true));
  window.addEventListener('storage', event => {
    if ((event.key !== ACADEMY_STORAGE_KEY && event.key !== null) || storageBlocked) return;
    state = readState();
    if (!canOpen(active)) {
      activateRoute(false);
      return;
    }
    renderNavigation();
    renderProgress();
    renderAcademyGuide();
    const lesson = lessonsById.get(active);
    const form = main.querySelector('[data-quiz]');
    if (lesson && form) {
      const answer = state.quizzes[lesson.id]?.[form.dataset.quiz];
      for (const input of form.elements.answer) input.checked = Number(input.value) === answer?.choice;
      refreshQuiz(form, lesson);
    }
  });
}

if (main) {
  wireEvents();
  activateRoute();
}

return {  };
})();
