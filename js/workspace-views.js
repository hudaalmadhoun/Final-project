modules["workspace-views.js"] = (() => {
const { icon } = modules["icons.js"];
const { dateKey, offsetDate } = modules["workspace-data.js"];


const textMap = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const postStates = ['draft', 'planned', 'ready', 'published', 'cancelled'];
const campaignStates = ['planned', 'active', 'completed'];
const weekdays = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const counts = new Intl.NumberFormat('ar');
const dateShort = new Intl.DateTimeFormat('ar', { calendar: 'gregory', day: 'numeric', month: 'short' });
const dateFull = new Intl.DateTimeFormat('ar', { calendar: 'gregory', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const dateMonth = new Intl.DateTimeFormat('ar', { calendar: 'gregory', month: 'long', year: 'numeric' });

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => textMap[character]);
}

function dayLabel(value) {
  if (!value) return 'بلا موعد';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? 'بلا موعد' : dateShort.format(date);
}

function selected(option, value) {
  return option === value ? ' selected' : '';
}

function renderOptions(values, current, placeholder) {
  const empty = placeholder ? `<option value=""${selected('', current)}>${escape(placeholder)}</option>` : '';
  return empty + Object.entries(values).map(([value, label]) => `<option value="${escape(value)}"${selected(value, current)}>${escape(label)}</option>`).join('');
}

function statusPill(status, labels, allowed = postStates) {
  return `<span class="status-pill${allowed.includes(status) ? ` is-${status}` : ''}">${escape(labels[status] || 'غير محدد')}</span>`;
}

function action(label, name, symbol, options = {}) {
  const { id, date, variant = 'secondary', iconOnly = false } = options;
  return `<button class="btn btn-${variant}${iconOnly ? ' icon-button' : ''}" type="button" data-action="${name}"${id ? ` data-id="${escape(id)}"` : ''}${date ? ` data-date="${escape(date)}"` : ''}${iconOnly ? ` aria-label="${escape(label)}" title="${escape(label)}"` : ''}>${symbol ? icon(symbol, 17) : ''}${iconOnly ? '' : escape(label)}</button>`;
}

function heading(title, description, actions = '', kicker = '') {
  return `<header class="view-heading">
    <div>${kicker ? `<p class="view-kicker">${escape(kicker)}</p>` : ''}
      <h1 class="view-title" tabindex="-1">${escape(title)}</h1>
      <p class="view-description">${escape(description)}</p></div>
    ${actions ? `<div class="view-actions">${actions}</div>` : ''}
  </header>`;
}

function empty(title, text, symbol, control = '') {
  return `<div class="empty-state"><span class="entry-icon">${icon(symbol, 24)}</span>
    <h3>${escape(title)}</h3><p>${escape(text)}</p>${control}</div>`;
}

function noProject(title, description) {
  return heading(title, description) + `<div class="view-card">${empty('ابدأ بإضافة مشروع', 'يجمع كل مشروع محتواه وتقويمه وحملاته في مساحة واحدة.', 'folder', action('إضافة مشروع', 'new-project', 'plus', { variant: 'primary' }))}</div>`;
}

function cardHeading(title, subtitle, link = '') {
  return `<header class="card-heading"><div><h2 class="card-title">${escape(title)}</h2>${subtitle ? `<p class="card-description">${escape(subtitle)}</p>` : ''}</div>${link}</header>`;
}

function metric(label, value, symbol, note = '') {
  return `<article class="metric-card"><span class="metric-icon">${icon(symbol, 20)}</span>
    <p class="metric-label">${escape(label)}</p><strong class="metric-value">${counts.format(value)}</strong>
    ${note ? `<p class="metric-note">${escape(note)}</p>` : ''}</article>`;
}

function filters({ filters = {}, platforms, statuses }, options = {}) {
  const { query = 'ابحث بالعنوان…', platform = false, status = false } = options;
  return `<div class="view-filters" role="search" aria-label="البحث والتصفية">
    ${query ? `<label class="filter-search">${icon('search', 18)}<input type="search" data-filter="query" value="${escape(filters.query)}" aria-label="بحث" placeholder="${escape(query)}"></label>` : ''}
    ${platform ? `<label class="filter-select"><span class="sr-only">المنصة</span><select data-filter="platform">${renderOptions(platforms, filters.platform, 'كل المنصات')}</select></label>` : ''}
    ${status ? `<label class="filter-select"><span class="sr-only">الحالة</span><select data-filter="status">${renderOptions(statuses, filters.status, 'كل الحالات')}</select></label>` : ''}
  </div>`;
}

function queryMatches(query, ...values) {
  const normalized = (query || '').trim().toLowerCase();
  return !normalized || values.some(value => String(value ?? '').toLowerCase().includes(normalized));
}

function contentEntry(post, { platforms, statuses }) {
  return `<li class="entry-row">
    <span class="entry-icon">${icon('file', 18)}</span>
    <div class="entry-body"><button type="button" class="entry-title text-button" data-action="edit-post" data-id="${escape(post.id)}">${escape(post.title)}</button>
      <span class="entry-meta">${escape(platforms[post.platform] || 'منصة عامة')} · ${dayLabel(post.date)}${post.time && post.date ? ` · <span dir="ltr">${escape(post.time)}</span>` : ''}</span>
    </div>${statusPill(post.status, statuses)}
  </li>`;
}

function campaignEntry(campaign, labels) {
  return `<li class="entry-row">
    <span class="entry-icon">${icon('megaphone', 18)}</span>
    <div class="entry-body"><button type="button" class="entry-title text-button" data-action="edit-campaign" data-id="${escape(campaign.id)}">${escape(campaign.name)}</button>
      <span class="entry-meta">${escape(campaign.goal || 'حملة تسويقية')}</span></div>
    ${statusPill(campaign.status, labels, campaignStates)}
  </li>`;
}

function renderOverview(ctx) {
  const { project, posts, campaigns, campaignStatuses, today } = ctx;
  if (!project) return noProject('نظرة عامة', 'تابع نشاطك التسويقي من مكان واحد.');
  const drafts = posts.filter(post => post.status === 'draft').length;
  const planned = posts.filter(post => post.status === 'planned' || post.status === 'ready');
  const active = campaigns.filter(campaign => campaign.status === 'active');
  const todayKey = dateKey(today);
  const upcoming = planned.filter(post => post.date && post.date >= todayKey).sort((first, second) => `${first.date}${first.time || ''}`.localeCompare(`${second.date}${second.time || ''}`));
  return `${heading('نظرة عامة', `تابع المحتوى والتقويم والحملات في ${project.name}.`, action('منشور جديد', 'new-post', 'plus', { variant: 'primary' }))}
    <div class="metrics-grid">
      ${metric('المحتوى', posts.length, 'file', `${counts.format(drafts)} من المسودات`)}
      ${metric('المحتوى المخطط', planned.length, 'calendar', `${counts.format(upcoming.length)} بمواعيد قادمة`)}
      ${metric('الحملات النشطة', active.length, 'megaphone', `${counts.format(campaigns.length)} من الحملات إجمالًا`)}
    </div>
    <div class="view-columns overview-columns">
      <section class="view-card">${cardHeading('المحتوى القادم', 'المنشورات المخطط لها في الأيام المقبلة.', '<a class="card-link" href="#calendar">عرض التقويم</a>')}
        ${upcoming.length ? `<ul class="entry-list">${upcoming.slice(0, 5).map(post => contentEntry(post, ctx)).join('')}</ul>` : empty('تقويمك مفتوح', 'حدّد موعدًا لمنشور ليظهر هنا.', 'calendar', action('إضافة منشور', 'new-post', 'plus'))}</section>
      <section class="view-card">${cardHeading('الحملات النشطة', 'الحملات التي تعمل عليها الآن.', '<a class="card-link" href="#campaigns">عرض الحملات</a>')}
        ${active.length ? `<ul class="entry-list">${active.slice(0, 4).map(campaign => campaignEntry(campaign, campaignStatuses)).join('')}</ul>` : empty('لا حملات نشطة', 'أنشئ حملة لتنظيم محتواك حول هدف واحد.', 'megaphone')}</section>
    </div>`;
}

function safeWebsite(value) {
  try {
    if (!value) return '';
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function projectCard(project, ctx, index) {
  const active = ctx.project?.id === project.id;
  const stats = ctx.projectStats?.[project.id] || {};
  const initial = Array.from(project.name || 'م')[0];
  const website = safeWebsite(project.website);
  return `<article class="project-card${active ? ' is-current' : ''}">
    <header class="card-heading"><span class="project-symbol tone-${index % 3}" aria-hidden="true">${escape(initial)}</span>
      ${active ? '<span class="status-pill is-active">المشروع النشط</span>' : ''}</header>
    <h2 class="card-title">${escape(project.name)}</h2>
    ${project.type ? `<p class="entry-meta">${escape(project.type)}</p>` : ''}
    ${project.description ? `<p class="card-description">${escape(project.description)}</p>` : ''}
    ${project.audience ? `<p class="entry-meta"><strong>الجمهور</strong> · ${escape(project.audience)}</p>` : ''}
    ${project.offerings ? `<p class="entry-meta"><strong>المنتجات والخدمات</strong> · ${escape(project.offerings)}</p>` : ''}
    <div class="project-counts"><span>${icon('file', 15)} ${counts.format(stats.posts || 0)} منشور</span><span>${icon('megaphone', 15)} ${counts.format(stats.campaigns || 0)} حملة</span>
      ${website ? `<a href="${escape(website)}" class="card-link" target="_blank" rel="noopener noreferrer">الموقع</a>` : ''}</div>
    <div class="card-actions">${active ? '<a class="btn btn-secondary" href="#overview">فتح لوحة المشروع</a>' : action('فتح المشروع', 'select-project', '', { id: project.id })}
      ${action('تعديل المشروع', 'edit-project', 'edit', { id: project.id, iconOnly: true })}${action('حذف المشروع', 'delete-project', 'trash', { id: project.id, iconOnly: true })}</div>
  </article>`;
}

function renderProjects(ctx) {
  const query = ctx.filters?.query;
  const projects = ctx.projects.filter(project => queryMatches(query, project.name, project.type, project.description, project.audience));
  return `${heading('المشاريع', 'نظّم كل نشاط تجاري في مساحة عمل مستقلة.', action('إضافة مشروع', 'new-project', 'plus', { variant: 'primary' }))}
    ${ctx.projects.length ? filters(ctx, { query: 'ابحث عن مشروع…' }) : ''}
    ${projects.length ? `<div class="project-grid">${projects.map((project, index) => projectCard(project, ctx, index)).join('')}</div>` : `<div class="view-card">${ctx.projects.length ? empty('لم نجد مشاريع مطابقة', 'جرّب البحث باسم المشروع أو نوع نشاطه.', 'search', action('مسح البحث', 'clear-filters')) : empty('مساحتك جاهزة', 'أنشئ مشروعك الأول وابدأ بتنظيم محتواه وحملاته.', 'folder', action('إضافة مشروع', 'new-project', 'plus', { variant: 'primary' }))}</div>`}`;
}

function postRow(post, { campaigns, platforms, statuses }) {
  const campaign = campaigns.find(item => item.id === post.campaignId);
  return `<tr>
    <th scope="row"><button type="button" class="entry-title text-button" data-action="edit-post" data-id="${escape(post.id)}">${escape(post.title)}</button>${post.category ? `<span class="entry-meta">${escape(post.category)}</span>` : ''}</th>
    <td>${escape(platforms[post.platform] || 'منصة عامة')}</td>
    <td>${dayLabel(post.date)}${post.time && post.date ? ` <span dir="ltr">${escape(post.time)}</span>` : ''}</td>
    <td>${campaign ? escape(campaign.name) : '—'}</td>
    <td>${statusPill(post.status, statuses)}</td>
    <td><div class="card-actions">${action('نسخ نص المنشور', 'copy-post', 'copy', { id: post.id, iconOnly: true })}${action('تعديل المنشور', 'edit-post', 'edit', { id: post.id, iconOnly: true })}${action('حذف المنشور', 'delete-post', 'trash', { id: post.id, iconOnly: true })}</div></td>
  </tr>`;
}

function renderPosts(ctx) {
  const description = 'اكتب المسودات، وحدّد مواعيد النشر، وتابع حالة كل منشور.';
  if (!ctx.project) return noProject('المنشورات', description);
  const posts = [...ctx.filteredPosts].reverse();
  return `${heading('المنشورات', description, action('منشور جديد', 'new-post', 'plus', { variant: 'primary' }))}
    ${filters(ctx, { platform: true, status: true })}
    <section class="view-card table-card" aria-label="قائمة المنشورات">
      ${posts.length ? `<div class="table-scroll" tabindex="0"><table class="data-table"><thead><tr><th scope="col">المنشور</th><th scope="col">المنصة</th><th scope="col">الموعد</th><th scope="col">الحملة</th><th scope="col">الحالة</th><th scope="col">إجراءات</th></tr></thead>
        <tbody>${posts.map(post => postRow(post, ctx)).join('')}</tbody></table></div>` : ctx.posts.length ? empty('لا منشورات مطابقة', 'غيّر البحث أو خيارات التصفية.', 'search', action('مسح التصفية', 'clear-filters')) : empty('أنشئ منشورك الأول', 'يمكنك حفظ مسودّة الآن وإضافة موعد النشر لاحقًا.', 'file', action('إضافة منشور', 'new-post', 'plus', { variant: 'primary' }))}
    </section>`;
}

function calendarEvent(post, ctx) {
  const label = `${post.title}، ${ctx.platforms[post.platform] || 'منصة عامة'}، ${ctx.statuses[post.status] || 'غير محدد'}`;
  return `<button type="button" class="calendar-event${postStates.includes(post.status) ? ` is-${post.status}` : ''}" data-action="edit-post" data-id="${escape(post.id)}" aria-label="${escape(label)}" title="${escape(label)}">${escape(post.title)}</button>`;
}

function calendarCell(date, eventList, month, mode, ctx) {
  const key = dateKey(date);
  const outside = mode === 'month' && date.getMonth() !== month.getMonth();
  const today = key === dateKey(ctx.today);
  const label = dateFull.format(date);
  const max = mode === 'month' ? 2 : eventList.length;
  return `<div class="calendar-cell${outside ? ' is-outside' : ''}${today ? ' is-today' : ''}">
    <div class="calendar-cell-header"><button class="calendar-day text-button" type="button" data-action="select-day" data-date="${key}" aria-label="عرض ${escape(label)}"${today ? ' aria-current="date"' : ''}>${counts.format(date.getDate())}</button>
      ${action(`إضافة منشور في ${label}`, 'new-post', 'plus', { date: key, iconOnly: true })}</div>
    <div class="calendar-events">${eventList.slice(0, max).map(post => calendarEvent(post, ctx)).join('')}
      ${eventList.length > max ? `<button class="calendar-overflow text-button" type="button" data-action="select-day" data-date="${key}">+${counts.format(eventList.length - max)} أخرى</button>` : ''}</div>
  </div>`;
}

function renderCalendar(ctx) {
  const description = 'اعرض جدول المحتوى وأضف منشورات في الأيام التي تختارها.';
  if (!ctx.project) return noProject('تقويم المحتوى', description);
  const mode = ctx.calendarView || 'month';
  const month = ctx.month || new Date();
  const selectedDate = ctx.selectedDate || month;
  const monthFirst = new Date(month.getFullYear(), month.getMonth(), 1);
  const monthLast = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const monthStart = offsetDate(monthFirst, -monthFirst.getDay());
  const weekStart = offsetDate(selectedDate, -selectedDate.getDay());
  const visibleStart = mode === 'month' ? monthStart : weekStart;
  const visibleDays = mode === 'month' ? Math.ceil((monthFirst.getDay() + monthLast.getDate()) / 7) * 7 : 7;
  const period = mode === 'month' ? dateMonth.format(month) : mode === 'week' ? dateShort.formatRange(weekStart, offsetDate(weekStart, 6)) : dateFull.format(selectedDate);
  const byDate = new Map();
  ctx.filteredPosts.filter(post => post.date).sort((first, second) => (first.time || '').localeCompare(second.time || '')).forEach(post => {
    const key = String(post.date).slice(0, 10);
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key).push(post);
  });
  const dayPosts = byDate.get(dateKey(selectedDate)) || [];
  const unit = { month: 'الشهر', week: 'الأسبوع', day: 'اليوم' }[mode];
  return `${heading('تقويم المحتوى', description, action('منشور جديد', 'new-post', 'plus', { variant: 'primary' }))}
    ${filters(ctx, { query: false, platform: true, status: true })}
    <section class="view-card calendar-card" aria-label="تقويم المحتوى">
      <header class="card-heading calendar-toolbar"><h2 class="card-title" aria-live="polite">${escape(period)}</h2>
        <div class="card-actions calendar-controls"><div class="calendar-modes" role="group" aria-label="طريقة عرض التقويم">
          ${Object.entries({ month: 'شهر', week: 'أسبوع', day: 'يوم' }).map(([value, label]) => `<button class="btn btn-secondary${mode === value ? ' is-selected' : ''}" type="button" data-action="calendar-view" data-id="${value}" aria-pressed="${mode === value}">${label}</button>`).join('')}
        </div>${action(`${unit} السابق`, 'previous-month', 'chevron-right', { iconOnly: true })}${action('اليوم', 'current-month')}${action(`${unit} التالي`, 'next-month', 'chevron-left', { iconOnly: true })}</div>
      </header>
      ${mode === 'day' ? `<div class="calendar-agenda">${dayPosts.length ? `<ul class="entry-list">${dayPosts.map(post => contentEntry(post, ctx)).join('')}</ul>` : empty('لا منشورات في هذا اليوم', 'أضف منشورًا إلى التقويم وحدد وقت النشر.', 'calendar', action('إضافة منشور', 'new-post', 'plus', { date: dateKey(selectedDate) }))}</div>` : `<div class="calendar-grid${mode === 'week' ? ' is-week' : ''}">
        ${weekdays.map(day => `<div class="calendar-head">${day}</div>`).join('')}
        ${Array.from({ length: visibleDays }, (_, index) => {
          const date = offsetDate(visibleStart, index);
          return calendarCell(date, byDate.get(dateKey(date)) || [], month, mode, ctx);
        }).join('')}</div>`}
    </section>`;
}

function campaignCard(campaign, ctx) {
  const linked = ctx.posts.filter(post => post.campaignId === campaign.id);
  const published = linked.filter(post => post.status === 'published').length;
  return `<article class="project-card campaign-card">
    <header class="card-heading"><span class="metric-icon">${icon('megaphone', 20)}</span>${statusPill(campaign.status, ctx.campaignStatuses, campaignStates)}</header>
    <h2 class="card-title">${escape(campaign.name)}</h2>
    ${campaign.description ? `<p class="card-description">${escape(campaign.description)}</p>` : ''}
    <dl class="campaign-details">
      ${campaign.goal ? `<div><dt>الهدف</dt><dd>${escape(campaign.goal)}</dd></div>` : ''}
      ${campaign.audience ? `<div><dt>الجمهور</dt><dd>${escape(campaign.audience)}</dd></div>` : ''}
      <div><dt>المدة</dt><dd>${campaign.start ? dayLabel(campaign.start) : 'بداية مفتوحة'} · ${campaign.end ? dayLabel(campaign.end) : 'نهاية مفتوحة'}</dd></div>
      ${campaign.budget ? `<div><dt>الميزانية المخططة</dt><dd>${escape(campaign.budget)}</dd></div>` : ''}
    </dl>
    <p class="entry-meta">${counts.format(published)} منشور من ${counts.format(linked.length)} في الحملة</p>
    <div class="card-actions">${action('تعديل الحملة', 'edit-campaign', 'edit', { id: campaign.id })}${action('حذف الحملة', 'delete-campaign', 'trash', { id: campaign.id, iconOnly: true })}</div>
  </article>`;
}

function renderCampaigns(ctx) {
  const description = 'حدّد أهداف حملاتك ومدتها ونظّم المنشورات المرتبطة بها.';
  if (!ctx.project) return noProject('الحملات', description);
  const { query, status } = ctx.filters || {};
  const campaigns = ctx.campaigns.filter(campaign => queryMatches(query, campaign.name, campaign.goal) && (!status || status === campaign.status));
  return `${heading('الحملات', description, action('حملة جديدة', 'new-campaign', 'plus', { variant: 'primary' }))}
    ${filters({ ...ctx, statuses: ctx.campaignStatuses }, { query: 'ابحث عن حملة…', status: true })}
    ${campaigns.length ? `<div class="project-grid">${campaigns.map(campaign => campaignCard(campaign, ctx)).join('')}</div>` : `<div class="view-card">${ctx.campaigns.length ? empty('لا حملات مطابقة', 'غيّر البحث أو خيارات التصفية.', 'search', action('مسح التصفية', 'clear-filters')) : empty('خطّط لحملتك الأولى', 'حدّد الهدف والتواريخ واربط المنشورات بالحملة.', 'megaphone', action('إضافة حملة', 'new-campaign', 'plus', { variant: 'primary' }))}</div>`}`;
}

function breakdown(items, groupBy, labels, order = Object.keys(labels)) {
  return order.map(value => [labels[value], items.filter(item => item[groupBy] === value).length]);
}

function chartRows(rows) {
  const max = Math.max(1, ...rows.map(([, count]) => count));
  return `<ul class="chart-list">${rows.map(([label, count]) => `<li class="chart-row"><div class="chart-label"><span>${escape(label)}</span><strong>${counts.format(count)}</strong></div><div class="chart-track" aria-hidden="true"><span class="chart-fill" style="--bar-width:${(count / max) * 100}%"></span></div></li>`).join('')}</ul>`;
}

function renderAnalytics(ctx) {
  const { project, posts, campaigns, statuses, platforms, today, isDemo } = ctx;
  const description = 'تابع حجم العمل التسويقي عبر سجلات المحتوى والحملات.';
  if (!project) return noProject('التقارير', description);
  const now = today || new Date();
  const recentMonths = Array.from({ length: 6 }, (_, index) => new Date(now.getFullYear(), now.getMonth() + index - 5, 1));
  const postsByMonth = recentMonths.map(date => [dateMonth.format(date), posts.filter(post => post.date && post.date.startsWith(dateKey(date).slice(0, 7))).length]);
  return `${heading('التقارير', description)}
    <p class="view-notice">${icon('info', 18)} <span>${isDemo ? 'هذه الأرقام من سجلات المشروع التجريبي. ' : ''}تعرض التقارير نشاطك داخل مساحة العمل. بيانات المشاهدات والتفاعل الخارجي غير متاحة هنا.</span></p>
    <div class="metrics-grid">
      ${metric('إجمالي المنشورات', posts.length, 'file')}
      ${metric('المنشورات المنشورة', posts.filter(post => post.status === 'published').length, 'check')}
      ${metric('إجمالي الحملات', campaigns.length, 'megaphone', `${counts.format(campaigns.filter(campaign => campaign.status === 'active').length)} نشطة`)}
    </div>
    <div class="view-columns">
      <section class="view-card">${cardHeading('حالات المنشورات', 'توزيع المحتوى بحسب المرحلة.')}${chartRows(breakdown(posts, 'status', statuses))}</section>
      <section class="view-card">${cardHeading('المنشورات بحسب المنصة', 'توزيع المنشورات على قنواتك.')}${chartRows(breakdown(posts, 'platform', platforms))}</section>
      <section class="view-card">${cardHeading('المحتوى بحسب الشهر', 'عدد المنشورات التي تحمل تاريخ نشر خلال آخر ستة أشهر.')}${chartRows(postsByMonth)}</section>
    </div>`;
}

function renderAssistant(ctx) {
  const { project, platforms, assistant = {} } = ctx;
  const description = 'ولّد مسودة قابلة للتعديل باستخدام قوالب تسويقية ومعلومات مشروعك.';
  if (!project) return noProject('مساعد المحتوى', description);
  const { mode, platform, tone, prompt, result } = assistant;
  return `${heading('مساعد المحتوى', description, '', project.name)}
    <div class="view-columns assistant-layout">
      <section class="view-card">${cardHeading('ماذا تريد أن تكتب؟', 'اختر نوع المحتوى وأضف تفاصيل المنتج أو الرسالة.')}
        <form class="view-form" data-form="assistant">
          <label class="field">نوع المساعدة<select name="mode">${renderOptions({ ideas: 'أفكار محتوى', draft: 'مسودة منشور', rewrite: 'إعادة صياغة', plan: 'خطة محتوى أسبوعية' }, mode || 'ideas')}</select></label>
          <div class="form-pair"><label class="field">المنصة<select name="platform">${renderOptions(platforms, platform || Object.keys(platforms)[0])}</select></label>
          <label class="field">النبرة<select name="tone">${renderOptions({ friendly: 'ودية', professional: 'مهنية', concise: 'مباشرة' }, tone || 'friendly')}</select></label></div>
          <label class="field">تفاصيل المحتوى<textarea name="prompt" rows="5" maxlength="1500" placeholder="مثال: إطلاق تشكيلة جديدة من القهوة المختصة في عطلة نهاية الأسبوع" required>${escape(prompt)}</textarea></label>
          <div class="card-actions"><button class="btn btn-primary" type="submit">${icon('sparkles', 18)}ولّد اقتراحًا</button>${action('جرّب مثالًا', 'assistant-example')}</div>
        </form>
      </section>
      <section class="view-card assistant-result">${cardHeading('الاقتراح', result ? 'راجع النص وعدّله قبل حفظه.' : 'تظهر هنا المسودة لتعديلها وحفظها.')}
        ${result ? `<label class="field"><span class="sr-only">النص المقترح</span><textarea name="result" rows="11" maxlength="8000">${escape(result)}</textarea></label>
          <div class="card-actions">${action('حفظ كمسودة', 'assistant-save', 'bookmark', { variant: 'primary' })}${action('نسخ النص', 'assistant-copy', 'copy')}</div>` : `<div class="empty-state">
            <img class="workspace-guide" src="assets/marketpilot-mirsal-draft.webp" alt="" decoding="async">
            <h3>ابدأ مع مِرسال</h3><p>قدّم فكرة عن منتجك أو الهدف من المنشور.</p></div>`}</section>
    </div>`;
}

function renderSettings(ctx) {
  const { settings, project } = ctx;
  const timezones = {
    'Asia/Hebron': 'فلسطين · الخليل',
    'Asia/Gaza': 'فلسطين · غزة',
    'Asia/Riyadh': 'السعودية · الرياض',
    'Asia/Dubai': 'الإمارات · دبي',
    'Africa/Cairo': 'مصر · القاهرة',
    'Europe/Istanbul': 'تركيا · إسطنبول',
    'Europe/London': 'المملكة المتحدة · لندن',
    'UTC': 'التوقيت العالمي UTC',
  };
  if (settings.timezone && !Object.hasOwn(timezones, settings.timezone)) timezones[settings.timezone] = settings.timezone;
  return `${heading('الإعدادات', 'خصّص اسم العرض والمنطقة الزمنية لمساحة العمل.')}
    <div class="view-columns">
      <section class="view-card">${cardHeading('الملف الشخصي', 'تُحفظ تفضيلات هذه النسخة في متصفحك.')}
        <form class="view-form" data-form="settings">
          <label class="field">اسم العرض<input name="name" type="text" value="${escape(settings.name)}" maxlength="80" autocomplete="nickname"></label>
          <label class="field">المنطقة الزمنية<select name="timezone">${renderOptions(timezones, settings.timezone || 'Asia/Hebron')}</select></label>
          <div class="card-actions"><button type="submit" class="btn btn-primary">حفظ التغييرات</button></div>
        </form></section>
      <section class="view-card">${cardHeading('المشروع النشط', project?.name || 'أضف مشروعًا لبدء العمل.')}
        ${project ? action('تعديل معلومات المشروع', 'edit-project', 'edit', { id: project.id }) : action('إضافة مشروع', 'new-project', 'plus')}</section>
    </div>`;
}

return { renderOverview, renderProjects, renderPosts, renderCalendar, renderCampaigns, renderAnalytics, renderAssistant, renderSettings };
})();
