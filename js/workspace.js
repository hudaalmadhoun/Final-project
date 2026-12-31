modules["workspace.js"] = (() => {
const { renderOverview, renderProjects, renderPosts, renderCalendar, renderCampaigns, renderAnalytics, renderAssistant, renderSettings, } = modules["workspace-views.js"];
const { STORAGE_KEY, platforms, statuses, campaignStatuses, defaultTimezone, dateKey, fromDateKey, offsetDate, workspaceToday, initialState, readState, filterPosts, assistantSuggestion, } = modules["workspace-data.js"];
const { icon } = modules["icons.js"];



const views = {
  overview: { title: 'نظرة عامة', render: renderOverview },
  projects: { title: 'المشاريع', render: renderProjects },
  posts: { title: 'المحتوى', render: renderPosts },
  calendar: { title: 'تقويم المحتوى', render: renderCalendar },
  campaigns: { title: 'الحملات', render: renderCampaigns },
  analytics: { title: 'التقارير', render: renderAnalytics },
  assistant: { title: 'مساعد المحتوى', render: renderAssistant },
  settings: { title: 'الإعدادات', render: renderSettings },
};

const main = document.getElementById('workspace-main');
const projectSwitcher = document.getElementById('project-switcher');
const breadcrumb = document.getElementById('workspace-title');
const headerDate = document.getElementById('workspace-date');
const skipLink = document.getElementById('workspace-skip');
const toast = document.getElementById('workspace-toast');
const dialog = document.getElementById('workspace-dialog');
const navLinks = document.querySelectorAll('[data-view]');
const defaultFilters = () => ({ query: '', platform: '', status: '' });
const defaultAssistant = () => ({
  result: '', mode: 'draft', platform: 'instagram', tone: 'friendly', prompt: '',
});

let storage;
let storageMessage = '';
let state = initialState();
try {
  storage = window.localStorage;
  const saved = readState(storage);
  if (saved) state = saved;
  else storage.setItem(STORAGE_KEY, JSON.stringify(state));
} catch {
  storage = null;
  storageMessage = 'تعذر الوصول إلى التخزين المحلي. تبقى التغييرات في هذه الجلسة فقط.';
}

let selectedDate = today();
let calendarView = 'month';
let assistant = defaultAssistant();
let toastTimeout;
let dialogTrigger;
const filtersByView = {};

function safe(value) {
  const chars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (char) => chars[char]);
}

function today() {
  try {
    return workspaceToday(state.settings.timezone ?? defaultTimezone);
  } catch {
    return workspaceToday();
  }
}

function viewName() {
  const requested = location.hash.slice(1);
  return Object.hasOwn(views, requested) ? requested : 'overview';
}

function currentFilters(view = viewName()) {
  return filtersByView[view] ?? (filtersByView[view] = defaultFilters());
}

function activeProject() {
  return state.projects.find((project) => project.id === state.activeProjectId);
}

function scopedItems(key) {
  return state[key].filter((item) => item.projectId === state.activeProjectId);
}

function optionList(options, selection) {
  return Object.entries(options).map(([value, label]) =>
    `<option value="${safe(value)}"${value === selection ? ' selected' : ''}>${safe(label)}</option>`).join('');
}

let renderedView;

function render({ focusMain = false } = {}) {
  const view = viewName();
  if (view === renderedView) main.removeAttribute('data-motion-view-entry');
  else main.setAttribute('data-motion-view-entry', '');
  renderedView = view;
  const project = activeProject();
  const filters = currentFilters(view);
  const posts = scopedItems('posts');
  const campaigns = scopedItems('campaigns');
  const currentDay = today();
  const projectStats = Object.fromEntries(state.projects.map(({ id }) => [id, {
    posts: state.posts.filter((post) => post.projectId === id).length,
    campaigns: state.campaigns.filter((campaign) => campaign.projectId === id).length,
  }]));

  const projects = state.projects.map(({ id, name }) => [id, name]);
  const projectOptions = JSON.stringify(projects);
  if (projectSwitcher.dataset.projectOptions !== projectOptions) {
    projectSwitcher.replaceChildren(...(projects.length ? projects : [['', 'لا توجد مشاريع']])
      .map(([id, name]) => new Option(name, id)));
    projectSwitcher.dataset.projectOptions = projectOptions;
  }
  projectSwitcher.value = state.activeProjectId;
  projectSwitcher.disabled = !project;
  breadcrumb.textContent = views[view].title;
  if (headerDate) {
    headerDate.dateTime = dateKey(currentDay);
    headerDate.textContent = new Intl.DateTimeFormat('ar', {
      weekday: 'long', day: 'numeric', month: 'long',
    }).format(currentDay);
  }
  for (const link of navLinks) {
    if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = `${views[view].title} | Mirsal Go`;

  main.innerHTML = views[view].render({
    project, projects: state.projects, projectStats, posts, campaigns,
    platforms, statuses, campaignStatuses, filters, settings: state.settings, assistant,
    filteredPosts: filterPosts(posts, filters),
    today: currentDay, selectedDate, calendarView,
    month: new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1, 12),
    isDemo: Boolean(project?.isDemo),
    storageMessage,
  });

  if (focusMain) {
    const heading = main.querySelector('h1') || main;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
}

function go(next) {
  if (viewName() === next) render();
  else location.hash = next;
}

function notify(message) {
  window.clearTimeout(toastTimeout);
  toast.textContent = message;
  toast.hidden = false;
  toastTimeout = window.setTimeout(() => {
    toast.hidden = true;
    toast.textContent = '';
  }, 4000);
}

function reloadState() {
  if (!storage) return;
  try {
    state = readState(storage) ?? state;
  } catch {
    storage = null;
    storageMessage = 'تعذر قراءة التخزين المحلي. تبقى التغييرات في هذه الجلسة فقط.';
  }
}

function updateState(edit, message) {
  reloadState();
  if (edit(state) === false) {
    render();
    notify('تغيّر هذا العنصر في تبويب آخر. افتحه مجددًا.');
    return false;
  }

  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    storage = null;
    storageMessage = 'تعذر الحفظ على هذا الجهاز. تبقى التغييرات في هذه الجلسة فقط.';
  }

  if (message) notify(storage ? message : storageMessage);
  return true;
}

function newId() {
  return crypto.randomUUID();
}

function projectSelected(id, { goToOverview = false } = {}) {
  if (id === state.activeProjectId) {
    if (goToOverview) go('overview');
    return;
  }
  if (!updateState((latest) => {
    if (!latest.projects.some((project) => project.id === id)) return false;
    latest.activeProjectId = id;
  })) return;
  assistant = defaultAssistant();
  if (goToOverview) go('overview');
  else render();
}

function input(name, label, value = '', attributes = '', className = '') {
  return `<label class="field ${className}"><span>${label}</span><input name="${name}" value="${safe(value)}" ${attributes}></label>`;
}

function textarea(name, label, value = '', attributes = '') {
  return `<label class="field field-span"><span>${label}</span><textarea name="${name}" rows="4" ${attributes}>${safe(value)}</textarea></label>`;
}

function select(name, label, value, options) {
  return `<label class="field"><span>${label}</span><select name="${name}">${optionList(options, value)}</select></label>`;
}

function openDialog(title, content, formName, identifier = '', { danger = false, trigger = null } = {}) {
  dialogTrigger = trigger ?? document.activeElement;
  const submit = danger ? 'حذف' : 'حفظ';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = `<form class="dialog-card" data-form="${formName}" data-id="${safe(identifier)}">
    <div class="dialog-heading">
      <h2 id="dialog-title">${title}</h2>
      <button type="button" data-action="close-dialog" class="dialog-close icon-button" aria-label="إغلاق">${icon('close', 20)}</button>
    </div>
    <div class="dialog-fields">${content}</div>
    <p class="form-error" role="alert" hidden></p>
    <div class="dialog-actions">
      <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="submit">${submit}</button>
      <button class="btn btn-secondary" data-action="close-dialog" type="button">إلغاء</button>
    </div>
  </form>`;
  dialog.showModal();
  const firstField = dialog.querySelector('input, textarea, select') ??
    dialog.querySelector('.dialog-actions [data-action="close-dialog"]');
  firstField?.focus();
}

function showProjectForm(project, trigger) {
  openDialog(project ? 'تعديل المشروع' : 'إضافة مشروع', [
    input('name', 'اسم المشروع', project?.name, 'required maxlength="70" placeholder="اسم مشروعك"'),
    input('type', 'نوع النشاط', project?.type, 'maxlength="80" placeholder="مثل متجر إلكتروني"'),
    input('audience', 'الجمهور المستهدف', project?.audience, 'maxlength="150"', 'field-span'),
    textarea('description', 'نبذة عن المشروع', project?.description, 'maxlength="600"'),
    input('offerings', 'المنتجات أو الخدمات', project?.offerings, 'maxlength="220"', 'field-span'),
    input('website', 'الموقع الإلكتروني', project?.website, 'type="url" dir="ltr" maxlength="400" placeholder="https://"'),
    input('social', 'رابط حساب التواصل', project?.social, 'type="url" dir="ltr" maxlength="400" placeholder="https://"'),
  ].join(''), 'project', project?.id, { trigger });
}

function showPostForm(post, trigger, date) {
  const project = activeProject();
  if (!project) return showProjectForm(null, trigger);
  const campaignOptions = Object.fromEntries(scopedItems('campaigns').map(({ id, name }) => [id, name]));
  openDialog(post ? 'تعديل المنشور' : 'إضافة منشور', [
    input('title', 'عنوان المنشور', post?.title, 'required maxlength="140"', 'field-span'),
    textarea('body', 'نص المنشور', post?.body, 'maxlength="8000"'),
    select('platform', 'المنصة', post?.platform ?? 'instagram', platforms),
    input('category', 'التصنيف', post?.category, 'maxlength="60" placeholder="مثل توعوي أو ترويجي"'),
    select('status', 'الحالة', post?.status ?? (date ? 'planned' : 'draft'), statuses),
    select('campaignId', 'الحملة', post?.campaignId ?? '', { '': 'دون حملة', ...campaignOptions }),
    input('date', 'تاريخ النشر المخطط', post?.date ?? date, 'type="date" min="1900-01-01" max="2200-12-31"'),
    input('time', 'وقت النشر المخطط', post?.time, 'type="time"'),
    input('attachment', 'رابط المرفق', post?.attachment, 'type="url" dir="ltr" maxlength="400" placeholder="https://"', 'field-span'),
  ].join(''), 'post', post?.id, { trigger });
  dialog.querySelector('form').dataset.project = project.id;
}

function showCampaignForm(campaign, trigger) {
  const project = activeProject();
  if (!project) return showProjectForm(null, trigger);
  openDialog(campaign ? 'تعديل الحملة' : 'إضافة حملة', [
    input('name', 'اسم الحملة', campaign?.name, 'required maxlength="100"', 'field-span'),
    input('goal', 'الهدف التسويقي', campaign?.goal, 'maxlength="160"'),
    input('audience', 'الجمهور المستهدف', campaign?.audience, 'maxlength="150"'),
    textarea('description', 'وصف الحملة', campaign?.description, 'maxlength="600"'),
    input('start', 'تاريخ البداية', campaign?.start, 'required type="date" min="1900-01-01" max="2200-12-31"'),
    input('end', 'تاريخ النهاية', campaign?.end, 'required type="date" min="1900-01-01" max="2200-12-31"'),
    select('status', 'حالة الحملة', campaign?.status ?? 'planned', campaignStatuses),
    input('budget', 'الميزانية والعملة', campaign?.budget, 'maxlength="60" placeholder="مثل 200 USD"'),
  ].join(''), 'campaign', campaign?.id, { trigger });
  dialog.querySelector('form').dataset.project = project.id;
}

const entityNames = {
  project: { key: 'projects', name: 'المشروع', confirm: 'ستُحذف منشورات المشروع وحملاته أيضًا.' },
  post: { key: 'posts', name: 'المنشور', confirm: 'سيُزال المنشور من المحتوى والتقويم والتقارير.' },
  campaign: { key: 'campaigns', name: 'الحملة', confirm: 'تبقى المنشورات المرتبطة محفوظة بعد حذف الحملة.' },
};

function confirmDelete(type, entry, trigger) {
  const entity = entityNames[type];
  openDialog(`حذف ${entity.name}`,
    `<p class="field-span">هل تريد حذف «${safe(entry.name ?? entry.title)}»؟ ${entity.confirm}</p>`,
    `delete-${type}`, entry.id, { danger: true, trigger });
}

function formValues(form) {
  return Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
}

function showFormError(form, message) {
  const error = form.querySelector('.form-error');
  error.textContent = message;
  error.hidden = false;
}

function permittedUrl(value) {
  if (!value) return true;
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function dialogSave(form, type) {
  const values = formValues(form);
  if (!(values.title || values.name)) return showFormError(form, 'أدخل الاسم أو العنوان.');
  if ([values.website, values.social, values.attachment].some((url) => !permittedUrl(url))) {
    return showFormError(form, 'استخدم رابطًا يبدأ بـ https:// أو http://.');
  }
  if (type === 'post' && ((values.status === 'planned' || values.time) && !values.date)) {
    return showFormError(form, 'أضف تاريخ النشر لتحديد موعد المنشور.');
  }
  if (type === 'campaign' && values.end < values.start) {
    return showFormError(form, 'اختر تاريخ نهاية يوافق تاريخ البداية أو يأتي بعده.');
  }

  const identifier = form.dataset.id;
  const projectId = form.dataset.project;
  const { key, name } = entityNames[type];
  const entryId = identifier || newId();
  const saved = updateState((latest) => {
    const index = latest[key].findIndex(({ id }) => id === identifier);
    if (identifier && index < 0) return false;
    if (type !== 'project' && !latest.projects.some(({ id }) => id === projectId)) return false;
    if (type === 'post' && values.campaignId && !latest.campaigns.some((campaign) =>
      campaign.id === values.campaignId && campaign.projectId === projectId)) return false;

    const entry = { ...latest[key][index], ...values, id: entryId };
    if (type !== 'project') entry.projectId = projectId;

    if (index >= 0) latest[key][index] = entry;
    else latest[key].push(entry);
    if (type === 'project' && index < 0) latest.activeProjectId = entryId;
  }, `تم حفظ ${name}.`);

  dialog.close();
  if (saved && type === 'project' && !identifier) {
    assistant = defaultAssistant();
    go('projects');
  } else render();
}

function dialogDelete(form, type) {
  const id = form.dataset.id;
  const { key, name } = entityNames[type];
  const removingActiveProject = type === 'project' && id === state.activeProjectId;
  updateState((latest) => {
    if (!latest[key].some((entry) => entry.id === id)) return false;
    latest[key] = latest[key].filter((entry) => entry.id !== id);
    if (type === 'campaign') {
      for (const post of latest.posts) {
        if (post.campaignId === id) post.campaignId = '';
      }
    }
    if (type === 'project') {
      latest.posts = latest.posts.filter((post) => post.projectId !== id);
      latest.campaigns = latest.campaigns.filter((campaign) => campaign.projectId !== id);
      if (latest.activeProjectId === id) latest.activeProjectId = latest.projects[0]?.id ?? '';
    }
  }, `تم حذف ${name}.`);
  if (removingActiveProject) assistant = defaultAssistant();
  dialog.close();
  render();
}

function changeCalendarPeriod(direction, action) {
  if (calendarView === 'month') {
    selectedDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + direction, 1, 12);
  } else {
    selectedDate = offsetDate(selectedDate, (calendarView === 'week' ? 7 : 1) * direction);
  }
  render();
  main.querySelector(`[data-action="${action}"]`)?.focus();
}

function assistantFormValues(form) {
  const values = formValues(form ?? main.querySelector('form[data-form="assistant"]'));
  return {
    ...assistant,
    ...values,
    mode: values.mode || assistant.mode,
    platform: values.platform || assistant.platform,
    tone: values.tone || assistant.tone,
    prompt: values.prompt ?? assistant.prompt,
  };
}

function generateAssistant(form) {
  const project = activeProject();
  if (!project) return;
  const request = assistantFormValues(form);
  if (!request.prompt) {
    notify('أضف موضوعًا أو نصًا لتبدأ.');
    return;
  }
  assistant = { ...request, result: assistantSuggestion(request, project) };
  render();
  main.querySelector('[name="result"]')?.focus();
}

function assistantResult() {
  return (main.querySelector('[name="result"]')?.value ?? assistant.result).trim();
}

function assistantExample() {
  assistant = {
    ...assistantFormValues(),
    prompt: activeProject()?.isDemo ? 'طرق تحضير القهوة المختصة في المنزل' : 'التعريف بخدمة جديدة وشرح فائدتها للجمهور',
  };
  render();
  main.querySelector('[name="prompt"]')?.focus();
}

function saveAssistant() {
  const result = assistantResult();
  const project = activeProject();
  if (!result || !project) return;
  const values = assistantFormValues();
  const entry = {
    id: newId(),
    projectId: project.id,
    title: values.prompt.slice(0, 100) || 'مسودة من مساعد المحتوى',
    body: result.slice(0, 8000),
    platform: values.platform,
    status: 'draft',
    category: '', date: '', time: '', attachment: '', campaignId: '',
  };
  const saved = updateState((latest) => {
    if (!latest.projects.some(({ id }) => id === project.id)) return false;
    latest.posts.push(entry);
  }, 'تم حفظ المسودة في المحتوى.');
  if (saved) {
    filtersByView.posts = defaultFilters();
    go('posts');
  }
}

async function copyText(value) {
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    notify('تم نسخ النص.');
  } catch {
    notify('تعذر النسخ. يمكنك تحديد النص ونسخه يدويًا.');
  }
}

function saveSettings(form) {
  const { name, timezone } = formValues(form);
  try {
    workspaceToday(timezone);
  } catch {
    notify('اختر منطقة زمنية صالحة.');
    return;
  }
  updateState((latest) => { latest.settings = { name, timezone }; }, 'تم حفظ الإعدادات.');
  render();
}

const actions = {
  'new-project': (button) => showProjectForm(null, button),
  'edit-project': (button) => editEntry('project', button, showProjectForm),
  'select-project': (button) => projectSelected(button.dataset.id, { goToOverview: true }),
  'delete-project': (button) => requestDelete('project', button),
  'new-post': (button) => showPostForm(null, button, button.dataset.date),
  'edit-post': (button) => editEntry('post', button, showPostForm),
  'delete-post': (button) => requestDelete('post', button),
  'copy-post': (button) => copyText(findEntry('post', button.dataset.id)?.body),
  'new-campaign': (button) => showCampaignForm(null, button),
  'edit-campaign': (button) => editEntry('campaign', button, showCampaignForm),
  'delete-campaign': (button) => requestDelete('campaign', button),
  'previous-month': () => changeCalendarPeriod(-1, 'previous-month'),
  'next-month': () => changeCalendarPeriod(1, 'next-month'),
  'current-month': () => {
    selectedDate = today();
    render();
    main.querySelector('[data-action="current-month"]')?.focus();
  },
  'calendar-view': (button) => {
    if (!['month', 'week', 'day'].includes(button.dataset.id)) return;
    calendarView = button.dataset.id;
    render();
    main.querySelector(`[data-action="calendar-view"][data-id="${calendarView}"]`)?.focus();
  },
  'select-day': (button) => {
    const date = fromDateKey(button.dataset.date);
    if (!date) return;
    selectedDate = date;
    calendarView = 'day';
    render();
    main.querySelector('[data-action="calendar-view"][data-id="day"]')?.focus();
  },
  'assistant-example': assistantExample,
  'assistant-copy': () => copyText(assistantResult()),
  'assistant-save': saveAssistant,
  'close-dialog': () => dialog.close(),
  'clear-filters': () => { filtersByView[viewName()] = defaultFilters(); render(); },
};

function findEntry(type, identifier) {
  const { key } = entityNames[type];
  const available = type === 'project' ? state.projects : scopedItems(key);
  return available.find((entry) => entry.id === identifier);
}

function editEntry(type, button, open) {
  const entry = findEntry(type, button.dataset.id);
  if (entry) open(entry, button);
}

function requestDelete(type, button) {
  const entry = findEntry(type, button.dataset.id);
  if (entry) confirmDelete(type, entry, button);
}

function filterChanged(control) {
  const field = control.dataset.filter;
  const filters = currentFilters();
  if (!Object.hasOwn(filters, field) || filters[field] === control.value) return;
  filters[field] = control.value;
  const searchInput = control instanceof HTMLInputElement && control.type === 'search';
  const position = searchInput ? control.selectionStart : null;
  render();
  const replacement = main.querySelector(`[data-filter="${field}"]`);
  replacement?.focus();
  if (searchInput && position !== null) replacement?.setSelectionRange(position, position);
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  const action = actions[button?.dataset.action];
  if (typeof action !== 'function') return;
  event.preventDefault();
  action(button);
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  const type = form.dataset.form;
  if (!type) return;
  event.preventDefault();
  if (type === 'assistant') generateAssistant(form);
  else if (type === 'settings') saveSettings(form);
  else if (type.startsWith('delete-')) dialogDelete(form, type.slice(7));
  else if (type in entityNames) dialogSave(form, type);
});

main.addEventListener('change', (event) => {
  if (event.target.matches('[data-filter]')) filterChanged(event.target);
});

main.addEventListener('input', (event) => {
  if (event.target.matches('[data-filter="query"]') && !event.isComposing) filterChanged(event.target);
});

main.addEventListener('compositionend', (event) => {
  if (event.target.matches('[data-filter="query"]')) filterChanged(event.target);
});

skipLink?.addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});
projectSwitcher.addEventListener('change', () => projectSelected(projectSwitcher.value));
dialog.addEventListener('close', () => {
  if (dialogTrigger?.isConnected) dialogTrigger.focus();
  else {
    const heading = main.querySelector('h1');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }
});
window.addEventListener('hashchange', () => render({ focusMain: true }));
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY || !event.newValue || dialog.open) return;
  const previousProject = state.activeProjectId;
  reloadState();
  if (previousProject !== state.activeProjectId) assistant = defaultAssistant();
  render();
});

render();
if (storageMessage) notify(storageMessage);

return {  };
})();
