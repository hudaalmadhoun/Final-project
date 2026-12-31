modules["workspace-data.js"] = (() => {

const STORAGE_KEY = 'marketpilot.workspace.v1';

const platforms = {
  instagram: 'إنستغرام',
  facebook: 'فيسبوك',
  tiktok: 'تيك توك',
  linkedin: 'لينكدإن',
  x: 'إكس',
  youtube: 'يوتيوب',
};

const statuses = {
  draft: 'مسودة',
  planned: 'مخطط له',
  ready: 'جاهز',
  published: 'منشور',
  cancelled: 'ملغى',
};

const campaignStatuses = {
  planned: 'مخطط لها',
  active: 'نشطة',
  completed: 'مكتملة',
};

const defaultTimezone = 'Asia/Hebron';

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function fromDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return null;
  const [year, month, day] = value.split('-').map(Number);
  const result = new Date(year, month - 1, day, 12);
  return dateKey(result) === value ? result : null;
}

function workspaceToday(timeZone = defaultTimezone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone,
  }).formatToParts();
  const find = (type) => parts.find((part) => part.type === type)?.value;
  return fromDateKey([find('year'), find('month'), find('day')].join('-'));
}

function offsetDate(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

function initialState(today = workspaceToday()) {
  const day = (offset) => dateKey(offsetDate(today, offset));
  const projectId = 'madar-demo';
  const campaignId = 'winter-demo';

  return {
    activeProjectId: projectId,
    settings: { name: '', timezone: defaultTimezone },
    projects: [{
      id: projectId,
      name: 'محمصة مدار',
      type: 'قهوة مختصة',
      audience: 'محبّو القهوة والتحضير المنزلي',
      description: 'محمصة صغيرة تقدم حبوب قهوة مختصة وأدوات للتحضير في المنزل.',
      offerings: 'حبوب موسمية، أدوات تحضير، وباقات تذوق',
      website: '',
      social: '',
      isDemo: true,
    }],
    campaigns: [{
      id: campaignId,
      projectId,
      name: 'نكهات الشتاء',
      goal: 'التعريف بالتشكيلة الموسمية',
      start: day(-5),
      end: day(15),
      status: 'active',
      audience: 'متابعو المحمصة وعشّاق القهوة المختصة',
      description: 'سلسلة عن وصفات الشتاء وطرق تحضير التشكيلة الموسمية.',
      budget: '',
    }, {
      id: 'guide-demo',
      projectId,
      name: 'دليل التحضير المنزلي',
      goal: 'التعريف بطرق التحضير السهلة',
      start: day(9),
      end: day(25),
      status: 'planned',
      audience: 'المبتدئون في القهوة المختصة',
      description: 'محتوى قصير يشرح إعداد وصفة قهوة في المنزل بأدوات بسيطة.',
      budget: '',
    }],
    posts: [
      ['وصفة قهوة الشتاء', 'أضف رشة قرفة بعد التحضير وشاركنا طريقتك المفضلة لقهوة الشتاء.', 'instagram', 'ready', 1, '10:00', 'تعليمي', campaignId],
      ['اختيار الطحن المناسب', 'ابدأ بطحن متوسط واضبطه حسب زمن التحضير والطعم الذي تفضّله.', 'tiktok', 'planned', 3, '18:00', 'تعليمي', 'guide-demo'],
      ['من الحبة إلى الفنجان', 'لقطات قصيرة من مراحل التحميص، من وزن الدفعة إلى التعبئة.', 'instagram', 'planned', 5, '16:30', 'كواليس', campaignId],
      ['تشكيلة الموسم', 'قدّم نكهات التشكيلة الموسمية وأرفق صورة لكل عبوة.', 'facebook', 'draft', null, '', 'منتج', campaignId],
      ['عدة التحضير الأولى', 'ثلاث أدوات أساسية لتحضير قهوة مختصة في البيت.', 'instagram', 'draft', null, '', 'تعليمي', 'guide-demo'],
      ['لماذا نحمّص على دفعات صغيرة؟', 'شارك خطوات تضمن تحميصًا متسقًا، واربطها بتجربة القهوة في المنزل.', 'linkedin', 'draft', null, '', 'تعريفي', ''],
      ['روتين الصباح مع مدار', 'وصفة تحضير قصيرة: ١٥ غرامًا من القهوة و٢٥٠ مل من الماء.', 'instagram', 'published', -2, '09:30', 'تعليمي', campaignId],
      ['قهوة باردة في المنزل', 'ابدأ بثلج في كوب التقديم، ثم اسكب القهوة فوقه بعد التحضير.', 'tiktok', 'published', -6, '17:00', 'تعليمي', ''],
    ].map(([title, body, platform, status, offset, time, category, campaignId], index) => ({
      id: `sample-post-${index + 1}`,
      projectId, title, body, platform, status, time, category, campaignId,
      date: offset === null ? '' : day(offset),
      attachment: '',
    })),
  };
}

function readState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return null;

  const state = JSON.parse(raw);
  if (!Array.isArray(state?.projects) || !Array.isArray(state.posts) ||
      !Array.isArray(state.campaigns) || !state.settings) {
    throw new Error('Invalid workspace data');
  }

  const projectIds = new Set(state.projects.map((project) => project.id));
  state.posts = state.posts.filter((post) => projectIds.has(post.projectId));
  state.campaigns = state.campaigns.filter((campaign) => projectIds.has(campaign.projectId));
  if (!projectIds.has(state.activeProjectId)) {
    state.activeProjectId = state.projects[0]?.id ?? '';
  }

  return state;
}

function filterPosts(posts, { query = '', platform = '', status = '' } = {}) {
  const search = query.trim().toLocaleLowerCase('ar');
  return posts.filter((post) =>
    (!search || [post.title, post.body, post.category].some((value) =>
      String(value ?? '').toLocaleLowerCase('ar').includes(search))) &&
    (!platform || post.platform === platform) &&
    (!status || post.status === status));
}

function assistantSuggestion({ mode, platform, tone, prompt }, project) {
  const projectName = project.name;
  const focus = prompt.trim();
  const channel = platforms[platform] ?? 'المنصة المختارة';
  const audience = project.audience || 'جمهور المشروع';

  if (mode === 'ideas') {
    return [
      `١. «كيف نعمل في ${projectName}؟» صوّر خطوة من العمل توضح علاقتها بموضوع «${focus}».`,
      `٢. قدّم عن «${focus}» إجابة مختصرة عن سؤال يتكرر بين ${audience}.`,
      `٣. حوّل «${focus}» إلى مقارنة بين خيارين، واسأل المتابعين أيهما يفضّلون ولماذا.`,
      `٤. شارك تجربة مرتبطة بموضوع «${focus}» في منشور على ${channel}، مع دعوة للجمهور لمشاركة تجربته.`,
    ].join('\n\n');
  }

  if (mode === 'plan') {
    return [
      `خطة أسبوعية لـ ${projectName} على ${channel}`,
      `الأحد · عرّف بموضوع «${focus}» من خلال سؤال يهم ${audience}.`,
      `الثلاثاء · صوّر خطوة من عملك تشرح فيها طريقة تطبيق فكرة مرتبطة بالموضوع.`,
      'الخميس · شارك إجابة عن أكثر سؤال تكرر هذا الأسبوع.',
      'الأسبوع التالي · راجع الأسئلة والتعليقات لتختار منها فكرة المنشور التالي.',
    ].join('\n\n');
  }

  if (mode === 'rewrite') {
    const opening = tone === 'professional' ? 'من فريق' : 'أهلًا من';
    return `${opening} ${projectName}.\n\n${focus.replace(/\s+/g, ' ').replace(/\s+([،.!؟])/g, '$1')}\n\n${tone === 'professional' ? 'تواصلوا معنا للاستفسار.' : 'ما السؤال الذي تحبّون أن نجيب عنه؟'}`;
  }

  const opening = {
    friendly: `من ${projectName}، دعونا نحكي عن ${focus}.`,
    professional: `في ${projectName}، نشارككم اليوم تفاصيل ${focus}.`,
    concise: `${focus} مع ${projectName}.`,
  }[tone] ?? `من ${projectName}، دعونا نحكي عن ${focus}.`;
  const body = project.offerings
    ? `إذا كنتم تستكشفون خياراتكم، تعرّفوا على ما نقدّمه: ${project.offerings}.`
    : 'هل مررتم بتجربة مشابهة؟ يهمنا أن نعرف ما استفدتم منه وما بقي لديكم من أسئلة.';
  const ending = ['tiktok', 'youtube'].includes(platform)
    ? 'اكتبوا سؤالكم في التعليقات لنتناوله في الفيديو القادم.'
    : 'احفظوا المنشور للرجوع إليه، وشاركونا أسئلتكم في التعليقات.';
  return [opening, body, ending].join('\n\n');
}

return { STORAGE_KEY, platforms, statuses, campaignStatuses, defaultTimezone, dateKey, fromDateKey, workspaceToday, offsetDate, initialState, readState, filterPosts, assistantSuggestion };
})();
