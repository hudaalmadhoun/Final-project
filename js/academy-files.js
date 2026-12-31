modules["academy-files.js"] = (() => {

const databaseName = 'marketpilot-academy-files';
const assetsStore = 'assets';
const settingsStore = 'settings';
const selectionKey = 'primary';
const maximumFiles = 8;
const maximumSize = 25 * 1024 * 1024;
const textPreviewLimit = 16 * 1024;
const practiceName = 'نموذج بدّل كتاب.txt';
const practiceText = 'بدّل كتاب. خلّي القصة تكمل مع قارئ جديد.\nأحضر كتابًا صالحًا للتبادل إلى ركن المبادرة واختر كتابًا آخر.';

const formats = {
  jpg: ['image', 'image/jpeg'],
  jpeg: ['image', 'image/jpeg'],
  png: ['image', 'image/png'],
  webp: ['image', 'image/webp'],
  gif: ['image', 'image/gif'],
  mp4: ['video', 'video/mp4'],
  webm: ['video', 'video/webm'],
  mp3: ['audio', 'audio/mpeg'],
  wav: ['audio', 'audio/wav'],
  m4a: ['audio', 'audio/mp4'],
  ogg: ['audio', 'audio/ogg'],
  txt: ['text', 'text/plain'],
  pdf: ['pdf', 'application/pdf'],
};
const acceptedExtensions = Object.keys(formats).map(extension => `.${extension}`).join(',');
const kindNames = { image: 'صورة', video: 'فيديو', audio: 'صوت', text: 'نص', pdf: 'مستند PDF' };
const numberFormat = new Intl.NumberFormat('ar', { maximumFractionDigits: 1 });
let database;

function openDatabase() {
  if (database) return database;
  database = new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const connection = request.result;
      connection.createObjectStore(assetsStore, { keyPath: 'id' });
      connection.createObjectStore(settingsStore);
    };
    request.onsuccess = () => {
      const connection = request.result;
      connection.onversionchange = () => {
        connection.close();
        database = undefined;
      };
      resolve(connection);
    };
    request.onerror = () => reject(request.error);
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

async function readAssets() {
  const connection = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction([assetsStore, settingsStore]);
    const all = transaction.objectStore(assetsStore).getAll();
    const selected = transaction.objectStore(settingsStore).get(selectionKey);
    transaction.oncomplete = () => {
      const assets = all.result.sort((first, second) => second.createdAt - first.createdAt);
      const selectedId = assets.some(asset => asset.id === selected.result) ? selected.result : null;
      resolve({ assets, selectedId });
    };
    transaction.onabort = () => reject(transaction.error);
  });
}

async function getFileSummary() {
  const { assets, selectedId } = await readAssets();
  return { count: assets.length, selectedId };
}

async function getAsset(id) {
  if (!id) return null;
  const connection = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction(assetsStore);
    const request = transaction.objectStore(assetsStore).get(id);
    transaction.oncomplete = () => resolve(request.result || null);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function getSelectedAsset() {
  const { assets, selectedId } = await readAssets();
  return assets.find(asset => asset.id === selectedId) || null;
}

function hasSignature(extension, bytes) {
  const segment = (start, end) => String.fromCharCode(...bytes.subarray(start, end));
  switch (extension) {
    case 'jpg':
    case 'jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'png':
      return bytes[0] === 0x89 && segment(1, 4) === 'PNG' && bytes[4] === 0x0d && bytes[5] === 0x0a;
    case 'webp':
      return segment(0, 4) === 'RIFF' && segment(8, 12) === 'WEBP';
    case 'gif':
      return ['GIF87a', 'GIF89a'].includes(segment(0, 6));
    case 'mp4':
    case 'm4a':
      return segment(4, 8) === 'ftyp';
    case 'webm':
      return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    case 'mp3':
      return segment(0, 3) === 'ID3' || bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    case 'wav':
      return segment(0, 4) === 'RIFF' && segment(8, 12) === 'WAVE';
    case 'ogg':
      return segment(0, 4) === 'OggS';
    case 'pdf':
      return segment(0, 5) === '%PDF-';
    case 'txt':
      return bytes.every(byte => byte >= 32 || [9, 10, 13].includes(byte));
    default:
      return false;
  }
}

async function prepareFile(file) {
  const extension = file.name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  const format = Object.hasOwn(formats, extension) && formats[extension];
  if (!format) throw new Error('نوع الملف غير مدعوم');
  if (!file.size) throw new Error('الملف فارغ');
  if (file.size > maximumSize) throw new Error('حجم الملف أكبر من ٢٥ ميغابايت');

  const [kind, type] = format;
  if (file.type && file.type !== 'application/octet-stream') {
    const categoryMatches = kind === 'text' || kind === 'pdf' ? file.type === type
      : file.type.startsWith(`${kind}/`) || extension === 'ogg' && file.type === 'application/ogg';
    if (!categoryMatches) throw new Error('نوع الملف لا يطابق امتداده');
  }
  const header = new Uint8Array(await file.slice(0, kind === 'text' ? 1024 : 16).arrayBuffer());
  if (!hasSignature(extension, header)) throw new Error('تعذرت قراءة هذا الملف بالصيغة المختارة');

  return {
    id: crypto.randomUUID(),
    name: file.name,
    kind,
    type,
    size: file.size,
    createdAt: Date.now(),
    description: '',
    credit: '',
    file: file.slice(0, file.size, type),
  };
}

async function writeAssets(mutate) {
  const connection = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = connection.transaction([assetsStore, settingsStore], 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    mutate(transaction.objectStore(assetsStore), transaction.objectStore(settingsStore));
  });
}

async function addAssets(files) {
  const results = await Promise.allSettled(files.map(prepareFile));
  const valid = [];
  const problems = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') valid.push(result.value);
    else problems.push(`${files[index].name} (${result.reason.message})`);
  });
  let stored = [];
  if (valid.length) {
    await writeAssets(store => {
      const request = store.count();
      request.onsuccess = () => {
        const capacity = Math.max(0, maximumFiles - request.result);
        stored = valid.slice(0, capacity);
        stored.forEach(asset => store.add(asset));
        if (valid.length > capacity) problems.push('وصلت إلى حد ثمانية ملفات');
      };
    });
  }
  return { stored, problems };
}

function updateAsset(id, changes, makePrimary = false) {
  return writeAssets((store, settings) => {
    const request = store.get(id);
    request.onsuccess = () => {
      if (!request.result) return;
      store.put({ ...request.result, ...changes });
      if (makePrimary) settings.put(id, selectionKey);
    };
  });
}

function removeAsset(id) {
  return writeAssets((store, settings) => {
    const selected = settings.get(selectionKey);
    selected.onsuccess = () => {
      if (selected.result === id) settings.delete(selectionKey);
      store.delete(id);
    };
  });
}

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function button(label, variant, onClick) {
  const element = node('button', `btn btn-${variant}`, label);
  element.type = 'button';
  if (onClick) element.addEventListener('click', onClick);
  return element;
}

function formatSize(bytes) {
  const base = 1024;
  return bytes >= base * base ? `${numberFormat.format(bytes / (base * base))} م.ب`
    : `${numberFormat.format(Math.max(1, bytes / base))} ك.ب`;
}

function downloadLink(asset, url, label = 'تنزيل الملف') {
  const link = node('a', 'btn btn-secondary', label);
  link.href = url;
  link.download = asset.name;
  return link;
}

// Keep rendering and object URL lifetime together for the studio and publication preview.
function createAssetPreview(asset) {
  const element = node('figure', 'file-figure');
  const urls = [];
  let disposed = false;
  const dispose = () => {
    disposed = true;
    urls.forEach(url => URL.revokeObjectURL(url));
  };
  if (!asset?.file) {
    element.append(node('p', 'file-empty', 'الملف غير متاح في هذا المتصفح.'));
    return { element, dispose };
  }

  if (asset.kind === 'text') {
    const preview = node('pre', 'file-text-preview', 'جارٍ قراءة النص…');
    preview.dir = 'auto';
    element.append(preview);
    asset.file.slice(0, textPreviewLimit).text().then(content => {
      if (!disposed) preview.textContent = content;
    }).catch(() => {
      if (!disposed) preview.textContent = 'تعذرت معاينة النص. يمكنك تنزيله وفتحه على جهازك.';
    });
    if (asset.size > textPreviewLimit) element.append(node('p', 'file-format-note', 'المعاينة تعرض بداية الملف.'));
  } else {
    const url = URL.createObjectURL(asset.file);
    urls.push(url);
    if (asset.kind === 'pdf') {
      const pdf = node('div', 'file-empty');
      pdf.append(node('strong', '', 'مستند PDF'), node('span', 'file-size', formatSize(asset.size)), downloadLink(asset, url, 'تنزيل المستند لقراءته'));
      element.append(pdf);
    } else {
      const tag = asset.kind === 'image' ? 'img' : asset.kind === 'video' ? 'video' : 'audio';
      const media = node(tag, 'file-media');
      if (tag === 'img') {
        media.alt = asset.description || `معاينة ${asset.name}`;
        media.decoding = 'async';
      } else {
        media.controls = true;
        media.preload = 'metadata';
        media.setAttribute('aria-label', asset.description || `معاينة ${asset.name}`);
        if (tag === 'video') media.playsInline = true;
      }
      media.addEventListener('error', () => {
        if (disposed) return;
        const fallback = node('div', 'file-empty');
        fallback.append(node('p', '', 'صيغة الملف محفوظة، لكن المتصفح لم يستطع عرضها.'), downloadLink(asset, url));
        media.replaceWith(fallback);
      }, { once: true });
      media.src = url;
      element.append(media);
    }
  }

  if (asset.description || asset.credit) {
    const caption = node('figcaption', 'file-format-note');
    if (asset.description) caption.append(node('span', '', asset.description));
    if (asset.credit) caption.append(node('span', '', `المصدر · ${asset.credit}`));
    element.append(caption);
  }
  return { element, dispose };
}

function mountFileLab(container, { onChange = () => {} } = {}) {
  let active = true;
  let inspected;
  let renderPreview = () => {};
  let busy = false;
  let assets = [];
  let selectedId = null;
  let canWrite = true;

  const lab = node('section', 'file-lab');
  const heading = node('div', 'file-lab-heading');
  heading.append(node('h3', '', 'ملفات مشروعك'), node('p', '', 'اختر ملفًا من صنعك أو لديك إذن باستخدامه. اترك صور الأشخاص والبيانات الشخصية خارج التدريب.'));
  const upload = node('div', 'file-upload');
  const pick = button('اختر ملفات', 'primary', () => fileInput.click());
  pick.classList.add('file-upload-control');
  const sample = button('استخدم ملف التمرين', 'secondary', () => {
    uploadFiles([new File([practiceText], practiceName, { type: 'text/plain' })]);
  });
  const fileInput = node('input');
  fileInput.type = 'file';
  fileInput.multiple = true;
  fileInput.accept = acceptedExtensions;
  fileInput.hidden = true;
  upload.append(pick, sample, fileInput, node('p', 'file-format-note', 'صور، فيديو، صوت، TXT وPDF. حتى ٨ ملفات، و٢٥ ميغابايت للملف الواحد.'));
  const status = node('p', 'file-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const layout = node('div', 'file-layout');
  lab.append(heading, upload, status, layout);
  container.replaceChildren(lab);

  function report(message, isError = false) {
    if (!active) return;
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  }

  function fileList() {
    const list = node('ul', 'file-items');
    list.setAttribute('aria-label', 'الملفات المرفوعة');
    for (const asset of assets) {
      const item = node('li', 'file-item');
      item.classList.toggle('is-inspected', asset.id === inspected);
      item.classList.toggle('is-selected', asset.id === selectedId);
      const open = button('', 'secondary', () => {
        inspected = asset.id;
        render();
        layout.querySelector('.file-preview-title')?.focus({ preventScroll: true });
      });
      open.setAttribute('aria-pressed', String(asset.id === inspected));
      const text = node('span', 'file-item-text');
      const name = node('strong', '', asset.name);
      name.dir = 'auto';
      text.append(name, node('span', 'file-size', `${kindNames[asset.kind]} · ${formatSize(asset.size)}`));
      open.append(text);
      if (asset.id === selectedId) open.append(node('span', 'file-selected', 'ملف الحملة'));
      item.append(open);
      list.append(item);
    }
    return list;
  }

  function previewPanel(asset) {
    const panel = node('div', 'file-preview');
    const title = node('h4', 'file-preview-title', asset.name);
    title.dir = 'auto';
    title.tabIndex = -1;
    const { element, dispose } = createAssetPreview(asset);
    const url = asset.kind === 'pdf' ? null : URL.createObjectURL(asset.file);
    renderPreview = () => {
      dispose();
      if (url) URL.revokeObjectURL(url);
    };

    const annotation = node('form', 'file-annotation');
    const descriptionLabel = node('label', 'file-label', asset.kind === 'image' ? 'وصف الصورة للقارئ' : 'وصف الملف');
    const description = node('textarea');
    description.rows = 2;
    description.maxLength = 280;
    description.placeholder = 'اكتب جملة تصف ما في الملف.';
    description.value = asset.description;
    descriptionLabel.append(description);
    const creditLabel = node('label', 'file-label', 'المصدر أو صاحب العمل (اختياري)');
    const credit = node('input');
    credit.maxLength = 120;
    credit.placeholder = 'مثال: من تصويري';
    credit.value = asset.credit;
    creditLabel.append(credit);
    const save = button('احفظ الوصف', 'secondary');
    save.type = 'submit';
    annotation.append(descriptionLabel, creditLabel, save);

    const actions = node('div', 'file-actions');
    const choose = button(asset.id === selectedId ? 'هذا ملف الحملة' : 'استخدمه في الحملة', 'primary', () => {
      perform(async () => {
        await updateAsset(asset.id, { description: description.value.trim(), credit: credit.value.trim() }, true);
        return 'أضفت الملف إلى معاينة حملتك.';
      });
    });
    choose.disabled = asset.id === selectedId;
    const remove = button('أزل النسخة من المختبر', 'secondary', () => {
      perform(async () => {
        await removeAsset(asset.id);
        return 'أُزيلت النسخة من المختبر.';
      });
    });
    actions.append(choose);
    if (url) actions.append(downloadLink(asset, url));
    actions.append(remove);
    annotation.addEventListener('submit', event => {
      event.preventDefault();
      perform(async () => {
        await updateAsset(asset.id, { description: description.value.trim(), credit: credit.value.trim() });
        return 'حُفظ وصف الملف.';
      });
    });
    panel.append(title, element, annotation, actions);
    return panel;
  }

  function render() {
    if (!active) return;
    renderPreview();
    renderPreview = () => {};
    pick.disabled = busy || !canWrite || assets.length >= maximumFiles;
    sample.disabled = pick.disabled || assets.some(asset => asset.name === practiceName);
    if (!assets.length) {
      layout.replaceChildren(node('p', 'file-empty', 'ستظهر ملفاتك هنا لتعاينها وتختار ما تستخدمه في الحملة.'));
      return;
    }
    const current = assets.find(asset => asset.id === inspected) ?? assets.find(asset => asset.id === selectedId) ?? assets[0];
    inspected = current.id;
    layout.replaceChildren(fileList(), previewPanel(current));
  }

  async function refresh() {
    ({ assets, selectedId } = await readAssets());
    if (active) onChange({ count: assets.length, selectedId });
  }

  async function perform(operation) {
    if (busy || !active || !canWrite) return;
    busy = true;
    pick.disabled = true;
    sample.disabled = true;
    report('جارٍ حفظ التغييرات…');
    try {
      const result = await operation();
      await refresh();
      report(typeof result === 'string' ? result : result.message, Boolean(result.problems));
    } catch (error) {
      const message = error?.name === 'QuotaExceededError'
        ? 'مساحة المتصفح ممتلئة. احذف نسخة لم تعد تحتاجها أو اختر ملفًا أصغر.'
        : 'تعذّر حفظ التغييرات في المتصفح. حاول مرة أخرى.';
      report(message, true);
    } finally {
      busy = false;
      render();
    }
  }

  function uploadFiles(files) {
    const list = Array.from(files);
    if (!list.length) return;
    perform(async () => {
      const { stored, problems } = await addAssets(list);
      if (stored.length) inspected = stored[0].id;
      const saved = stored.length === 1 ? 'حُفظ ملف واحد.' : stored.length > 1 ? `حُفظت ملفات بعدد ${numberFormat.format(stored.length)}.` : '';
      return { message: [saved, ...problems].filter(Boolean).join(' · '), problems: problems.length };
    });
  }

  fileInput.addEventListener('change', () => {
    uploadFiles(fileInput.files);
    fileInput.value = '';
  });
  upload.addEventListener('dragover', event => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    upload.classList.add('is-dragging');
  });
  upload.addEventListener('dragleave', event => {
    if (!upload.contains(event.relatedTarget)) upload.classList.remove('is-dragging');
  });
  upload.addEventListener('drop', event => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return;
    event.preventDefault();
    upload.classList.remove('is-dragging');
    uploadFiles(event.dataTransfer.files);
  });

  pick.disabled = true;
  sample.disabled = true;
  refresh().catch(() => {
    canWrite = false;
    report('تعذّر فتح مخزن الملفات في هذا المتصفح.', true);
    if (active) onChange({ count: 0, selectedId: null, error: true });
  }).finally(render);

  return () => {
    active = false;
    renderPreview();
    lab.remove();
  };
}

return { getFileSummary, getAsset, getSelectedAsset, createAssetPreview, mountFileLab };
})();
