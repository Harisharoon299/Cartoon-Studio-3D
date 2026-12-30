/* Cartoon Studio 3D — app logic: projects, characters, AI helpers, UI and save/load. */
'use strict';

const $ = id => document.getElementById(id);
const DB_NAME = 'cartoon_studio_3d';
const DB_VER = 1;

const STATE = {
  lang: localStorage.getItem('cs_lang') || 'en',
  theme: localStorage.getItem('cs_theme') || 'dark',
  tab: 'cast',
  clipboardScene: null,
  projectsCache: [],
  libCache: [],
  recMedia: null,
  recChunks: [],
  recCharId: null,
  recStream: null,
  currentView: 'home'
};

function t(key, fallback) {
  const lang = STATE.lang;
  return (I18N[lang] && I18N[lang][key]) || (I18N.en && I18N.en[key]) || fallback || key;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36); }
// Deep clone plain data for older Android WebViews (Blobs are immutable and can be shared).
function cloneValue(v) {
  if (v == null || typeof v !== 'object') return v;
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v;
  if (Array.isArray(v)) return v.map(cloneValue);
  const out = {};
  for (const k in v) if (Object.prototype.hasOwnProperty.call(v, k)) out[k] = cloneValue(v[k]);
  return out;
}
function roundT(v) { return Math.round((Number(v) || 0) * 20) / 20; }
function deg(rad) { return Math.round((Number(rad) || 0) * 180 / Math.PI); }
function bgInfo(id) { return BACKGROUNDS.find(b => b.id === id) || BACKGROUNDS[7]; }
function charEmoji(type) { return ({ man: '🧑', woman: '👩', boy: '👦', girl: '👧', alien: '👽' })[type] || '🧑'; }
function typeLabel(type) { return t('type_' + (type || 'man'), type || 'man'); }
function animLabel(id) { const a = ANIMS.find(x => x.id === id); return a ? a.label : id; }
function sfxLabel(id) { return ({ pop: 'Pop', ding: 'Ding', whoosh: 'Whoosh', boom: 'Boom', boing: 'Boing', clap: 'Clap', sparkle: 'Sparkle', drum: 'Drum' })[id] || id; }

/* ------------------------------------------------------------------ */
/* i18n                                                                */
/* ------------------------------------------------------------------ */
const I18N = {
  en: {
    myProjects: 'My Projects', openStudio: 'Open Studio', newProject: 'Create New Project', heroTag: 'Mobile 3D Animation Studio',
    heroTitle: 'Create 3D cartoons directly on your phone.', heroDesc: 'Build characters, add voices, animate movements, sync lips and export complete cartoon videos.',
    statProjects: 'Projects', statChars: 'Characters', statBgs: '3D Scenes', statTemplates: 'Templates',
    recentKicker: 'Pick up where you left', recentProjects: 'Recent Projects', viewAll: 'View all →',
    charKicker: 'Your actors', charLib: 'Character Library', bgKicker: 'Ready-made 3D worlds', bgLib: 'Background Library', tplKicker: 'Start in one tap', templates: 'Animation Templates',
    footerNote: 'Made for mobile • Free on-device AI tools • No account needed',
    closeup: 'Close-up', wide: 'Wide', vpHint: 'Drag to rotate • Pinch to zoom • Two fingers to pan • Drag a character to move',
    timeline: 'Timeline', tabCast: 'Cast', tabMotion: 'Motion', tabVoice: 'Voice', tabScene: 'Scene', tabAI: 'AI', tabExport: 'Export',
    addChar: 'Add', duplicate: 'Duplicate', delete: 'Delete', aiCharLabel: 'Generate a character from text', generate: 'Generate',
    name: 'Name', type: 'Type', outfit: 'Outfit', hairstyle: 'Hairstyle', accessory: 'Accessory', headSize: 'Head size', eyeSize: 'Eye size', noseSize: 'Nose size', mouthSize: 'Mouth size',
    skin: 'Skin', hair: 'Hair', shirt: 'Shirt', pants: 'Pants', shoes: 'Shoes', eyes: 'Eyes',     importChar: 'Import 3D character (.glb)', removeModel: 'Remove 3D model', modelScale: '3D model size',
    addFromLib: 'Add from library', saveToLib: 'Save to library',
    castHint: 'Tip: drag your character in the 3D view to move it at the current time. An uploaded picture or .glb model replaces the built-in body.',
    quickTitle: 'How to make a video — 3 easy steps',
    quick1: 'Add a character below: build one, upload a photo, or upload a .glb 3D model.',
    quick2: 'Open Motion and Voice. Pick movements and add voice or music.',
    quick3: 'Open Export and tap “Export video”. Your video is saved to Gallery.',
    uploadCharTitle: '🖼 Upload your own character',
    uploadCharHint: 'Upload a character picture (PNG with a clear background works best, JPG also works). The picture becomes a character you can move, animate and talk.',
    uploadCharImg: '🖼 Upload character photo / PNG',
    uploadChar3d: '📦 Upload 3D character (.glb)',
    imageScale: 'Image size', modelScale: '3D model size', removeImage: 'Remove image', removeModel: 'Remove 3D model',
    animTitle: 'Click an animation to key it at the current time', rotation: 'Rotation °', keyHere: '＋ Key at current time', applyKey: 'Apply values', deleteKey: 'Delete key', suggest: '✨ Suggest movement', clearKeys: 'Clear keys',
    motionHint: 'Keyframes store position, rotation and animation. Walk and Run automatically face the movement direction. Use the timeline to scrub and edit.',
    voiceFor: 'Voice for', record: '🎙 Record voice', stopRecord: '⏹ Stop recording', uploadVoice: 'Upload voice (MP3 / WAV / M4A)', voiceStart: 'Voice start (s)', voiceVol: 'Voice volume', testVoice: '▶ Test voice + lip sync', removeVoice: 'Remove voice',
    musicTitle: 'Background music', uploadMusic: 'Upload music', remove: 'Remove', musicVol: 'Music volume', sfxTitle: 'Sound effects', atTime: 'At (s)', addSfx: 'Add SFX', uploadSfx: 'Upload SFX',
    voiceHint: 'Automatic lip sync works with Urdu, English, Hindi and any other language. Mouth movement follows the voice volume. Each character can have a different voice and start time.',
    scene: 'Scene', copy: 'Copy', paste: 'Paste', sceneName: 'Scene name', background: 'Background', duration: 'Duration (s)', lighting: 'Lighting', weather: 'Weather', transition: 'Transition to next scene',
    bgImage: 'Import background image', removeImage: 'Remove image', bgModel: 'Import 3D background (.glb)', remove3D: 'Remove 3D', cameraTitle: '📷 Camera (360°)', yaw: 'Yaw', pitch: 'Pitch', zoom: 'Zoom', camHeight: 'Camera target height', keyCam: '🎥 Key camera at current time', clearCam: 'Clear camera keys',
    sceneHint: 'Drag in the 3D view to orbit the camera. Pinch to zoom. Two fingers to pan. Camera keys override the manual camera while playing.',
    aiTitle: '✨ Text to cartoon scenes', aiScriptHint: 'Write a script with <b>Name: dialogue</b> lines. Start a new scene with <b>Scene: title</b> or <b>---</b>. Background words like park, school, city, beach, night, village, office, restaurant are detected automatically.',
    createScenes: '🎬 Create scenes from script', createChars: 'Generate characters', pickBg: 'Pick background', aiBgTitle: '🌍 Background from text', autoLip: '🎙 Auto lip sync + fit voice timing',
    aiInfoTitle: 'How the AI tools work',
    aiInfoText: 'All AI features in this app run on your phone for free: script parsing, character and background generation from keywords, movement suggestions, and audio-driven lip sync in any language. No paid API is required. Optional cloud AI (for example photoreal image generation, realistic text-to-speech voices or generative text-to-video) would need a paid third-party API. Those cloud services are not connected in this offline build.',
    projectName: 'Project name', format: 'Video format', quality: 'Quality', saveProject: '💾 Save project', saveAs: 'Save as new', newProjectShort: 'New project', exportVideo: '🎬 Export video', share: 'Share last video', home: 'Home',
    exportHint: 'Export records the animation with realistic lighting, shadows, voices, music and sound effects in real time, so keep the app open. MP4 is used when your Android WebView supports it; otherwise WebM is saved. On Android the video goes to Gallery → Movies / CartoonStudio. 1080p gives the best quality for most phones. 4K needs a powerful device.',
    open: 'Open', use: 'Use', useTemplate: 'Use template', saved: 'Saved', preset: 'Preset', emptyProjects: 'No projects yet. Tap “Create New Project” to start.',
    type_man: 'Man', type_woman: 'Woman', type_boy: 'Boy', type_girl: 'Girl', type_alien: 'Fantasy / Alien', scenes: 'scene(s)', keyCount: 'keys',
    aiReady: 'AI tools ready. All on-device and free.', newProjectCreated: 'New project created.', projectSaved: 'Project saved.', voiceAdded: 'Voice added. Lip sync is ready.'
  },
  ur: {
    myProjects: 'میرے پروجیکٹس', openStudio: 'اسٹوڈیو کھولیں', newProject: 'نیا پروجیکٹ بنائیں', heroTag: 'موبائل 3D اینیمیشن اسٹوڈیو',
    heroTitle: 'اپنے فون پر 3D کارٹون بنائیں۔', heroDesc: 'کردار بنائیں، آواز لگائیں، حرکت دیں، ہونٹ ہلائیں اور مکمل کارٹون ویڈیو ایکسپورٹ کریں۔',
    statProjects: 'پروجیکٹس', statChars: 'کردار', statBgs: '3D مناظر', statTemplates: 'ٹیمپلیٹس',
    recentKicker: 'وہیں سے جاری رکھیں', recentProjects: 'حالیہ پروجیکٹس', viewAll: 'سب دیکھیں →',
    charKicker: 'آپ کے اداکار', charLib: 'کردار لائبریری', bgKicker: 'تیار 3D دنیائیں', bgLib: 'پس منظر لائبریری', tplKicker: 'ایک ٹیپ میں شروع کریں', templates: 'اینیمیشن ٹیمپلیٹس',
    footerNote: 'موبائل کے لیے • مفت آن ڈیوائس AI • اکاؤنٹ کی ضرورت نہیں',
    closeup: 'کلوز اپ', wide: 'وائڈ', vpHint: 'گھمانے کے لیے کھینچیں • زوم کے لیے پنچ کریں • دو انگلیوں سے پین کریں • کردار کو کھینچ کر حرکت دیں',
    timeline: 'ٹائم لائن', tabCast: 'کردار', tabMotion: 'حرکت', tabVoice: 'آواز', tabScene: 'منظر', tabAI: 'AI', tabExport: 'ایکسپورٹ',
    addChar: 'شامل کریں', duplicate: 'نقل', delete: 'حذف کریں', aiCharLabel: 'متن سے کردار بنائیں', generate: 'بنائیں',
    name: 'نام', type: 'قسم', outfit: 'لباس', hairstyle: 'بالوں کا انداز', accessory: 'سامان', headSize: 'سر کا سائز', eyeSize: 'آنکھ کا سائز', noseSize: 'ناک کا سائز', mouthSize: 'منہ کا سائز',
    skin: 'جلد', hair: 'بال', shirt: 'قمیض', pants: 'پتلون', shoes: 'جوتے', eyes: 'آنکھیں',     importChar: '3D کردار درآمد کریں (.glb)', removeModel: '3D ماڈل ہٹائیں', modelScale: '3D ماڈل کا سائز',
    addFromLib: 'لائبریری سے شامل کریں', saveToLib: 'لائبریری میں محفوظ کریں',
    castHint: 'ٹپ: کردار کو 3D ویو میں کھینچ کر موجودہ وقت پر حرکت دیں۔ اپلوڈ شدہ تصویر یا .glb ماڈل بنیادی جسم کی جگہ لے لیتا ہے۔',
    quickTitle: 'ویڈیو بنانے کا آسان طریقہ — 3 قدم',
    quick1: 'نیچے کردار شامل کریں: خود بنائیں، تصویر اپلوڈ کریں، یا .glb 3D ماڈل اپلوڈ کریں۔',
    quick2: 'حرکت اور آواز والے ٹیب کھولیں۔ اینیمیشن چنیں اور آواز یا موسیقی لگائیں۔',
    quick3: 'ایکسپورٹ ٹیب کھولیں اور “ویڈیو ایکسپورٹ کریں” دبائیں۔ ویڈیو Gallery میں محفوظ ہو جائے گی۔',
    uploadCharTitle: '🖼 اپنا کردار اپلوڈ کریں',
    uploadCharHint: 'کردار کی تصویر اپلوڈ کریں (سادہ یا شفاف پس منظر والی PNG بہترین ہے، JPG بھی چلے گی)۔ تصویر ایک کردار بن جائے گی جسے آپ حرکت دے سکتے ہیں اور بلا سکتے ہیں۔',
    uploadCharImg: '🖼 کردار کی تصویر / PNG اپلوڈ کریں',
    uploadChar3d: '📦 3D کردار اپلوڈ کریں (.glb)',
    imageScale: 'تصویر کا سائز', modelScale: '3D ماڈل کا سائز', removeImage: 'تصویر ہٹائیں', removeModel: '3D ماڈل ہٹائیں',
    animTitle: 'موجودہ وقت پر اینیمیشن لگانے کے لیے کلک کریں', rotation: 'گھماؤ °', keyHere: '＋ موجودہ وقت پر کی لگائیں', applyKey: 'ویلیو لگائیں', deleteKey: 'کی حذف کریں', suggest: '✨ حرکت تجویز کریں', clearKeys: 'کیز صاف کریں',
    motionHint: 'کی فریم پوزیشن، گھماؤ اور اینیمیشن رکھتے ہیں۔ چلنا اور دوڑنا خود بخود سمت کا رخ کرتے ہیں۔',
    voiceFor: 'آواز برائے', record: '🎙 آواز ریکارڈ کریں', stopRecord: '⏹ ریکارڈنگ بند کریں', uploadVoice: 'آواز اپلوڈ کریں (MP3 / WAV / M4A)', voiceStart: 'آواز کا آغاز (سیکنڈ)', voiceVol: 'آواز کی آواز', testVoice: '▶ آواز اور لپ سنک ٹیسٹ کریں', removeVoice: 'آواز ہٹائیں',
    musicTitle: 'پس منظر موسیقی', uploadMusic: 'موسیقی اپلوڈ کریں', remove: 'ہٹائیں', musicVol: 'موسیقی کی آواز', sfxTitle: 'آواز کے اثرات', atTime: 'وقت (سیکنڈ)', addSfx: 'اثر شامل کریں', uploadSfx: 'اثر اپلوڈ کریں',
    voiceHint: 'خودکار لپ سنک اردو، انگریزی، ہندی اور ہر زبان کے ساتھ کام کرتا ہے۔ منہ کی حرکت آواز کے حجم کے مطابق ہوتی ہے۔ ہر کردار کی الگ آواز اور آغاز ہو سکتا ہے۔',
    scene: 'منظر', copy: 'کاپی', paste: 'پیسٹ', sceneName: 'منظر کا نام', background: 'پس منظر', duration: 'مدت (سیکنڈ)', lighting: 'روشنی', weather: 'موسم', transition: 'اگلے منظر میں تبدیلی',
    bgImage: 'پس منظر تصویر درآمد کریں', removeImage: 'تصویر ہٹائیں', bgModel: '3D پس منظر درآمد کریں (.glb)', remove3D: '3D ہٹائیں', cameraTitle: '📷 کیمرہ (360°)', yaw: 'گھماؤ', pitch: 'جھکاؤ', zoom: 'زوم', camHeight: 'کیمرہ ہدف اونچائی', keyCam: '🎥 موجودہ وقت پر کیمرہ کی لگائیں', clearCam: 'کیمرہ کیز صاف کریں',
    sceneHint: 'کیمرہ گھمانے کے لیے 3D ویو میں کھینچیں۔ زوم کے لیے پنچ کریں۔ دو انگلیوں سے پین کریں۔',
    aiTitle: '✨ متن سے کارٹون منظر', aiScriptHint: '<b>نام: مکالمہ</b> کی لائنوں کے ساتھ اسکرپٹ لکھیں۔ نیا منظر <b>Scene: عنوان</b> یا <b>---</b> سے شروع کریں۔ پارک، اسکول، شہر، ساحل، رات، گاؤں، دفتر، ریسٹورنٹ جیسے الفاظ سے پس منظر خود پہچانے جاتے ہیں۔',
    createScenes: '🎬 اسکرپٹ سے منظر بنائیں', createChars: 'کردار بنائیں', pickBg: 'پس منظر چنیں', aiBgTitle: '🌍 متن سے پس منظر', autoLip: '🎙 خودکار لپ سنک + وقت درست کریں',
    aiInfoTitle: 'AI ٹولز کیسے کام کرتے ہیں',
    aiInfoText: 'اس ایپ کے تمام AI فیچرز فون پر مفت چلتے ہیں: اسکرپٹ پارسنگ، الفاظ سے کردار اور پس منظر، حرکت کی تجاویز، اور ہر زبان میں آواز کے مطابق لپ سنک۔ کسی ادائیگی والے API کی ضرورت نہیں۔ اختیاری کلاؤڈ AI (فوٹو ریئلسٹک تصویر، قدرتی آواز یا جنریٹو ویڈیو) کے لیے الگ ادائیگی والا API چاہیے ہوگا۔ یہ آف لائن بلڈ میں کلاؤڈ سروسز منسلک نہیں ہیں۔',
    projectName: 'پروجیکٹ کا نام', format: 'ویڈیو فارمیٹ', quality: 'کوالٹی', saveProject: '💾 پروجیکٹ محفوظ کریں', saveAs: 'نئے نام سے محفوظ کریں', newProjectShort: 'نیا پروجیکٹ', exportVideo: '🎬 ویڈیو ایکسپورٹ کریں', share: 'آخری ویڈیو شیئر کریں', home: 'ہوم',
    exportHint: 'ایکسپورٹ حقیقی روشنی، سائے، آواز، موسیقی اور اثرات کے ساتھ اینیمیشن کو حقیقی وقت میں ریکارڈ کرتا ہے، اس لیے ایپ کھلی رکھیں۔ جب Android WebView MP4 سپورٹ کرے تو MP4 بنتا ہے، ورنہ WebM محفوظ ہوتا ہے۔ Android پر ویڈیو Gallery → Movies / CartoonStudio میں جاتی ہے۔ زیادہ تر فونز کے لیے 1080p بہترین کوالٹی دیتا ہے۔ 4K کے لیے طاقتور ڈیوائس چاہیے۔',
    open: 'کھولیں', use: 'استعمال کریں', useTemplate: 'ٹیمپلیٹ استعمال کریں', saved: 'محفوظ', preset: 'پریسیٹ', emptyProjects: 'ابھی کوئی پروجیکٹ نہیں۔ “نیا پروجیکٹ بنائیں” دبائیں۔',
    type_man: 'مرد', type_woman: 'عورت', type_boy: 'لڑکا', type_girl: 'لڑکی', type_alien: 'فینٹسی / ایلین', scenes: 'منظر', keyCount: 'کیز',
    aiReady: 'AI ٹولز تیار ہیں۔ سب فون پر مفت۔', newProjectCreated: 'نیا پروجیکٹ بن گیا۔', projectSaved: 'پروجیکٹ محفوظ ہو گیا۔', voiceAdded: 'آواز شامل ہو گئی۔ لپ سنک تیار ہے۔'
  }
};
function applyI18n() {
  document.documentElement.lang = STATE.lang === 'ur' ? 'ur' : 'en';
  document.documentElement.dir = STATE.lang === 'ur' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.getAttribute('data-i18n');
    const v = t(k, null);
    if (!v || v === k) return;
    if (el.querySelector('input, select, textarea, button')) {
      // Labels that wrap form controls: change only their text node, never the controls.
      const plain = v.replace(/<[^>]*>/g, '');
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType === 3 && node.nodeValue.trim()) { node.nodeValue = plain + ' '; break; }
      }
    } else if (/<[a-z]/i.test(v)) el.innerHTML = v;
    else el.textContent = v;
  });
  $('langBtn').textContent = STATE.lang === 'ur' ? 'English' : 'اردو';
  updateRecUI();
}

/* ------------------------------------------------------------------ */
/* Model helpers                                                       */
/* ------------------------------------------------------------------ */
function makeChar(spec) {
  const c = {
    id: uid('c'), name: 'Character', type: 'man', skin: '#e8b48c', hair: '#2b1a10', shirt: '#e5484d',
    pants: '#2d3250', shoes: '#222222', eye: '#222222', hs: 0, acc: 'none', outfit: 'shirt',
    headSize: 1, eyeSize: 1, noseSize: 1, mouthSize: 1, modelScale: 1, imageScale: 1, customModel: null, customImage: null, imageName: '',
    voice: null, voiceName: '', voiceStart: 0, voiceVol: 1,
    keys: [{ t: 0, x: 0, z: 0, a: 'idle' }]
  };
  if (spec && typeof spec === 'object') Object.assign(c, spec);
  if (spec && spec.id) c.id = spec.id;
  if (!c.id) c.id = uid('c');
  const rawKeys = (Array.isArray(c.keys) && c.keys.length) ? c.keys : [{ t: 0, x: 0, z: 0, a: 'idle' }];
  c.keys = rawKeys.map(k => {
    const out = { t: Number(k.t) || 0, x: Number(k.x) || 0, z: Number(k.z) || 0, a: k.a || 'idle' };
    if (typeof k.rot === 'number' && isFinite(k.rot)) out.rot = k.rot;
    if (k.say) { out.say = String(k.say); out.sayDur = Number(k.sayDur) || 3.2; }
    return out;
  }).sort((a, b) => a.t - b.t);
  return c;
}
function makeScene(spec) {
  const s = {
    id: uid('s'), name: 'Scene', bg: 'park', bgImage: null, bgModel: null, dur: 8,
    lighting: 'day', weather: 'none', transition: 'fade',
    cam: Object.assign({}, DEFAULT_CAM), camKeys: [], chars: [], sfx: []
  };
  if (spec && typeof spec === 'object') Object.assign(s, spec);
  if (!s.id) s.id = uid('s');
  s.cam = Object.assign({}, DEFAULT_CAM, s.cam || {});
  if (!Array.isArray(s.camKeys)) s.camKeys = [];
  if (!Array.isArray(s.chars) || !s.chars.length) s.chars = [makeChar({})];
  s.chars = s.chars.map(normalizeChar);
  if (!Array.isArray(s.sfx)) s.sfx = [];
  return s;
}
function normalizeChar(c) {
  if (!c || typeof c !== 'object') return makeChar({});
  const spec = Object.assign({}, c);
  if (!Array.isArray(spec.keys) || !spec.keys.length) spec.keys = [{ t: 0, x: 0, z: 0, a: 'idle' }];
  if (!spec.id) spec.id = uid('c');
  return makeChar(spec);
}
function normalizeProject(p) {
  if (!p || typeof p !== 'object') return freshProject();
  if (!p.id) p.id = uid('p');
  if (!p.name) p.name = 'My Cartoon';
  if (!['16/9', '9/16', '1/1'].includes(p.ratio)) p.ratio = '16/9';
  p.music = p.music || null;
  p.musicName = p.musicName || '';
  p.musicVol = p.musicVol != null ? clamp(Number(p.musicVol), 0, 1) : 0.35;
  if (!Array.isArray(p.scenes) || !p.scenes.length) p.scenes = [makeScene({})];
  p.scenes = p.scenes.map(sc => {
    if (!sc || typeof sc !== 'object') sc = {};
    if (!sc.id) sc.id = uid('s');
    sc.name = sc.name || 'Scene';
    sc.bg = BACKGROUNDS.some(b => b.id === sc.bg) ? sc.bg : 'park';
    sc.bgImage = sc.bgImage || null;
    sc.bgModel = sc.bgModel || null;
    sc.dur = clamp(Number(sc.dur) || 8, 1, 180);
    sc.lighting = LIGHTINGS.some(l => l.id === sc.lighting) ? sc.lighting : 'day';
    sc.weather = WEATHERS.some(w => w.id === sc.weather) ? sc.weather : 'none';
    sc.transition = TRANSITIONS.some(x => x.id === sc.transition) ? sc.transition : 'fade';
    sc.cam = Object.assign({}, DEFAULT_CAM, sc.cam || {});
    sc.camKeys = Array.isArray(sc.camKeys) ? sc.camKeys.filter(k => k && isFinite(k.t)).map(k => ({
      t: Number(k.t) || 0, yaw: Number(k.yaw) || 0, pitch: Number(k.pitch) || 0, zoom: Number(k.zoom) || 10,
      tx: Number(k.tx) || 0, ty: Number(k.ty) || 1.35, tz: Number(k.tz) || 0
    })).sort((a, b) => a.t - b.t) : [];
    if (!Array.isArray(sc.chars) || !sc.chars.length) sc.chars = [makeChar({})];
    sc.chars = sc.chars.map(normalizeChar);
    sc.sfx = Array.isArray(sc.sfx) ? sc.sfx.filter(x => x && typeof x === 'object').map(x => ({
      t: Math.max(0, Number(x.t) || 0), id: x.id || 'pop', name: x.name || sfxLabel(x.id || 'pop'), blob: x.blob || null, vol: x.vol != null ? Number(x.vol) : 0.8
    })) : [];
    return sc;
  });
  if (!isFinite(p.createdAt)) p.createdAt = Date.now();
  if (!isFinite(p.updatedAt)) p.updatedAt = Date.now();
  return p;
}
function freshProject(name) {
  const c = makeChar({ name: 'Hero', type: 'man', shirt: '#2f80ed', pants: '#26324f', hs: 0 });
  const sc = makeScene({ name: 'Scene 1', bg: 'park', dur: 8, lighting: 'day', chars: [c] });
  return {
    id: uid('p'), name: name || 'My Cartoon', createdAt: Date.now(), updatedAt: Date.now(),
    ratio: '16/9', music: null, musicName: '', musicVol: 0.35, scenes: [sc]
  };
}
function projectLength(p) { return (p.scenes || []).reduce((a, s) => a + (Number(s.dur) || 8), 0); }

/* ------------------------------------------------------------------ */
/* Character presets & animation templates                             */
/* ------------------------------------------------------------------ */
const CHAR_PRESETS = [
  { id: 'hero', name: 'Hero', spec: { type: 'man', shirt: '#2f80ed', pants: '#26324f', hair: '#2b1a10', shoes: '#f5f5f5', hs: 0, outfit: 'shirt' } },
  { id: 'heroine', name: 'Heroine', spec: { type: 'woman', shirt: '#ff6b9a', pants: '#4b2d5e', hair: '#3b2314', hs: 1, outfit: 'dress' } },
  { id: 'kid', name: 'Kid', spec: { type: 'boy', shirt: '#ffc83d', pants: '#3f6fb5', hair: '#2b1a10', hs: 4, outfit: 'shirt' } },
  { id: 'girl', name: 'Little Girl', spec: { type: 'girl', shirt: '#8b6cff', pants: '#ff6b9a', hair: '#2b1a10', hs: 5, outfit: 'dress' } },
  { id: 'elder', name: 'Elder', spec: { type: 'man', skin: '#d9a678', hair: '#d8d8d8', shirt: '#6b8e7a', pants: '#4a4a55', hs: 0, acc: 'beard', outfit: 'suit' } },
  { id: 'teacher', name: 'Teacher', spec: { type: 'woman', hair: '#2b1a10', shirt: '#27ae60', pants: '#2d3250', hs: 2, acc: 'glasses', outfit: 'shirt' } },
  { id: 'chef', name: 'Chef', spec: { type: 'man', shirt: '#ffffff', pants: '#2d3250', hs: 0, acc: 'mustache', outfit: 'hoodie' } },
  { id: 'alien', name: 'Zorg the Alien', spec: { type: 'alien', skin: '#7ed957', hair: '#3b2a8c', shirt: '#8b6cff', pants: '#2d3250', shoes: '#5ce1e6', hs: 3, outfit: 'shirt' } },
  { id: 'athlete', name: 'Athlete', spec: { type: 'man', skin: '#c98b5e', hair: '#1a1a1a', shirt: '#ff9f43', pants: '#222222', shoes: '#ffffff', hs: 4, outfit: 'shirt' } },
  { id: 'reporter', name: 'Reporter', spec: { type: 'woman', skin: '#c98b5e', hair: '#2b1a10', shirt: '#e5484d', pants: '#2d3250', hs: 0, acc: 'headphones', outfit: 'suit' } },
  { id: 'king', name: 'King', spec: { type: 'man', hair: '#5a3a1a', shirt: '#d62d3f', pants: '#5a3a1a', shoes: '#3a2a1a', hs: 0, acc: 'crown', outfit: 'suit' } },
  { id: 'bot', name: 'Fantasy Bot', spec: { type: 'alien', skin: '#b8c7ff', hair: '#5ce1e6', shirt: '#5ce1e6', pants: '#3a3a55', shoes: '#222222', hs: 3, acc: 'headphones', outfit: 'suit' } }
];

const TEMPLATES = [
  {
    id: 'market', name: 'Market Morning', icon: '🛍️', bg: 'city', dur: 10, desc: 'Two friends meet at a busy market.',
    chars: [
      { name: 'Ali', type: 'man', shirt: '#2f80ed', pants: '#2d3250', keys: [
        { t: 0, x: -1.3, z: 0, a: 'idle' }, { t: 2.4, x: -0.9, z: 0, a: 'walk' },
        { t: 2.8, x: -0.9, z: 0, a: 'talk', say: 'Look at this colorful market!', sayDur: 2.3 },
        { t: 5.2, x: -0.9, z: 0, a: 'idle' }, { t: 7.9, x: -0.9, z: 0, a: 'wave' }, { t: 10, x: -0.9, z: 0, a: 'idle' }
      ] },
      { name: 'Sara', type: 'woman', outfit: 'dress', shirt: '#ff6b9a', hs: 1, keys: [
        { t: 0, x: 1.3, z: 0, a: 'idle' }, { t: 2.4, x: 0.9, z: 0, a: 'walk' },
        { t: 5.2, x: 0.9, z: 0, a: 'talk', say: 'Wow! I love the fresh mangoes.', sayDur: 2.4 },
        { t: 7.8, x: 0.9, z: 0, a: 'laugh' }, { t: 10, x: 0.9, z: 0, a: 'idle' }
      ] }
    ]
  },
  {
    id: 'friends', name: 'Two Friends', icon: '🎈', bg: 'park', dur: 10, desc: 'A friendly chat in the park.',
    chars: [
      { name: 'Bilal', type: 'man', shirt: '#27ae60', pants: '#2d3250', keys: [
        { t: 0, x: -1.0, z: 0, a: 'stand' }, { t: 1.2, x: -1.0, z: 0, a: 'talk', say: 'How are you, Hamza?', sayDur: 2.2 },
        { t: 4.2, x: -1.0, z: 0, a: 'nod' }, { t: 6.0, x: -1.0, z: 0, a: 'laugh' }, { t: 10, x: -1.0, z: 0, a: 'idle' }
      ] },
      { name: 'Hamza', type: 'man', shirt: '#ff9f43', pants: '#3a3a55', hs: 4, keys: [
        { t: 0, x: 1.0, z: 0, a: 'stand' }, { t: 3.6, x: 1.0, z: 0, a: 'talk', say: 'I am great! Let us sit and talk.', sayDur: 2.6 },
        { t: 6.4, x: 1.0, z: 0, a: 'wave' }, { t: 10, x: 1.0, z: 0, a: 'idle' }
      ] }
    ]
  },
  {
    id: 'school', name: 'School Story', icon: '🎒', bg: 'classroom', dur: 12, desc: 'Teacher asks a question in class.',
    chars: [
      { name: 'Teacher', type: 'woman', acc: 'glasses', hs: 2, shirt: '#27ae60', pants: '#2d3250', keys: [
        { t: 0, x: -2.2, z: 0, a: 'stand' }, { t: 1.2, x: -2.2, z: 0, a: 'point' }, { t: 2.2, x: -2.2, z: 0, a: 'talk', say: 'Who can solve this question?', sayDur: 2.6 },
        { t: 6.6, x: -2.2, z: 0, a: 'clap' }, { t: 9.5, x: -2.2, z: 0, a: 'talk', say: 'Excellent work!', sayDur: 2.0 }, { t: 12, x: -2.2, z: 0, a: 'idle' }
      ] },
      { name: 'Ayesha', type: 'girl', outfit: 'dress', shirt: '#8b6cff', hs: 5, keys: [
        { t: 0, x: 0.2, z: 0, a: 'sit' }, { t: 5.0, x: 0.2, z: 0, a: 'wave' }, { t: 6.4, x: 0.2, z: 0, a: 'talk', say: 'I know the answer!', sayDur: 2.0 }, { t: 12, x: 0.2, z: 0, a: 'sit' }
      ] },
      { name: 'Ali', type: 'boy', shirt: '#ffc83d', pants: '#3f6fb5', hs: 4, keys: [
        { t: 0, x: 2.0, z: 0, a: 'sit' }, { t: 10.4, x: 2.0, z: 0, a: 'laugh' }, { t: 12, x: 2.0, z: 0, a: 'sit' }
      ] }
    ]
  },
  {
    id: 'dance', name: 'Beach Dance', icon: '🌴', bg: 'beach', dur: 10, desc: 'A happy dance on the beach.',
    chars: [
      { name: 'Zara', type: 'woman', outfit: 'dress', shirt: '#ff6b9a', hs: 1, hair: '#3b2314', keys: [
        { t: 0, x: -1.1, z: 0, a: 'idle' }, { t: 1.2, x: -1.1, z: 0, a: 'dance' }, { t: 5.5, x: -1.1, z: 0, a: 'wave' }, { t: 7.0, x: -1.1, z: 0, a: 'dance' }, { t: 10, x: -1.1, z: 0, a: 'idle' }
      ] },
      { name: 'Rayan', type: 'man', shirt: '#5ce1e6', pants: '#2d3250', shoes: '#ffc83d', keys: [
        { t: 0, x: 1.1, z: 0, a: 'idle' }, { t: 1.2, x: 1.1, z: 0, a: 'dance' }, { t: 5.5, x: 1.1, z: 0, a: 'clap' }, { t: 7.0, x: 1.1, z: 0, a: 'dance' }, { t: 10, x: 1.1, z: 0, a: 'idle' }
      ] }
    ]
  },
  {
    id: 'alien', name: 'Alien Arrival', icon: '👽', bg: 'night', dur: 10, desc: 'A friendly alien lands in the night market.',
    chars: [
      { name: 'Zorg', type: 'alien', skin: '#7ed957', hair: '#3b2a8c', shirt: '#8b6cff', shoes: '#5ce1e6', hs: 3, keys: [
        { t: 0, x: -1.2, z: 0, a: 'jump' }, { t: 1.5, x: -1.2, z: 0, a: 'wave' }, { t: 2.8, x: -1.2, z: 0, a: 'talk', say: 'Greetings, Earth child!', sayDur: 2.4 }, { t: 7.5, x: -1.2, z: 0, a: 'dance' }, { t: 10, x: -1.2, z: 0, a: 'idle' }
      ] },
      { name: 'Bilal', type: 'boy', shirt: '#ffc83d', pants: '#3f6fb5', hs: 4, keys: [
        { t: 0, x: 1.2, z: 0, a: 'idle' }, { t: 2.6, x: 1.2, z: 0, a: 'wave' }, { t: 5.2, x: 1.2, z: 0, a: 'talk', say: 'Wow! A real alien!', sayDur: 2.2 }, { t: 7.6, x: 1.2, z: 0, a: 'laugh' }, { t: 10, x: 1.2, z: 0, a: 'idle' }
      ] }
    ]
  },
  {
    id: 'office', name: 'Office Talk', icon: '💼', bg: 'office', dur: 9, desc: 'A short meeting in the office.',
    chars: [
      { name: 'Kamran', type: 'man', outfit: 'suit', shirt: '#2f4a8a', pants: '#2d3250', acc: 'glasses', keys: [
        { t: 0, x: -1.0, z: 0, a: 'stand' }, { t: 1.2, x: -1.0, z: 0, a: 'point' }, { t: 2.2, x: -1.0, z: 0, a: 'talk', say: 'Let us finish the project today.', sayDur: 2.5 }, { t: 5.6, x: -1.0, z: 0, a: 'nod' }, { t: 9, x: -1.0, z: 0, a: 'idle' }
      ] },
      { name: 'Hina', type: 'woman', outfit: 'suit', shirt: '#ff6b9a', pants: '#2d3250', hs: 2, keys: [
        { t: 0, x: 1.0, z: 0, a: 'stand' }, { t: 4.9, x: 1.0, z: 0, a: 'talk', say: 'Yes sir, I will send the report.', sayDur: 2.3 }, { t: 7.4, x: 1.0, z: 0, a: 'wave' }, { t: 9, x: 1.0, z: 0, a: 'idle' }
      ] }
    ]
  }
];

function templateProject(tpl) {
  const chars = tpl.chars.map(cs => {
    const spec = Object.assign({}, cs);
    spec.keys = (cs.keys || []).map(k => Object.assign({}, k));
    return makeChar(spec);
  });
  const sc = makeScene({ name: tpl.name, bg: tpl.bg, dur: tpl.dur, lighting: tpl.lighting || (tpl.bg === 'night' ? 'night' : 'day'), chars: chars });
  return normalizeProject({
    id: uid('p'), name: tpl.name, createdAt: Date.now(), updatedAt: Date.now(), ratio: '16/9',
    music: null, musicName: '', musicVol: 0.35, scenes: [sc]
  });
}

/* ------------------------------------------------------------------ */
/* IndexedDB                                                           */
/* ------------------------------------------------------------------ */
function openDB() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('no-indexeddb')); return; }
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('characters')) db.createObjectStore('characters', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function dbAll(store) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => res(req.result || []);
    req.onerror = () => rej(req.error);
  });
}
async function dbGet(store, key) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => res(req.result || null);
    req.onerror = () => rej(req.error);
  });
}
async function dbPut(store, val) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(val);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('abort'));
  });
}
async function dbDelete(store, key) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => res(true);
    tx.onerror = () => rej(tx.error);
  });
}

/* ------------------------------------------------------------------ */
/* Toast / modal                                                       */
/* ------------------------------------------------------------------ */
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = String(msg || '');
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
window.toast = toast;

function openModal(title, html) {
  $('modalTitle').textContent = title;
  $('modalBody').innerHTML = html;
  $('modal').hidden = false;
}
function closeModal() { $('modal').hidden = true; }
window.onAndroidBack = function () {
  if (!$('modal').hidden) { closeModal(); return true; }
  if (STATE.currentView === 'studio') { showHome(); return true; }
  return false;
};

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */
function projectCardHTML(p) {
  const sc = (p.scenes && p.scenes[0]) || {};
  const b = bgInfo(sc.bg);
  const n = (p.scenes || []).length;
  const dur = projectLength(p);
  const date = new Date(p.updatedAt || Date.now()).toLocaleDateString();
  return `<div class="card">
    <div class="card-thumb" style="background:linear-gradient(150deg,${b.sky},${b.ground})">${b.icon}</div>
    <div class="card-title">${esc(p.name || 'Untitled')}</div>
    <div class="card-sub">${n} ${t('scenes', 'scene(s)')} • ${dur.toFixed(0)}s • ${esc(date)}</div>
    <div class="card-actions">
      <button class="btn primary" data-act="open-project" data-id="${esc(p.id)}">${t('open', 'Open')}</button>
      <button class="btn danger" data-act="del-project" data-id="${esc(p.id)}">${t('delete', 'Delete')}</button>
    </div>
  </div>`;
}
function characterCardHTML(c, source, id) {
  const shirt = c.shirt || '#8b6cff', pants = c.pants || '#3a2a80';
  return `<div class="card">
    <div class="card-thumb" style="--c1:${esc(shirt)};--c2:${esc(pants)};background:radial-gradient(circle at 35% 28%, ${esc(shirt)}, ${esc(pants)})">
      <span class="char-avatar" style="background:transparent;border-color:transparent;width:auto;height:auto">${charEmoji(c.type)}</span>
    </div>
    <div class="card-title">${esc(c.name || 'Character')}</div>
    <div class="card-sub">${typeLabel(c.type)} • ${esc(c.outfit || 'shirt')} ${source === 'saved' ? '• ' + t('saved', 'Saved') : '• ' + t('preset', 'Preset')}</div>
    <div class="card-actions">
      <button class="btn primary" data-act="use-char" data-source="${source}" data-id="${esc(id)}">${t('use', 'Use')}</button>
      ${source === 'saved' ? `<button class="btn danger" data-act="del-char" data-id="${esc(id)}">✕</button>` : ''}
    </div>
  </div>`;
}
function backgroundCardHTML(b) {
  return `<div class="card">
    <div class="card-thumb bg-thumb" style="background:linear-gradient(155deg,${b.sky},${b.ground})">${b.icon}</div>
    <div class="card-title">${esc(b.name)}</div>
    <div class="card-sub">3D ${t('scene', 'Scene')} • ${esc(b.light)}</div>
    <div class="card-actions"><button class="btn primary" data-act="use-bg" data-id="${esc(b.id)}">${t('use', 'Use')}</button></div>
  </div>`;
}
function templateCardHTML(tpl) {
  const b = bgInfo(tpl.bg);
  return `<div class="card">
    <div class="card-thumb bg-thumb" style="background:linear-gradient(155deg,${b.sky},${b.ground})">${tpl.icon}</div>
    <div class="card-title">${esc(tpl.name)}</div>
    <div class="card-sub">${esc(tpl.desc)} • ${tpl.dur}s</div>
    <div class="card-actions"><button class="btn primary" data-act="use-template" data-id="${esc(tpl.id)}">${t('useTemplate', 'Use template')}</button></div>
  </div>`;
}

async function refreshHome() {
  let projects = [], saved = [];
  try { projects = await dbAll('projects'); } catch (e) { projects = []; }
  try { saved = await dbAll('characters'); } catch (e) { saved = []; }
  projects.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  saved.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  STATE.projectsCache = projects;
  STATE.libCache = saved;

  $('statProjects').textContent = projects.length;
  $('statChars').textContent = CHAR_PRESETS.length + saved.length;
  $('statBgs').textContent = BACKGROUNDS.length;
  $('statTemplates').textContent = TEMPLATES.length;

  $('projectsGrid').innerHTML = projects.length
    ? projects.slice(0, 3).map(projectCardHTML).join('')
    : `<div class="empty-state">${t('emptyProjects', 'No projects yet. Tap “Create New Project” to start.')}</div>`;
  $('characterGrid').innerHTML =
    saved.map(c => characterCardHTML(c, 'saved', c.id)).join('') +
    CHAR_PRESETS.map(p => characterCardHTML(Object.assign({ name: p.name }, p.spec), 'preset', p.id)).join('');
  $('backgroundGrid').innerHTML = BACKGROUNDS.map(backgroundCardHTML).join('');
  $('templateGrid').innerHTML = TEMPLATES.map(templateCardHTML).join('');
}

function openProjectsModal() {
  const projects = (STATE.projectsCache || []).slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const html = projects.length ? projects.map(p => {
    const n = (p.scenes || []).length, dur = projectLength(p), d = new Date(p.updatedAt || Date.now()).toLocaleString();
    return `<div class="list-item">
      <div class="grow"><b>${esc(p.name || 'Untitled')}</b><div class="meta">${n} ${t('scenes', 'scene(s)')} • ${dur.toFixed(0)}s • ${esc(d)}</div></div>
      <button class="go" data-modal-act="open" data-id="${esc(p.id)}">${t('open', 'Open')}</button>
      <button data-modal-act="del" data-id="${esc(p.id)}">✕</button>
    </div>`;
  }).join('') : `<div class="empty-state">${t('emptyProjects', 'No projects yet.')}</div>`;
  openModal(t('myProjects', 'My Projects'), html);
}

/* ------------------------------------------------------------------ */
/* Project create / save / load                                        */
/* ------------------------------------------------------------------ */
async function persistProject(silent) {
  if (!P) return false;
  try {
    P.updatedAt = Date.now();
    await dbPut('projects', P);
    if (!silent) toast(t('projectSaved', 'Project saved.'));
    return true;
  } catch (e) {
    if (!silent) toast('Could not save the project: ' + (e && e.message ? e.message : 'storage error'));
    return false;
  }
}
async function createNewProject(opts) {
  opts = opts || {};
  if (exporting) { toast('Exporting... please wait.'); return; }
  if (playing) stopPlayback();
  let proj = null;
  if (opts.templateId) {
    const tpl = TEMPLATES.find(x => x.id === opts.templateId);
    if (tpl) proj = templateProject(tpl);
  }
  if (!proj) {
    proj = freshProject(opts.name);
    const sc = proj.scenes[0];
    if (opts.bg) { sc.bg = opts.bg; sc.lighting = bgInfo(opts.bg).light || 'day'; }
    if (opts.charSpec) {
      const c = makeChar(Object.assign({ name: 'Hero' }, opts.charSpec, { id: undefined }));
      sc.chars = [c];
    }
    if (opts.twoChars) {
      sc.chars.push(makeChar({ name: 'Friend', type: 'woman', outfit: 'dress', shirt: '#ff6b9a', hs: 1, keys: [{ t: 0, x: 1.4, z: 0, a: 'idle' }] }));
    }
  }
  P = normalizeProject(proj);
  si = 0; ci = 0; T = 0;
  await persistProject(true);
  showStudio();
  refreshUI();
  toast(t('newProjectCreated', 'New project created.'));
  if (opts.templateId) toast('Template loaded: ' + P.name);
}
async function openProject(id) {
  if (exporting) { toast('Exporting... please wait.'); return; }
  try {
    const p = await dbGet('projects', id);
    if (!p) { toast('Project not found.'); return; }
    if (playing) stopPlayback();
    P = normalizeProject(p);
    si = 0; ci = 0; T = 0;
    closeModal();
    showStudio();
    refreshUI();
    toast('Opened: ' + (P.name || 'Project'));
  } catch (e) { toast('Could not open the project.'); }
}
async function deleteProject(id) {
  if (exporting) return;
  if (!confirm('Delete this project permanently?')) return;
  try { await dbDelete('projects', id); } catch (e) {}
  if (P && P.id === id) { /* keep the open copy in memory */ }
  await refreshHome();
  if (!$('modal').hidden) openProjectsModal();
  toast('Project deleted.');
}
async function saveProjectAs() {
  if (!P || exporting) return;
  try {
    P.name = ($('projNameInput').value || P.name || 'My Cartoon').trim() || 'My Cartoon';
    const copy = cloneValue(P);
    copy.id = uid('p');
    copy.name = P.name + ' Copy';
    copy.createdAt = Date.now(); copy.updatedAt = Date.now();
    P = normalizeProject(copy);
    await persistProject(true);
    refreshUI();
    toast('Saved as new project.');
  } catch (e) { toast('Could not save a copy.'); }
}

/* ------------------------------------------------------------------ */
/* View switching                                                      */
/* ------------------------------------------------------------------ */
function showHome() {
  if (exporting) { toast('Exporting... please wait.'); return; }
  if (playing) stopPlayback();
  STATE.currentView = 'home';
  $('homeView').hidden = false;
  $('studioView').hidden = true;
  refreshHome();
  window.scrollTo(0, 0);
}
function showStudio() {
  if (!P) { createNewProject(); return; }
  STATE.currentView = 'studio';
  $('homeView').hidden = true;
  $('studioView').hidden = false;
  if (!engineReady) initThree();
  rebuildWorld();
  rebuildCast();
  applyViewportSize();
  refreshUI();
  setTimeout(() => { try { applyViewportSize(); syncCamUI(); } catch (e) {} }, 80);
  requestAnimationFrame(() => { try { applyViewportSize(); } catch (e) {} });
  window.scrollTo(0, 0);
}
function doRefresh() {
  rebuildWorld(); rebuildCast(); applyViewportSize(); refreshUI();
}

/* ------------------------------------------------------------------ */
/* Selection helpers                                                   */
/* ------------------------------------------------------------------ */
function sceneChars() { const sc = currentScene(); return (sc && sc.chars) || []; }
function ensureCi() {
  const n = sceneChars().length;
  if (ci >= n) ci = Math.max(0, n - 1);
  if (ci < 0) ci = 0;
}
function findKeyAt(c, t) {
  if (!c || !c.keys) return null;
  return c.keys.find(k => Math.abs(k.t - t) < 0.035) || null;
}
function evalCharAt(c, t) {
  if (!c || !c.keys || !c.keys.length) return { x: 0, z: 0, rot: 0, a: 'idle' };
  const keys = c.keys;
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const p = keys[i], n = keys[i + 1] || p;
  const span = n.t - p.t, f = span > 0.0001 ? clamp((t - p.t) / span, 0, 1) : 0;
  const x = lerp(p.x || 0, n.x != null ? n.x : (p.x || 0), f);
  const z = lerp(p.z || 0, n.z != null ? n.z : (p.z || 0), f);
  const rot = typeof p.rot === 'number' ? p.rot : 0;
  return { x, z, rot, a: p.a || 'idle' };
}
function setKeyAt(c, t, data) {
  if (!c) return null;
  t = Math.round(clamp(t, 0, 180) * 100) / 100;
  let k = findKeyAt(c, t);
  if (!k) {
    const prev = c.keys.slice().reverse().find(kk => kk.t <= t) || c.keys[0] || { x: 0, z: 0, a: 'idle' };
    k = { t, x: prev.x || 0, z: prev.z || 0, a: prev.a || 'idle' };
    if (typeof prev.rot === 'number') k.rot = prev.rot;
    c.keys.push(k);
    c.keys.sort((a, b) => a.t - b.t);
  }
  Object.assign(k, data);
  return k;
}
function deleteKeyAt(c, t) {
  if (!c || !c.keys) return false;
  const i = c.keys.findIndex(k => Math.abs(k.t - t) < 0.05);
  if (i < 0) return false;
  if (c.keys.length <= 1) return false;
  c.keys.splice(i, 1);
  return true;
}
function addCharToScene(scene, spec, x) {
  const c = makeChar(spec);
  if (!c.keys.length) c.keys = [{ t: 0, x: x || 0, z: 0, a: 'idle' }];
  else if (x != null) c.keys.forEach(k => { if (Math.abs(k.t) < 0.001) k.x = x; });
  scene.chars.push(c);
  return c;
}
function slotX(count) {
  if (count <= 0) return 0;
  return (count % 2 === 1) ? 1.7 * Math.ceil(count / 2) : -1.7 * (count / 2);
}

/* ------------------------------------------------------------------ */
/* AI: prompt -> character spec, script -> scenes                      */
/* ------------------------------------------------------------------ */
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
function capitalize(s) { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Character'; }

const COLOR_WORDS = {
  red: '#e5484d', laal: '#e5484d', lal: '#e5484d', blue: '#2f80ed', neela: '#2f80ed',
  green: '#27ae60', hara: '#27ae60', yellow: '#ffc83d', peela: '#ffc83d', pink: '#ff6b9a', gulabi: '#ff6b9a',
  purple: '#8e44ad', violet: '#8e44ad', orange: '#ff9f43', black: '#222222', kala: '#222222', white: '#f5f5f5',
  safed: '#f5f5f5', brown: '#8a5a34', golden: '#ffd24a', gold: '#ffd24a', cyan: '#5ce1e6', teal: '#1f9b9b', grey: '#8a8a95', gray: '#8a8a95'
};

function parsePromptToSpec(prompt, explicitName) {
  const raw = String(prompt || '');
  const txt = ' ' + raw.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF\s]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const toks = new Set(txt.trim().split(' '));
  const has = (...words) => words.some(w => w.includes(' ') ? txt.includes(' ' + w + ' ') : toks.has(w));
  const h = hashStr(raw || explicitName || 'character');
  const shirts = ['#e5484d', '#2f80ed', '#27ae60', '#ff6b9a', '#8b6cff', '#ff9f43', '#5ce1e6', '#f0c040'];
  const pantsCols = ['#2d3250', '#3a3a55', '#3f6fb5', '#4b2d5e', '#26324f', '#5a3a1a'];
  const skins = ['#e8b48c', '#d9a678', '#c98b5e', '#f2c9a0', '#a86b45'];
  const hairs = ['#2b1a10', '#3b2314', '#1a1a1a', '#5a3a1a', '#d8d8d8', '#8a4b2a'];
  const shoesCols = ['#222222', '#f5f5f5', '#e5484d', '#2f80ed', '#ffc83d'];

  let female = has('girl', 'woman', 'lady', 'aurat', 'mother', 'mom', 'mummy', 'amma', 'aunty', 'teacher', 'miss', 'mrs', 'ms', 'she', 'her', 'sister', 'behn', 'beti', 'daughter', 'larki', 'bachi', 'didi', 'baji', 'rani', 'queen', 'princess', 'heroine', 'sara', 'ayesha', 'fatima', 'hina', 'zara', 'maryam', 'sana', 'alia', 'amna', 'noor', 'maham', 'laiba', 'hira', 'maya', 'lily', 'anna', 'emma', 'mia', 'sofia', 'zoya', 'grandma', 'dadi', 'nani');
  let child = has('boy', 'girl', 'kid', 'child', 'bacha', 'bachi', 'beta', 'beti', 'son', 'daughter', 'larka', 'larki', 'baby', 'school');
  const alien = has('alien', 'robot', 'monster', 'fantasy', 'jinn', 'ghost', 'fairy', 'superhero', 'zorg', 'bot');
  let type = 'man';
  if (alien) type = 'alien';
  else if (child) type = female ? 'girl' : 'boy';
  else if (female) type = 'woman';

  const spec = {
    type, name: explicitName ? capitalize(explicitName) : null,
    skin: type === 'alien' ? '#7ed957' : skins[h % skins.length],
    hair: type === 'alien' ? '#3b2a8c' : hairs[(h >> 3) % hairs.length],
    shirt: shirts[h % shirts.length], pants: pantsCols[(h >> 4) % pantsCols.length],
    shoes: shoesCols[(h >> 6) % shoesCols.length], eye: '#222222',
    hs: (type === 'woman' || type === 'girl') ? 1 : 0,
    outfit: type === 'woman' || type === 'girl' ? 'dress' : 'shirt', acc: 'none'
  };
  if (has('old', 'elder', 'elderly', 'buda', 'budhi', 'grandma', 'grandpa', 'dada', 'dadi', 'nana', 'nani', 'budha')) {
    spec.hair = '#d8d8d8';
    if (type === 'man') spec.acc = 'beard';
  }
  if (has('dress', 'frock', 'gown', 'skirt')) spec.outfit = 'dress';
  else if (has('hoodie', 'sweater', 'jacket')) spec.outfit = 'hoodie';
  else if (has('suit', 'blazer', 'coat')) spec.outfit = 'suit';
  if (has('bald', 'ganja')) spec.hs = 3;
  else if (has('ponytail', 'pony tail')) spec.hs = 5;
  else if (has('bun', 'jooda', 'juda')) spec.hs = 2;
  else if (has('spiky', 'spike')) spec.hs = 4;
  else if (has('long hair', 'long', 'lambay baal', 'lambe baal')) spec.hs = 1;
  else if (has('short hair')) spec.hs = 0;
  if (has('glasses', 'chashma', 'spectacles', 'nerd')) spec.acc = 'glasses';
  else if (has('headphone', 'headphones', 'headset')) spec.acc = 'headphones';
  else if (has('crown', 'taj', 'king', 'queen', 'princess')) spec.acc = 'crown';
  else if (has('beard', 'dari', 'daarhi')) spec.acc = 'beard';
  else if (has('mustache', 'mooch', 'moustache')) spec.acc = 'mustache';
  else if (has('cap', 'topi', 'hat')) spec.acc = 'cap';

  const targets = {
    'shirt': 'shirt', 't shirt': 'shirt', 'tshirt': 'shirt', 'top': 'shirt', 'kurta': 'shirt', 'dress': 'dress',
    'hoodie': 'hoodie', 'suit': 'suit', 'pants': 'pants', 'trouser': 'pants', 'trousers': 'pants', 'jeans': 'pants',
    'shoes': 'shoes', 'shoe': 'shoes', 'hair': 'hair', 'skin': 'skin', 'eyes': 'eye', 'eye': 'eye'
  };
  const cw = Object.keys(COLOR_WORDS).sort((a, b) => b.length - a.length).map(w => w.replace(/_/g, '\\w*')).join('|');
  const re = new RegExp('\\b(' + cw + ')\\b\\s+(shirt|t shirt|tshirt|dress|hoodie|suit|kurta|top|pants|trouser|trousers|jeans|shoes|shoe|hair|skin|eyes|eye)\\b', 'gi');
  let m;
  while ((m = re.exec(txt))) {
    const col = COLOR_WORDS[m[1].toLowerCase().replace(/[^a-z]/g, '')] || COLOR_WORDS[m[1].toLowerCase()] || null;
    if (!col) continue;
    const tgt = targets[m[2].toLowerCase()] || 'shirt';
    if (tgt === 'dress') { spec.outfit = 'dress'; spec.shirt = col; }
    else if (tgt === 'hoodie') { spec.outfit = 'hoodie'; spec.shirt = col; }
    else if (tgt === 'suit') { spec.outfit = 'suit'; spec.shirt = col; }
    else spec[tgt] = col;
  }
  // "green alien" / "blue alien" also set skin
  const reAlien = new RegExp('\\b(' + cw + ')\\b\\s+(alien|robot|monster|jinn|ghost|fairy)\\b', 'gi');
  while ((m = reAlien.exec(txt))) {
    const col = COLOR_WORDS[m[1].toLowerCase().replace(/[^a-z]/g, '')] || COLOR_WORDS[m[1].toLowerCase()];
    if (col) spec.skin = col;
  }
  if (!spec.name) {
    const nm = raw.match(/\b(?:named|name is|name)\s+([A-Za-z\u0600-\u06FF]+)/i);
    if (nm) spec.name = capitalize(nm[1]);
    else spec.name = ({ man: 'Hero', woman: 'Heroine', boy: 'Kid', girl: 'Girl', alien: 'Zappy' })[type];
  }
  return spec;
}
function uniqueCharName(scene, base) {
  base = base || 'Character';
  const names = new Set((scene.chars || []).map(c => String(c.name || '').toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  let i = 2;
  while (names.has((base + ' ' + i).toLowerCase())) i++;
  return base + ' ' + i;
}

const BG_KEYWORDS = [
  ['bedroom', ['bedroom', 'bed room', 'sleep', 'so jao', 'kamra']],
  ['classroom', ['classroom', 'class', 'lesson', 'teacher', 'school class', 'sabaq', 'ustani']],
  ['school', ['school', 'college', 'campus', 'madrasa', 'aschool']],
  ['office', ['office', 'meeting', 'boss', 'desk', 'daftar', 'kaam']],
  ['village', ['village', 'gaon', 'dehat', 'khet', 'farm', 'kissan']],
  ['city', ['city', 'market', 'bazaar', 'bazar', 'street', 'sheher', 'shahr', 'mall', 'shop', 'dokan']],
  ['jungle', ['jungle', 'forest', 'tropical', 'jangal', 'rainforest']],
  ['road', ['road', 'highway', 'traffic', 'sarak', 'car', 'drive', 'station']],
  ['beach', ['beach', 'sea', 'ocean', 'samundar', 'samandar', 'sand', 'coast', 'island']],
  ['restaurant', ['restaurant', 'hotel', 'cafe', 'café', 'dhaba', 'kitchen', 'food court', 'diner']],
  ['night', ['night', 'midnight', 'raat', 'moon', 'stars', 'dark street']],
  ['home', ['home', 'house', 'living room', 'ghar', 'drawing room', 'lounge']],
  ['park', ['park', 'garden', 'bagh', 'playground', 'fountain', 'grass', 'trees']]
];
function matchBackground(text) {
  const s = ' ' + String(text || '').toLowerCase() + ' ';
  for (const [bg, words] of BG_KEYWORDS) {
    for (const w of words) if (s.includes(w)) return bg;
  }
  return 'park';
}
function detectLighting(text, bg) {
  const s = String(text || '').toLowerCase();
  if (bg === 'night' || /\b(night|raat|midnight|moon)\b/.test(s)) return 'night';
  if (/\b(sunset|sunrise|evening|shaam|sham|dusk)\b/.test(s)) return 'sunset';
  return bg === 'night' ? 'night' : 'day';
}
function detectWeather(text) {
  const s = String(text || '').toLowerCase();
  if (/\b(rain|raining|rainy|barsat|baarish|barish|storm)\b/.test(s)) return 'rain';
  if (/\b(snow|snowing|winter|barf)\b/.test(s)) return 'snow';
  return 'none';
}

function parseScriptBlocks(text) {
  const rawLines = String(text || '').replace(/\r/g, '').split('\n');
  const blocks = [];
  let cur = { title: '', bgHint: '', lines: [] };
  const push = () => { if (cur.title || cur.lines.length || cur.bgHint) blocks.push(cur); cur = { title: '', bgHint: '', lines: [] }; };
  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) continue;
    let m = line.match(/^(?:scene|منظر)\s*[:\-–]\s*(.+)$/i);
    if (m) { push(); cur.title = m[1].trim(); continue; }
    if (/^-{2,}$/.test(line) || /^\*{2,}$/.test(line) || /^={2,}$/.test(line)) { push(); continue; }
    m = line.match(/^#{1,3}\s*(.+)$/);
    if (m) { push(); cur.title = m[1].trim(); continue; }
    m = line.match(/^\[(.+)\]$/);
    if (m) { cur.bgHint += ' ' + m[1]; continue; }
    m = line.match(/^(?:bg|background|پس\s*منظر)\s*[:\-]\s*(.+)$/i);
    if (m) { cur.bgHint += ' ' + m[1]; continue; }
    cur.lines.push(line);
  }
  push();
  return blocks.filter(b => b.lines.length || b.title);
}
function parseDialogueLine(line) {
  const m = line.match(/^([^:：]{1,30})[:：]\s*(.+)$/);
  if (m) {
    let sp = m[1].trim();
    if (!/^(scene|background|bg|note|action|setting|منظر)$/i.test(sp)) return { speaker: sp, text: m[2].trim() };
  }
  return { speaker: 'Narrator', text: line };
}
function specForScriptSpeaker(speaker) {
  const spec = parsePromptToSpec(speaker, speaker);
  spec.name = capitalize(speaker);
  return spec;
}
function buildSceneFromBlock(block, index) {
  const dlg = block.lines.map(parseDialogueLine);
  const speakers = [];
  for (const d of dlg) if (!speakers.includes(d.speaker)) speakers.push(d.speaker);
  const titleText = block.bgHint + ' ' + block.title + ' ' + block.lines.join(' ');
  const bg = matchBackground(titleText);
  const light = detectLighting(titleText, bg);
  const weather = detectWeather(titleText);
  const chars = [];
  const pos = {};
  const n = speakers.length;
  const spread = n <= 1 ? 0 : Math.min(1.9, 3.8 / (n - 1));
  speakers.forEach((sp, i) => {
    const sample = dlg.find(d => d.speaker === sp).text;
    const spec = specForScriptSpeaker(sp);
    const x = n === 1 ? 0 : -((n - 1) / 2) * spread + i * spread;
    pos[sp] = x;
    spec.keys = [{ t: 0, x, z: 0, a: 'idle' }];
    chars.push(makeChar(spec));
  });
  if (!chars.length) chars.push(makeChar({ name: 'Hero', keys: [{ t: 0, x: 0, z: 0, a: 'idle' }] }));
  let tcur = 0.4;
  dlg.forEach(d => {
    const c = chars.find(ch => ch.name.toLowerCase() === d.speaker.toLowerCase()) || chars[0];
    const x = pos[d.speaker] != null ? pos[d.speaker] : 0;
    const dur = clamp(1.7 + d.text.length * 0.055, 2.2, 6.5);
    const start = Math.round(tcur * 20) / 20;
    setKeyAt(c, start, { x, z: 0, a: 'talk', say: d.text, sayDur: dur });
    setKeyAt(c, Math.round((start + dur + 0.15) * 20) / 20, { x, z: 0, a: 'idle' });
    tcur = start + dur + 0.35;
  });
  const dur = clamp(Math.ceil((tcur + 0.6) * 2) / 2, 4, 120);
  chars.forEach(ch => { setKeyAt(ch, dur, { a: 'idle' }); ch.keys.sort((a, b) => a.t - b.t); });
  const sc = makeScene({
    name: block.title || ('Scene ' + (index + 1)), bg, dur, lighting: light, weather,
    transition: 'fade', chars
  });
  return sc;
}

function generateNewCharFromPrompt() {
  if (exporting) return;
  const sc = currentScene(); if (!sc) return;
  const prompt = ($('charPrompt').value || '').trim();
  if (!prompt) { toast('Describe a character first. Example: girl with red dress and glasses'); return; }
  const spec = parsePromptToSpec(prompt);
  spec.name = uniqueCharName(sc, spec.name);
  const c = makeChar(spec);
  const x = slotX(sc.chars.length);
  c.keys = [{ t: 0, x, z: 0, a: 'idle' }];
  sc.chars.push(c);
  ci = sc.chars.length - 1;
  rebuildCast();
  refreshUI();
  toast('Character generated: ' + c.name);
  $('charPrompt').value = '';
}

function scriptToScenes() {
  if (exporting) return;
  const text = ($('scriptInput').value || '').trim();
  if (!text) { toast('Write a script first. Example: Ali: Salam everyone!'); return; }
  const blocks = parseScriptBlocks(text);
  if (!blocks.length) { toast('No dialogue found in the script.'); return; }
  const scenes = blocks.map((b, i) => buildSceneFromBlock(b, i));
  if (!P) P = freshProject();
  P.scenes = scenes;
  si = 0; ci = 0; T = 0;
  if (playing) stopPlayback();
  rebuildWorld(); rebuildCast(); applyViewportSize(); refreshUI();
  toast('Created ' + scenes.length + ' scene(s) from the script.');
  $('aiInfo').textContent = 'Generated ' + scenes.length + ' scene(s), ' + scenes.reduce((a, s) => a + s.chars.length, 0) + ' character(s), ' + scenes.reduce((a, s) => a + s.chars.reduce((b, c) => b + c.keys.filter(k => k.say).length, 0), 0) + ' dialogue line(s).';
}
function scriptToChars() {
  if (exporting) return;
  const text = ($('scriptInput').value || '').trim();
  if (!text) { toast('Write a script first.'); return; }
  const sc = currentScene(); if (!sc) return;
  const blocks = parseScriptBlocks(text);
  const speakers = [];
  blocks.forEach(b => b.lines.forEach(l => { const d = parseDialogueLine(l); if (!speakers.includes(d.speaker)) speakers.push(d.speaker); }));
  let added = 0;
  for (const sp of speakers) {
    if (sc.chars.length >= 8) break;
    if (sc.chars.some(c => c.name.toLowerCase() === sp.toLowerCase())) continue;
    const sample = (() => { for (const b of blocks) for (const l of b.lines) { const d = parseDialogueLine(l); if (d.speaker === sp) return d.text; } return ''; })();
    const spec = specForScriptSpeaker(sp);
    const c = makeChar(spec);
    const x = slotX(sc.chars.length);
    c.keys = [{ t: 0, x, z: 0, a: 'idle' }];
    sc.chars.push(c); added++;
  }
  if (added) { ci = sc.chars.length - 1; rebuildCast(); refreshUI(); toast('Added ' + added + ' character(s) from the script.'); }
  else toast('Those characters are already in this scene.');
}
function scriptToBackground() {
  if (exporting) return;
  const text = ($('scriptInput').value || '').trim();
  if (!text) { toast('Write a script first.'); return; }
  const sc = currentScene(); if (!sc) return;
  let src = text;
  const blocks = parseScriptBlocks(text);
  if (blocks.length) {
    const b = blocks[Math.min(si, blocks.length - 1)];
    src = (b.bgHint + ' ' + b.title + ' ' + b.lines.join(' '));
  }
  applyBackgroundFromText(sc, src);
  toast('Background set to ' + bgInfo(sc.bg).name);
}
function generateBgFromPrompt() {
  if (exporting) return;
  const sc = currentScene(); if (!sc) return;
  const text = ($('bgPrompt').value || '').trim();
  if (!text) { toast('Describe a background first. Example: rainy city street at night'); return; }
  applyBackgroundFromText(sc, text);
  toast('Background set to ' + bgInfo(sc.bg).name);
  $('bgPrompt').value = '';
}
function applyBackgroundFromText(sc, text) {
  sc.bg = matchBackground(text);
  sc.lighting = detectLighting(text, sc.bg);
  sc.weather = detectWeather(text);
  sc.bgImage = null; sc.bgModel = null;
  rebuildWorld(); refreshScenePanel(); updateTimeline();
  $('aiInfo').textContent = 'Background: ' + bgInfo(sc.bg).name + ' • lighting: ' + sc.lighting + ' • weather: ' + sc.weather;
}

function suggestMotionForCurrent() {
  if (exporting) return;
  const c = currentChar(); const sc = currentScene();
  if (!c || !sc) return;
  const dur = Number(sc.dur) || 8;
  const baseX = (c.keys[0] && c.keys[0].x) || 0;
  const hasSay = c.keys.some(k => k.say);
  if (hasSay) {
    const t = roundT(Math.max(0.1, Math.min(dur - 0.1, dur * 0.84)));
    let k = findKeyAt(c, t);
    if (!k) { k = { t, x: baseX, z: 0, a: 'wave' }; c.keys.push(k); c.keys.sort((a, b) => a.t - b.t); }
    else k.a = 'wave';
    if (dur > 1.2) setKeyAt(c, dur, { a: 'idle', x: (k.x != null ? k.x : baseX), z: 0 });
  } else {
    const mk = (f, x, z, a) => ({ t: roundT(Math.max(0, Math.min(dur, dur * f))), x, z, a });
    c.keys = [mk(0, baseX, 0, 'idle'), mk(0.24, baseX + 1.3, 0.2, 'walk'), mk(0.46, baseX + 1.3, 0.2, 'wave'),
      mk(0.66, baseX, 0, 'dance'), mk(0.86, baseX, 0, 'laugh'), mk(1, baseX, 0, 'idle')];
    // remove duplicate timestamps if the scene is very short
    c.keys.sort((a, b) => a.t - b.t);
    const uniq = [];
    c.keys.forEach(k => { if (!uniq.length || Math.abs(uniq[uniq.length - 1].t - k.t) > 0.02) uniq.push(k); });
    c.keys = uniq;
  }
  refreshMotionUI(); updateTimeline(); syncKeyInputs();
  toast('Movement suggested for ' + (c.name || 'character') + '.');
}
async function autoLipSync() {
  if (exporting) return;
  let voices = 0, extended = 0;
  const sc = currentScene();
  if (!sc) return;
  const allChars = [];
  P.scenes.forEach(s => s.chars.forEach(c => { if (c.voice) allChars.push({ s, c }); }));
  for (const { s, c } of allChars) {
    const info = await ensureEnvelope(c);
    if (!info) continue;
    voices++;
    const need = Math.ceil(((c.voiceStart || 0) + info.dur + 0.35) * 2) / 2;
    if (need > (s.dur || 8)) { s.dur = clamp(need, 1, 180); extended++; }
  }
  if (!voices) { toast('Add a voice to a character first.'); return; }
  refreshUI();
  toast('Lip sync ready for ' + voices + ' voice(s).' + (extended ? ' Scene length adjusted.' : ''));
  $('aiInfo').textContent = 'Auto lip sync: ' + voices + ' voice track(s) analysed. Mouth movement uses the voice volume envelope in any language.';
}

/* ------------------------------------------------------------------ */
/* Cast panel                                                          */
/* ------------------------------------------------------------------ */
let castRebuildRaf = 0;
function scheduleCastRebuild() {
  if (castRebuildRaf) return;
  castRebuildRaf = requestAnimationFrame(() => { castRebuildRaf = 0; rebuildCast(); });
}
function refreshLibSelect() {
  const sel = $('libSelect'); if (!sel) return;
  const prev = sel.value;
  const opts = [];
  CHAR_PRESETS.forEach(p => opts.push(`<option value="preset:${esc(p.id)}">${esc(p.name)} (${t('preset', 'Preset')})</option>`));
  (STATE.libCache || []).forEach(c => opts.push(`<option value="lib:${esc(c.id)}">${esc(c.name || 'Character')} (${t('saved', 'Saved')})</option>`));
  sel.innerHTML = opts.join('') || '<option value="">—</option>';
  if (prev && Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
}
function refreshCastUI() {
  const sc = currentScene(); if (!sc) return;
  ensureCi();
  const c = currentChar();
  const who = $('who');
  who.innerHTML = sc.chars.map((ch, i) => `<option value="${i}">${esc(ch.name || ('Character ' + (i + 1)))}</option>`).join('');
  who.value = String(ci);
  refreshLibSelect();
  if (!c) return;
  $('charName').value = c.name || '';
  $('charType').value = c.type || 'man';
  $('outfit').value = c.outfit || 'shirt';
  $('hs').value = String(c.hs != null ? c.hs : 0);
  $('acc').value = c.acc || 'none';
  $('headSize').value = c.headSize != null ? c.headSize : 1;
  $('eyeSize').value = c.eyeSize != null ? c.eyeSize : 1;
  $('noseSize').value = c.noseSize != null ? c.noseSize : 1;
  $('mouthSize').value = c.mouthSize != null ? c.mouthSize : 1;
  $('modelScale').value = c.modelScale != null ? c.modelScale : 1;
  $('imageScale').value = c.imageScale != null ? c.imageScale : 1;
  $('colorSkin').value = c.skin || '#e8b48c';
  $('colorHair').value = c.hair || '#2b1a10';
  $('colorShirt').value = c.shirt || '#e5484d';
  $('colorPants').value = c.pants || '#2d3250';
  $('colorShoes').value = c.shoes || '#222222';
  $('colorEye').value = c.eye || '#222222';
  $('removeModelBtn').disabled = !c.customModel;
  $('removeImgBtn').disabled = !c.customImage;
  let upInfo = '';
  if (c.customModel) upInfo = '📦 3D model is active for ' + (c.name || 'this character') + '.';
  else if (c.customImage) upInfo = '🖼 Character image is active for ' + (c.name || 'this character') + '. Use Image size to fit it.';
  $('uploadInfo').textContent = upInfo;
  $('charLibInfo').textContent = (c.customModel || c.customImage) ? 'Built-in face, hair and clothing are hidden while an upload is active.' : '';
}
function bindCastEvents() {
  $('who').addEventListener('change', () => {
    ci = clamp(Number($('who').value) || 0, 0, sceneChars().length - 1);
    refreshCastUI(); refreshMotionUI(); refreshVoiceUI(); syncKeyInputs();
  });
  $('addChar').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    const n = sc.chars.length;
    const type = n % 2 === 1 ? 'woman' : 'man';
    const spec = { name: uniqueCharName(sc, type === 'woman' ? 'Heroine' : 'Hero'), type };
    if (type === 'woman') { spec.outfit = 'dress'; spec.shirt = '#ff6b9a'; spec.hs = 1; }
    else { spec.shirt = '#2f80ed'; }
    const c = makeChar(spec);
    c.keys = [{ t: 0, x: slotX(n), z: 0, a: 'idle' }];
    sc.chars.push(c);
    ci = sc.chars.length - 1;
    rebuildCast(); refreshUI();
    toast('Character added.');
  });
  $('dupChar').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); const c = currentChar(); if (!c) return;
    const copy = cloneValue(c);
    copy.id = uid('c');
    copy.name = uniqueCharName(sc, (c.name || 'Character') + ' Copy');
    copy.keys = [{ t: 0, x: ((c.keys[0] && c.keys[0].x) || 0) + 0.9, z: 0, a: 'idle' }];
    copy.voice = null; copy.voiceName = '';
    sc.chars.push(normalizeChar(copy));
    ci = sc.chars.length - 1;
    rebuildCast(); refreshUI();
    toast('Character duplicated.');
  });
  $('delChar').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    if (sc.chars.length <= 1) { toast('A scene needs at least one character.'); return; }
    sc.chars.splice(ci, 1);
    ci = clamp(ci, 0, sc.chars.length - 1);
    rebuildCast(); refreshUI();
    toast('Character deleted.');
  });
  $('charName').addEventListener('input', () => {
    const c = currentChar(); if (!c) return;
    c.name = $('charName').value.slice(0, 24) || 'Character';
    const opt = $('who').querySelector('option[value="' + ci + '"]');
    if (opt) opt.textContent = c.name;
  });
  $('charType').addEventListener('change', () => {
    const c = currentChar(); if (!c) return;
    c.type = $('charType').value;
    if (c.type === 'alien' && c.skin === '#e8b48c') { c.skin = '#7ed957'; $('colorSkin').value = c.skin; }
    rebuildCast(); refreshCastUI();
  });
  const bindSelect = (id, field, cast) => {
    $(id).addEventListener('change', () => {
      const c = currentChar(); if (!c) return;
      c[field] = $(id).value;
      if (cast) rebuildCast();
    });
  };
  bindSelect('outfit', 'outfit', true);
  bindSelect('acc', 'acc', true);
  $('hs').addEventListener('change', () => { const c = currentChar(); if (c) { c.hs = Number($('hs').value) || 0; rebuildCast(); } });
  const bindRange = (id, field) => {
    $(id).addEventListener('input', () => {
      const c = currentChar(); if (!c) return;
      c[field] = Number($(id).value);
      if (field === 'modelScale' && c.customModel) scheduleCastRebuild();
      else if (field !== 'modelScale') scheduleCastRebuild();
    });
  };
  bindRange('headSize', 'headSize'); bindRange('eyeSize', 'eyeSize'); bindRange('noseSize', 'noseSize'); bindRange('mouthSize', 'mouthSize'); bindRange('modelScale', 'modelScale'); bindRange('imageScale', 'imageScale');
  const bindColor = (id, field) => {
    $(id).addEventListener('input', () => {
      const c = currentChar(); if (!c) return;
      c[field] = $(id).value;
      scheduleCastRebuild();
    });
  };
  bindColor('colorSkin', 'skin'); bindColor('colorHair', 'hair'); bindColor('colorShirt', 'shirt');
  bindColor('colorPants', 'pants'); bindColor('colorShoes', 'shoes'); bindColor('colorEye', 'eye');
  $('genCharBtn').addEventListener('click', generateNewCharFromPrompt);
  $('charPrompt').addEventListener('keydown', e => { if (e.key === 'Enter') generateNewCharFromPrompt(); });
  $('charModelFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    const c = currentChar(); if (!c || !f) return;
    if (exporting) { toast('Exporting... please wait.'); e.target.value = ''; return; }
    c.customModel = f; c.modelScale = c.modelScale || 1; c.customImage = null;
    rebuildCast(); refreshCastUI();
    toast('3D character added. It replaces the built-in body.');
    e.target.value = '';
  });
  $('removeModelBtn').addEventListener('click', () => {
    const c = currentChar(); if (!c || !c.customModel) return;
    c.customModel = null; rebuildCast(); refreshCastUI(); toast('3D model removed.');
  });
  $('charImgFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    const c = currentChar(); if (!c || !f) return;
    if (exporting) { toast('Exporting... please wait.'); e.target.value = ''; return; }
    if (f.type && !/^image\//.test(f.type)) { toast('Please choose an image file (PNG or JPG).'); e.target.value = ''; return; }
    c.customImage = f; c.imageName = f.name || ''; c.imageScale = c.imageScale || 1; c.customModel = null;
    rebuildCast(); refreshCastUI();
    toast('Character image added. It is now on the stage.');
    e.target.value = '';
  });
  $('removeImgBtn').addEventListener('click', () => {
    const c = currentChar(); if (!c || !c.customImage) return;
    c.customImage = null; c.imageName = ''; rebuildCast(); refreshCastUI(); toast('Character image removed.');
  });
  $('addLibBtn').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    const val = $('libSelect').value;
    if (!val) return;
    let spec = null;
    if (val.startsWith('preset:')) {
      const p = CHAR_PRESETS.find(x => x.id === val.slice(7));
      if (p) spec = Object.assign({ name: p.name }, p.spec);
    } else if (val.startsWith('lib:')) {
      const saved = (STATE.libCache || []).find(x => x.id === val.slice(4));
      if (saved) spec = Object.assign({}, saved);
    }
    if (!spec) return;
    spec.id = undefined; spec.voice = null; spec.voiceName = '';
    spec.name = uniqueCharName(sc, spec.name || 'Character');
    const c = makeChar(spec);
    c.keys = [{ t: 0, x: slotX(sc.chars.length), z: 0, a: 'idle' }];
    sc.chars.push(c);
    ci = sc.chars.length - 1;
    rebuildCast(); refreshUI();
    toast('Added ' + c.name + ' from library.');
  });
  $('saveLibBtn').addEventListener('click', async () => {
    const c = currentChar(); if (!c) return;
    try {
      const copy = cloneValue(c);
      copy.id = uid('lib');
      copy.voice = null; copy.voiceName = ''; copy.voiceStart = 0;
      copy.keys = [{ t: 0, x: 0, z: 0, a: 'idle' }];
      copy.savedAt = Date.now();
      copy.name = c.name || 'Character';
      await dbPut('characters', copy);
      STATE.libCache.push(copy);
      refreshLibSelect();
      toast('Saved “' + copy.name + '” to your character library.');
    } catch (e) { toast('Could not save character to library.'); }
  });
}

/* ------------------------------------------------------------------ */
/* Motion panel                                                        */
/* ------------------------------------------------------------------ */
function buildAnimButtons() {
  const wrap = $('animButtons');
  wrap.innerHTML = ANIMS.map(a => `<button type="button" data-anim="${a.id}"><span>${a.icon}</span>${esc(a.label)}</button>`).join('');
  wrap.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    if (exporting) return;
    const c = currentChar(); if (!c) return;
    const id = b.getAttribute('data-anim');
    setKeyAt(c, T, { a: id });
    refreshMotionUI(); updateTimeline(); syncKeyInputs();
  }));
}
function refreshMotionUI() {
  const c = currentChar();
  if (!c) return;
  const cur = evalCharAt(c, T);
  document.querySelectorAll('#animButtons button').forEach(b => b.classList.toggle('on', b.getAttribute('data-anim') === cur.a));
  const list = $('keysList');
  const keys = c.keys || [];
  list.innerHTML = keys.map((k, i) => {
    const extras = [];
    if (typeof k.rot === 'number' && Math.abs(k.rot) > 0.001) extras.push('rot ' + deg(k.rot) + '°');
    if (k.say) extras.push('💬 ' + esc(k.say.slice(0, 28)));
    return `<div class="list-item">
      <span class="tag">${k.t.toFixed(2)}s</span>
      <span class="grow">${esc(animLabel(k.a))} • x ${(k.x || 0).toFixed(1)} z ${(k.z || 0).toFixed(1)} ${extras.join(' • ')}</span>
      <button data-del-key="${i}">✕</button>
    </div>`;
  }).join('') || '<div class="hint">No keys.</div>';
}
function syncKeyInputs() {
  const c = currentChar(); if (!c) return;
  const ev = evalCharAt(c, T);
  const kx = $('keyX'), kz = $('keyZ'), kr = $('keyRot');
  if (kx) kx.value = (Math.round(ev.x * 100) / 100).toFixed(2);
  if (kz) kz.value = (Math.round(ev.z * 100) / 100).toFixed(2);
  if (kr) kr.value = String(deg(ev.rot));
}
function applyKeyInputs(updateAnim) {
  const c = currentChar(); if (!c) return;
  const x = Number($('keyX').value) || 0;
  const z = Number($('keyZ').value) || 0;
  const rot = (Number($('keyRot').value) || 0) * Math.PI / 180;
  const existing = findKeyAt(c, T);
  const data = { x, z, rot };
  if (!existing) data.a = evalCharAt(c, T).a;
  setKeyAt(c, T, data);
  refreshMotionUI(); updateTimeline(); syncKeyInputs();
}
function bindMotionEvents() {
  $('addKeyBtn').addEventListener('click', () => { if (exporting) return; applyKeyInputs(); toast('Key added at ' + T.toFixed(2) + 's.'); });
  $('updateKeyBtn').addEventListener('click', () => { if (exporting) return; applyKeyInputs(); toast('Key updated.'); });
  $('delKeyBtn').addEventListener('click', () => {
    if (exporting) return;
    const c = currentChar(); if (!c) return;
    if (deleteKeyAt(c, T)) { refreshMotionUI(); updateTimeline(); syncKeyInputs(); toast('Key deleted.'); }
    else toast(c.keys.length <= 1 ? 'Keep at least one key.' : 'No key at this time.');
  });
  $('clearKeysBtn').addEventListener('click', () => {
    if (exporting) return;
    const c = currentChar(); if (!c) return;
    const ev = evalCharAt(c, T);
    c.keys = [{ t: 0, x: ev.x, z: ev.z, a: 'idle' }];
    refreshMotionUI(); updateTimeline(); syncKeyInputs(); toast('Keys cleared.');
  });
  $('suggestMotionBtnA').addEventListener('click', suggestMotionForCurrent);
  $('suggestMotionBtnB').addEventListener('click', suggestMotionForCurrent);
  $('keysList').addEventListener('click', e => {
    const btn = e.target.closest('[data-del-key]'); if (!btn) return;
    if (exporting) return;
    const i = Number(btn.getAttribute('data-del-key'));
    const c = currentChar(); if (!c) return;
    if (c.keys.length <= 1) { toast('Keep at least one key.'); return; }
    c.keys.splice(i, 1);
    refreshMotionUI(); updateTimeline(); syncKeyInputs();
  });
}
window.moveCharAtTime = function (idx, x, z) {
  const sc = currentScene(); if (!sc) return;
  const c = sc.chars[idx]; if (!c) return;
  ci = idx;
  setKeyAt(c, T, { x, z });
  const kx = $('keyX'), kz = $('keyZ');
  if (kx) kx.value = x.toFixed(2);
  if (kz) kz.value = z.toFixed(2);
  scheduleMotionUI();
};
let motionUiRaf = 0;
function scheduleMotionUI() {
  if (motionUiRaf) return;
  motionUiRaf = requestAnimationFrame(() => { motionUiRaf = 0; refreshMotionUI(); updateTimeline(); });
}

/* ------------------------------------------------------------------ */
/* Voice panel                                                         */
/* ------------------------------------------------------------------ */
function updateRecUI() {
  const b = $('recBtn'); if (!b) return;
  const recording = STATE.recMedia && STATE.recMedia.state === 'recording';
  b.textContent = recording ? t('stopRecord', '⏹ Stop recording') : t('record', '🎙 Record voice');
  b.style.background = recording ? 'linear-gradient(135deg,#ff5d6c,#c92a45)' : '';
  b.style.color = recording ? '#fff' : '';
}
function refreshVoiceUI() {
  ensureCi();
  const c = currentChar(); const sc = currentScene();
  if (!c || !sc) return;
  $('voiceWho').textContent = c.name || 'Character';
  $('voiceStart').value = c.voiceStart != null ? c.voiceStart : 0;
  $('voiceVol').value = c.voiceVol != null ? c.voiceVol : 1;
  const cachedEnv = c.voice ? envCache.get(c.voice) : null;
  const info = c.voice ? ('Voice: ' + (c.voiceName || 'recorded audio') + (cachedEnv ? ' • ' + cachedEnv.dur.toFixed(1) + 's • lip sync ready' : '') + ' • starts at ' + Number(c.voiceStart || 0).toFixed(1) + 's' + (badAudio.has(c.voice) ? ' • could not decode' : '')) : 'No voice assigned to this character yet.';
  $('voiceInfo').textContent = info;
  if (c.voice && !envCache.has(c.voice) && !badAudio.has(c.voice)) {
    const cid = c.id;
    ensureEnvelope(c).then(env => {
      if (!env || !P) return;
      const cur = currentChar();
      if (cur && cur.id === cid && cur.voice) {
        $('voiceInfo').textContent = 'Voice: ' + (cur.voiceName || 'audio') + ' • ' + env.dur.toFixed(1) + 's • starts at ' + Number(cur.voiceStart || 0).toFixed(1) + 's • lip sync ready';
      }
    }).catch(() => {});
  }
  $('musicName').textContent = P.music ? (P.musicName || 'Music track') : '—';
  $('musicVol').value = P.musicVol != null ? P.musicVol : 0.35;
  renderSfxList();
  updateRecUI();
}
function renderSfxList() {
  const sc = currentScene(); if (!sc) return;
  const list = $('sfxList');
  list.innerHTML = (sc.sfx || []).map((s, i) => `<div class="list-item">
    <span class="tag">${Number(s.t || 0).toFixed(2)}s</span>
    <span class="grow">${s.blob ? '📎 ' : '🔊 '}${esc(s.name || sfxLabel(s.id))}</span>
    <button data-del-sfx="${i}">✕</button>
  </div>`).join('') || '<div class="hint">No sound effects in this scene.</div>';
}
async function assignVoice(c, blob, name) {
  if (!c || !blob) return;
  const wasNew = !c.voice;
  c.voice = blob;
  c.voiceName = name || 'Voice';
  if (wasNew && T > 0.2) { c.voiceStart = roundT(T); }
  let info = null;
  try { info = await ensureEnvelope(c); } catch (e) {}
  if (info) {
    const sc = currentScene();
    const need = Math.ceil(((c.voiceStart || 0) + info.dur + 0.35) * 2) / 2;
    if (sc && need > (sc.dur || 8)) {
      sc.dur = clamp(need, 1, 180);
      if ($('durInput')) $('durInput').value = sc.dur;
      toast('Scene length extended to ' + sc.dur + 's for the voice.');
    }
  }
  if (playing) stopPlayback();
  refreshVoiceUI(); updateTimeline();
  toast(t('voiceAdded', 'Voice added. Lip sync is ready.'));
}
async function toggleRecord() {
  if (exporting) return;
  const active = STATE.recMedia && STATE.recMedia.state === 'recording';
  if (active) {
    try { STATE.recMedia.stop(); } catch (e) {}
    return;
  }
  const c = currentChar(); if (!c) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Microphone recording is not supported in this WebView. Use Upload voice instead.'); return; }
  if (!window.MediaRecorder) { toast('Audio recording is not supported on this device. Use Upload voice instead.'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    let mime = '';
    for (const ty of types) { try { if (MediaRecorder.isTypeSupported(ty)) { mime = ty; break; } } catch (e) {} }
    const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    STATE.recStream = stream; STATE.recMedia = rec; STATE.recChunks = []; STATE.recCharId = c.id;
    rec.ondataavailable = e => { if (e.data && e.data.size) STATE.recChunks.push(e.data); };
    rec.onstop = async () => {
      const chunks = STATE.recChunks.slice();
      const charId = STATE.recCharId;
      const type = (rec.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm').split(';')[0];
      try { stream.getTracks().forEach(tr => tr.stop()); } catch (e) {}
      STATE.recMedia = null; STATE.recStream = null; STATE.recChunks = []; STATE.recCharId = null;
      updateRecUI();
      const curScene = currentScene();
      const ch = curScene && curScene.chars.find(x => x.id === charId);
      if (ch && chunks.length) {
        const blob = new Blob(chunks, { type });
        await assignVoice(ch, blob, 'Recording ' + new Date().toLocaleTimeString());
      } else {
        toast('Recording was empty.');
      }
    };
    rec.start();
    updateRecUI();
    toast('Recording voice... tap Stop when done.');
  } catch (e) {
    toast('Allow microphone access to record voice. You can also upload an audio file.');
    STATE.recMedia = null; updateRecUI();
  }
}
function bindVoiceEvents() {
  $('recBtn').addEventListener('click', toggleRecord);
  $('voiceFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const c = currentChar(); if (!c) return;
    assignVoice(c, f, f.name);
    e.target.value = '';
  });
  $('voiceStart').addEventListener('change', () => {
    const c = currentChar(); if (!c) return;
    c.voiceStart = Math.max(0, Number($('voiceStart').value) || 0);
    refreshVoiceUI(); updateTimeline();
  });
  $('voiceVol').addEventListener('input', () => { const c = currentChar(); if (c) c.voiceVol = Number($('voiceVol').value); });
  $('testVoiceBtn').addEventListener('click', async () => {
    const c = currentChar(); if (!c || !c.voice) { toast('Add or record a voice for this character first.'); return; }
    if (exporting) return;
    if (playing) stopPlayback();
    T = Math.max(0, Number(c.voiceStart) || 0);
    syncKeyInputs();
    await startPlayback(false);
  });
  $('clearVoiceBtn').addEventListener('click', () => {
    const c = currentChar(); if (!c) return;
    c.voice = null; c.voiceName = ''; c.voiceStart = 0;
    refreshVoiceUI(); updateTimeline(); toast('Voice removed.');
  });
  $('musicFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    P.music = f; P.musicName = f.name;
    refreshVoiceUI(); toast('Background music added.');
    e.target.value = '';
  });
  $('clearMusicBtn').addEventListener('click', () => { P.music = null; P.musicName = ''; refreshVoiceUI(); toast('Music removed.'); });
  $('musicVol').addEventListener('input', () => { P.musicVol = Number($('musicVol').value); });
  $('addSfxBtn').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    const id = $('sfxType').value;
    const at = Math.max(0, Number($('sfxTime').value) || 0);
    sc.sfx.push({ t: roundT(at), id, name: sfxLabel(id), blob: null, vol: 0.8 });
    renderSfxList(); updateTimeline();
    toast(sfxLabel(id) + ' added at ' + roundT(at).toFixed(2) + 's.');
  });
  $('sfxFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const sc = currentScene(); if (!sc) return;
    const at = Math.max(0, Number($('sfxTime').value) || 0);
    sc.sfx.push({ t: roundT(at), id: 'custom', name: f.name, blob: f, vol: 0.8 });
    renderSfxList(); updateTimeline(); toast('Sound effect added.');
    e.target.value = '';
  });
  $('sfxList').addEventListener('click', e => {
    const btn = e.target.closest('[data-del-sfx]'); if (!btn) return;
    const sc = currentScene(); if (!sc) return;
    sc.sfx.splice(Number(btn.getAttribute('data-del-sfx')), 1);
    renderSfxList(); updateTimeline();
  });
}

/* ------------------------------------------------------------------ */
/* Scene panel                                                         */
/* ------------------------------------------------------------------ */
function setCamKeyAt(sc, time, cam) {
  if (!sc) return;
  const t = roundT(time);
  const data = {
    t, yaw: Number(cam.yaw) || 0, pitch: Number(cam.pitch) || 0, zoom: Number(cam.zoom) || 10,
    tx: Number(cam.tx) || 0, ty: Number(cam.ty != null ? cam.ty : 1.35), tz: Number(cam.tz) || 0
  };
  const k = (sc.camKeys || []).find(x => Math.abs(x.t - t) < 0.035);
  if (k) Object.assign(k, data);
  else sc.camKeys.push(data);
  sc.camKeys.sort((a, b) => a.t - b.t);
}
function refreshCamKeyInfo() {
  const sc = currentScene(); if (!sc) return;
  const n = (sc.camKeys || []).length;
  $('camKeyInfo').textContent = n ? (n + ' camera key(s). Camera keys override the manual camera during playback.') : 'No camera keys. Manual camera is used for the whole scene.';
}
function refreshScenePanel() {
  const sc = currentScene(); if (!sc) return;
  const sel = $('sceneSel');
  sel.innerHTML = P.scenes.map((s, i) => `<option value="${i}">${i + 1}. ${esc(s.name || 'Scene')} (${s.dur || 8}s)</option>`).join('');
  sel.value = String(si);
  $('sceneName').value = sc.name || '';
  const bgSel = $('bgSel');
  if (!bgSel.options.length) bgSel.innerHTML = BACKGROUNDS.map(b => `<option value="${b.id}">${b.icon} ${esc(b.name)}</option>`).join('');
  bgSel.value = sc.bg;
  $('durInput').value = sc.dur || 8;
  $('lightSel').value = sc.lighting || 'day';
  $('weatherSel').value = sc.weather || 'none';
  $('transSel').value = sc.transition || 'fade';
  if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
  $('camYaw').value = sc.cam.yaw != null ? sc.cam.yaw : DEFAULT_CAM.yaw;
  $('camPitch').value = sc.cam.pitch != null ? sc.cam.pitch : DEFAULT_CAM.pitch;
  $('camZoom').value = sc.cam.zoom != null ? sc.cam.zoom : DEFAULT_CAM.zoom;
  $('camTY').value = sc.cam.ty != null ? sc.cam.ty : DEFAULT_CAM.ty;
  refreshCamKeyInfo();
}
function syncCamUI() {
  const sc = currentScene(); if (!sc || !sc.cam) return;
  const set = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
  set('camYaw', sc.cam.yaw != null ? sc.cam.yaw : DEFAULT_CAM.yaw);
  set('camPitch', sc.cam.pitch != null ? sc.cam.pitch : DEFAULT_CAM.pitch);
  set('camZoom', sc.cam.zoom != null ? sc.cam.zoom : DEFAULT_CAM.zoom);
  set('camTY', sc.cam.ty != null ? sc.cam.ty : DEFAULT_CAM.ty);
}
window.syncCamUI = syncCamUI;
window.onSceneChanged = function () {
  if (!P) return;
  refreshUI();
  syncCamUI();
};
window.onCharacterSelected = function (idx) {
  ci = idx;
  refreshCastUI(); refreshMotionUI(); refreshVoiceUI(); syncKeyInputs();
};
window.onTransport = function () {
  updatePlayUI();
  if (!playing) syncKeyInputs();
};

function updateSceneCam(key, value) {
  const sc = currentScene(); if (!sc) return;
  if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
  sc.cam[key] = value;
  if (sc.camKeys && sc.camKeys.length) { setCamKeyAt(sc, T, sc.cam); refreshCamKeyInfo(); updateTimeline(); }
}
function setCameraPreset(kind) {
  const sc = currentScene(); if (!sc) return;
  if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
  const cam = sc.cam;
  if (kind === 'close') { cam.zoom = 5.2; cam.pitch = 0.14; cam.ty = 1.55; cam.tx = 0; cam.tz = 0; }
  else if (kind === 'wide') { cam.zoom = 15; cam.pitch = 0.28; cam.ty = 1.35; cam.tx = 0; cam.tz = 0; }
  else { Object.assign(cam, DEFAULT_CAM); }
  if (sc.camKeys && sc.camKeys.length) { setCamKeyAt(sc, T, cam); refreshCamKeyInfo(); updateTimeline(); }
  syncCamUI();
}
function bindSceneEvents() {
  $('sceneSel').addEventListener('change', () => {
    if (exporting) return;
    loadScene(Number($('sceneSel').value) || 0);
    ci = 0;
    refreshUI(); syncCamUI();
  });
  $('addSceneBtn').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    const n = P.scenes.length + 1;
    const newSc = makeScene({ name: 'Scene ' + n, bg: sc.bg, lighting: sc.lighting, weather: 'none', dur: 8, chars: [makeChar({ name: 'Hero', x: 0 })] });
    P.scenes.splice(si + 1, 0, newSc);
    si = si + 1; ci = 0; T = 0;
    if (playing) stopPlayback();
    rebuildWorld(); rebuildCast(); applyViewportSize(); refreshUI(); syncCamUI();
    toast('Scene added.');
  });
  $('copySceneBtn').addEventListener('click', () => {
    const sc = currentScene(); if (!sc) return;
    STATE.clipboardScene = cloneValue(sc);
    toast('Scene copied.');
  });
  $('pasteSceneBtn').addEventListener('click', () => {
    if (exporting) return;
    if (!STATE.clipboardScene) { toast('Copy a scene first.'); return; }
    const copy = cloneValue(STATE.clipboardScene);
    copy.id = uid('s');
    const normalized = normalizeProject({ id: 'tmp', scenes: [copy], ratio: '16/9' }).scenes[0];
    normalized.name = (normalized.name || 'Scene') + ' Copy';
    P.scenes.splice(si + 1, 0, normalized);
    si = si + 1; ci = 0; T = 0;
    if (playing) stopPlayback();
    rebuildWorld(); rebuildCast(); applyViewportSize(); refreshUI(); syncCamUI();
    toast('Scene pasted.');
  });
  $('delSceneBtn').addEventListener('click', () => {
    if (exporting) return;
    if (P.scenes.length <= 1) { toast('A project needs at least one scene.'); return; }
    P.scenes.splice(si, 1);
    si = clamp(si, 0, P.scenes.length - 1); ci = 0; T = 0;
    if (playing) stopPlayback();
    rebuildWorld(); rebuildCast(); applyViewportSize(); refreshUI(); syncCamUI();
    toast('Scene deleted.');
  });
  $('sceneName').addEventListener('input', () => {
    const sc = currentScene(); if (!sc) return;
    sc.name = $('sceneName').value.slice(0, 30) || 'Scene';
    const opt = $('sceneSel').querySelector('option[value="' + si + '"]');
    if (opt) opt.textContent = (si + 1) + '. ' + sc.name + ' (' + (sc.dur || 8) + 's)';
    updateTimeline();
  });
  $('bgSel').addEventListener('change', () => {
    const sc = currentScene(); if (!sc) return;
    sc.bg = $('bgSel').value;
    sc.bgImage = null; sc.bgModel = null;
    sc.lighting = bgInfo(sc.bg).light || 'day';
    rebuildWorld(); refreshScenePanel(); updateTimeline();
    if ($('bgPrompt')) $('bgPrompt').value = '';
  });
  $('durInput').addEventListener('change', () => {
    const sc = currentScene(); if (!sc) return;
    sc.dur = clamp(Number($('durInput').value) || 8, 1, 180);
    $('durInput').value = sc.dur;
    refreshScenePanel(); updateTimeline();
  });
  $('lightSel').addEventListener('change', () => {
    const sc = currentScene(); if (!sc) return;
    sc.lighting = $('lightSel').value;
    rebuildWorld();
  });
  $('weatherSel').addEventListener('change', () => {
    const sc = currentScene(); if (!sc) return;
    sc.weather = $('weatherSel').value;
    rebuildWorld();
  });
  $('transSel').addEventListener('change', () => { const sc = currentScene(); if (sc) { sc.transition = $('transSel').value; updateTimeline(); } });
  $('bgImgFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; const sc = currentScene(); if (!f || !sc) return;
    sc.bgImage = f; rebuildWorld(); refreshScenePanel(); toast('Background image imported.');
    e.target.value = '';
  });
  $('clearBgImgBtn').addEventListener('click', () => { const sc = currentScene(); if (!sc) return; sc.bgImage = null; rebuildWorld(); refreshScenePanel(); toast('Background image removed.'); });
  $('bgModelFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; const sc = currentScene(); if (!f || !sc) return;
    sc.bgModel = f; rebuildWorld(); refreshScenePanel(); toast('3D background imported.');
    e.target.value = '';
  });
  $('clearBgModelBtn').addEventListener('click', () => { const sc = currentScene(); if (!sc) return; sc.bgModel = null; rebuildWorld(); refreshScenePanel(); toast('3D background removed.'); });
  const camBind = (id, key, isNum) => {
    $(id).addEventListener('input', () => {
      const sc = currentScene(); if (!sc) return;
      updateSceneCam(key, isNum ? Number($(id).value) : $(id).value);
    });
  };
  camBind('camYaw', 'yaw', true); camBind('camPitch', 'pitch', true); camBind('camZoom', 'zoom', true); camBind('camTY', 'ty', true);
  $('camKeyAddBtn').addEventListener('click', () => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    if (!sc.cam) sc.cam = Object.assign({}, DEFAULT_CAM);
    setCamKeyAt(sc, T, sc.cam);
    refreshCamKeyInfo(); updateTimeline();
    toast('Camera key added at ' + T.toFixed(2) + 's.');
  });
  $('camKeysClearBtn').addEventListener('click', () => {
    const sc = currentScene(); if (!sc) return;
    sc.camKeys = []; refreshCamKeyInfo(); updateTimeline(); toast('Camera keys cleared.');
  });
  $('camCloseBtn').addEventListener('click', () => setCameraPreset('close'));
  $('camWideBtn').addEventListener('click', () => setCameraPreset('wide'));
  $('camResetBtn').addEventListener('click', () => setCameraPreset('reset'));
}

/* ------------------------------------------------------------------ */
/* Timeline & transport                                                */
/* ------------------------------------------------------------------ */
function updateTimeline() {
  if (!P) return;
  const sc = currentScene(); if (!sc) return;
  $('sceneStrip').innerHTML = P.scenes.map((s, i) => `<button type="button" class="scene-chip ${i === si ? 'on' : ''}" data-scene="${i}">${i + 1}. ${esc(s.name || 'Scene')} · ${s.dur || 8}s</button>`).join('');
  $('sceneStrip').querySelectorAll('[data-scene]').forEach(b => b.addEventListener('click', () => {
    if (exporting) return;
    const idx = Number(b.getAttribute('data-scene')) || 0;
    if (idx === si) return;
    loadScene(idx); ci = 0; refreshUI(); syncCamUI();
  }));
  const dur = Number(sc.dur) || 8;
  const c = currentChar();
  const marks = [];
  if (c) (c.keys || []).forEach(k => marks.push(`<span class="key-marker char" style="left:${clamp(k.t / dur * 100, 0, 100)}%" title="Key ${k.t.toFixed(2)}s"></span>`));
  (sc.camKeys || []).forEach(k => marks.push(`<span class="key-marker cam" style="left:${clamp(k.t / dur * 100, 0, 100)}%" title="Camera ${k.t.toFixed(2)}s"></span>`));
  (sc.chars || []).forEach(ch => { if (ch.voice) marks.push(`<span class="key-marker voice" style="left:${clamp((ch.voiceStart || 0) / dur * 100, 0, 100)}%" title="Voice ${esc(ch.name)}"></span>`); });
  (sc.sfx || []).forEach(s => marks.push(`<span class="key-marker sfx" style="left:${clamp((s.t || 0) / dur * 100, 0, 100)}%" title="${esc(s.name || 'SFX')}"></span>`));
  $('keyTrack').innerHTML = marks.join('') + `<span id="playhead" style="position:absolute;top:0;bottom:0;width:2px;background:var(--pink);left:${clamp(T / dur * 100, 0, 100)}%;pointer-events:none"></span>`;
  $('tlSceneInfo').textContent = 'Scene ' + (si + 1) + '/' + P.scenes.length + ' • ' + dur.toFixed(1) + 's • ' + (c ? c.keys.length : 0) + ' ' + t('keyCount', 'keys');
  const sl = $('timeSlider'); sl.max = String(dur);
  $('timeLabel').textContent = T.toFixed(1) + ' / ' + dur.toFixed(1) + 's';
}
function updatePlayUI() {
  const pb = $('playBtn'); if (!pb) return;
  pb.textContent = playing ? '⏸' : '▶';
  pb.disabled = exporting;
  $('playAllBtn').disabled = exporting;
  $('stopBtn').disabled = false;
  const eb = $('exportBtn');
  if (eb) { eb.disabled = exporting; eb.textContent = exporting ? '⏳ Exporting...' : t('exportVideo', '🎬 Export video'); }
  const badge = $('recordBadge'); if (badge) badge.hidden = !exporting;
}
function bindTransportEvents() {
  $('playBtn').addEventListener('click', async () => {
    if (exporting) return;
    if (playing) { stopPlayback(); return; }
    await startPlayback(false);
  });
  $('playAllBtn').addEventListener('click', async () => {
    if (exporting) return;
    if (playing) { stopPlayback(); return; }
    await startPlayback(true);
  });
  $('stopBtn').addEventListener('click', () => {
    if (exporting) { toast('Exporting... please wait.'); return; }
    if (playing) stopPlayback();
    T = 0;
    updateTimeline(); syncKeyInputs(); refreshMotionUI();
  });
  $('timeSlider').addEventListener('input', () => {
    if (exporting) return;
    if (playing) stopPlayback();
    T = clamp(Number($('timeSlider').value) || 0, 0, Number(currentScene().dur) || 8);
    $('timeLabel').textContent = T.toFixed(1) + ' / ' + (Number(currentScene().dur) || 8).toFixed(1) + 's';
    syncKeyInputs(); refreshMotionUI(); updateTimeline();
  });
  $('keyTrack').addEventListener('click', e => {
    if (exporting) return;
    const sc = currentScene(); if (!sc) return;
    const r = e.currentTarget.getBoundingClientRect();
    const f = clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
    if (playing) stopPlayback();
    T = clamp(f * (Number(sc.dur) || 8), 0, Number(sc.dur) || 8);
    syncKeyInputs(); refreshMotionUI(); updateTimeline();
  });
}

/* ------------------------------------------------------------------ */
/* AI panel                                                            */
/* ------------------------------------------------------------------ */
function bindAIEvents() {
  $('scriptToScenesBtn').addEventListener('click', scriptToScenes);
  $('scriptToCharsBtn').addEventListener('click', scriptToChars);
  $('scriptToBgBtn').addEventListener('click', scriptToBackground);
  $('genBgBtn').addEventListener('click', generateBgFromPrompt);
  $('bgPrompt').addEventListener('keydown', e => { if (e.key === 'Enter') generateBgFromPrompt(); });
  $('autoLipBtn').addEventListener('click', autoLipSync);
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */
function switchTab(id) {
  STATE.tab = id;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.getAttribute('data-tab') === id));
  document.querySelectorAll('#panels .panel').forEach(p => p.classList.toggle('on', p.getAttribute('data-panel') === id));
  if (id === 'export') { try { applyViewportSize(); } catch (e) {} }
}
function bindTabs() {
  document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => switchTab(b.getAttribute('data-tab'))));
}

/* ------------------------------------------------------------------ */
/* Export / save UI                                                    */
/* ------------------------------------------------------------------ */
function refreshExportUI() {
  if (!P) return;
  $('projNameInput').value = P.name || '';
  $('ratioSel').value = P.ratio || '16/9';
  updatePlayUI();
}
function bindExportEvents() {
  $('projNameInput').addEventListener('input', () => { if (P) P.name = $('projNameInput').value.slice(0, 40) || 'My Cartoon'; });
  $('ratioSel').addEventListener('change', () => {
    if (!P) return;
    P.ratio = $('ratioSel').value;
    applyViewportSize();
    updateTimeline();
  });
  $('saveProjBtn').addEventListener('click', async () => {
    if (!P || exporting) return;
    P.name = ($('projNameInput').value || 'My Cartoon').slice(0, 40) || 'My Cartoon';
    if (await persistProject(false)) refreshHome();
  });
  $('saveAsBtn').addEventListener('click', saveProjectAs);
  $('newProjBtn').addEventListener('click', () => createNewProject());
  $('exportBtn').addEventListener('click', async () => {
    if (!P || exporting) return;
    if (playing) stopPlayback();
    try { await startExport(Number($('qualitySel').value) || 720); }
    catch (e) { toast('Could not start export: ' + (e && e.message ? e.message : 'error')); }
  });
  $('shareBtn').addEventListener('click', shareLastVideo);
  $('myProjectsBtn2').addEventListener('click', openProjectsModal);
  $('homeBtn2').addEventListener('click', showHome);
}

/* ------------------------------------------------------------------ */
/* Global refresh                                                      */
/* ------------------------------------------------------------------ */
function refreshUI() {
  if (!P) return;
  ensureCi();
  refreshScenePanel();
  refreshCastUI();
  refreshMotionUI();
  refreshVoiceUI();
  refreshExportUI();
  updateTimeline();
  updatePlayUI();
  $('aiInfo').textContent = t('aiReady', 'AI tools ready. All on-device and free.');
}

/* ------------------------------------------------------------------ */
/* Home / navigation events                                            */
/* ------------------------------------------------------------------ */
function bindNavEvents() {
  $('menuBtn').addEventListener('click', showHome);
  $('brandBtn').addEventListener('click', showHome);
  $('projectsBtn').addEventListener('click', async () => { await refreshHome(); openProjectsModal(); });
  $('viewAllProjectsBtn').addEventListener('click', async () => { await refreshHome(); openProjectsModal(); });
  $('newProjectBtn').addEventListener('click', () => createNewProject());
  $('studioBtn').addEventListener('click', () => { if (P) showStudio(); else createNewProject(); });
  $('langBtn').addEventListener('click', () => {
    STATE.lang = STATE.lang === 'ur' ? 'en' : 'ur';
    localStorage.setItem('cs_lang', STATE.lang);
    applyI18n();
    refreshHome();
    if (P) refreshUI();
  });
  $('themeBtn').addEventListener('click', () => {
    STATE.theme = STATE.theme === 'dark' ? 'light' : 'dark';
    document.body.setAttribute('data-theme', STATE.theme);
    localStorage.setItem('cs_theme', STATE.theme);
    $('themeBtn').textContent = STATE.theme === 'dark' ? '☀' : '🌙';
  });
  $('modalClose').addEventListener('click', closeModal);
  $('modal').addEventListener('click', e => { if (e.target === $('modal')) closeModal(); });

  $('homeView').addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const act = btn.getAttribute('data-act'), id = btn.getAttribute('data-id');
    if (act === 'open-project') openProject(id);
    else if (act === 'del-project') deleteProject(id);
    else if (act === 'use-bg') createNewProject({ bg: id });
    else if (act === 'use-template') createNewProject({ templateId: id });
    else if (act === 'use-char') {
      const source = btn.getAttribute('data-source');
      let spec = null;
      if (source === 'preset') {
        const p = CHAR_PRESETS.find(x => x.id === id);
        if (p) spec = Object.assign({ name: p.name }, p.spec);
      } else {
        const c = (STATE.libCache || []).find(x => x.id === id);
        if (c) { spec = Object.assign({}, c); spec.voice = null; spec.voiceName = ''; }
      }
      if (spec) createNewProject({ charSpec: spec });
    } else if (act === 'del-char') {
      if (!confirm('Remove this character from your library?')) return;
      try { await dbDelete('characters', id); } catch (err) {}
      await refreshHome();
      toast('Character removed from library.');
    }
  });
  $('modalBody').addEventListener('click', e => {
    const btn = e.target.closest('[data-modal-act]'); if (!btn) return;
    const act = btn.getAttribute('data-modal-act'), id = btn.getAttribute('data-id');
    if (act === 'open') openProject(id);
    else if (act === 'del') deleteProject(id);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */
async function initApp() {
  document.body.setAttribute('data-theme', STATE.theme);
  $('themeBtn').textContent = STATE.theme === 'dark' ? '☀' : '🌙';
  applyI18n();
  buildAnimButtons();
  bindNavEvents();
  bindTabs();
  bindTransportEvents();
  bindCastEvents();
  bindMotionEvents();
  bindVoiceEvents();
  bindSceneEvents();
  bindAIEvents();
  bindExportEvents();
  await refreshHome();
  $('aiInfo').textContent = t('aiReady', 'AI tools ready. All on-device and free.');
}

document.addEventListener('DOMContentLoaded', () => {
  initApp().catch(err => { console.error(err); toast('Startup error: ' + (err && err.message ? err.message : err)); });
});
