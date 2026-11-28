/* ═══════════════════════════════════════════════════════════
   DocuDoctor — front-end application
   Depends on lang-data.js (SAMPLES, LANG_CONFIG, _detectCore).
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ── Helpers ───────────────────────────────────────────── */
const $ = (id) => document.getElementById(id);

const store = {
  get(key, fallback = null) { try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } },
};

function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function debounce(fn, ms) {
  let t = null;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

function emptyState(icon, title, text) {
  return `<div class="empty"><span class="big">${icon}</span><b>${escapeHtml(title)}</b><br>${text}</div>`;
}

function skeleton() { return '<div class="skeleton"><i></i><i></i><i></i></div>'; }

/* ── Application state ─────────────────────────────────── */
const state = {
  lang: 'python',
  detected: null,        // last auto-detection result { lang, confidence, alt }
  langLocked: false,     // true when the user picked a language manually (or loaded a known file type)
  lockLabel: 'Manual',
  issues: [],
  filter: 'all',
  preFix: null,          // editor content before the last heal (for Undo)
  lastPatched: '',
  lastDiffRaw: '',
};

let auditSeq = 0;
let aiSeq = 0;

/* ═══════════════════════════════════════════════════════════
   THEME
   ═══════════════════════════════════════════════════════════ */
let themePref = 'system';

function resolveDark(mode) {
  return mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function setTheme(mode, notify = true) {
  themePref = ['system', 'dark', 'light'].includes(mode) ? mode : 'system';
  store.set('docudoctor_theme', themePref);
  const dark = resolveDark(themePref);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');

  const icons = { system: '💻', dark: '🌙', light: '☀️' };
  const labels = { system: 'System', dark: 'Dark', light: 'Light' };
  $('themeBtnIcon').textContent = icons[themePref];
  $('themeBtnLabel').textContent = labels[themePref];
  [['system', 'themeOptSystem'], ['dark', 'themeOptDark'], ['light', 'themeOptLight']].forEach(([m, id]) => {
    $(id).classList.toggle('active', m === themePref);
  });
  if (notify) { showToast(`${icons[themePref]} ${labels[themePref]} theme`, 'cyan'); Sfx.play('click'); }
}

function initTheme() {
  setTheme(store.get('docudoctor_theme', 'system'), false);
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => { if (themePref === 'system') setTheme('system', false); };
  if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);

  const menu = $('themeMenu');
  const btn = $('themeBtn');
  const close = () => { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menu.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  });
  $('themeOptSystem').addEventListener('click', () => { setTheme('system'); close(); });
  $('themeOptDark').addEventListener('click', () => { setTheme('dark'); close(); });
  $('themeOptLight').addEventListener('click', () => { setTheme('light'); close(); });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target) && e.target !== btn) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

/* ═══════════════════════════════════════════════════════════
   SOUND EFFECTS (Web Audio)
   Browsers keep audio suspended until the user interacts with the page.
   The engine therefore (1) creates the AudioContext lazily, (2) unlocks it on
   the first real gesture, and (3) silently skips any sound while it is still
   suspended instead of queueing it — queued sounds used to all fire at once.
   ═══════════════════════════════════════════════════════════ */
const Sfx = (() => {
  let ctx = null;
  let master = null;
  let enabled = store.get('docudoctor_sfx', 'on') !== 'off';

  function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 20; comp.ratio.value = 6;
      master = ctx.createGain();
      master.gain.value = 0.55;
      comp.connect(master);
      master.connect(ctx.destination);
      ctx._bus = comp;
    } catch (e) { ctx = null; }
    return ctx;
  }

  /** Must be called from a user gesture. Resolves true when audio is running. */
  function unlock() {
    const c = ensure();
    if (!c) return Promise.resolve(false);
    if (c.state === 'running') return Promise.resolve(true);
    return c.resume().then(() => c.state === 'running').catch(() => false);
  }

  function blip(t, freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ctx._bus);
    osc.start(t); osc.stop(t + dur + 0.03);
  }

  const patterns = {
    click:   (t) => blip(t, 920, 0.05, 'sine', 0.09),
    toggle:  (t) => { blip(t, 520, 0.07, 'triangle', 0.1); blip(t + 0.07, 780, 0.09, 'triangle', 0.1); },
    detect:  (t) => { blip(t, 660, 0.09, 'triangle', 0.11); blip(t + 0.08, 990, 0.14, 'triangle', 0.11); },
    start:   (t) => blip(t, 260, 0.26, 'sine', 0.1, 840),
    success: (t) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(t + i * 0.08, f, 0.24, 'sine', 0.12)),
    heal:    (t) => [659.25, 880, 1174.66, 1567.98].forEach((f, i) => blip(t + i * 0.065, f, 0.3, 'triangle', 0.1)),
    warn:    (t) => { blip(t, 392, 0.12, 'triangle', 0.1); blip(t + 0.13, 330, 0.18, 'triangle', 0.1); },
    error:   (t) => { blip(t, 196, 0.16, 'square', 0.05); blip(t + 0.14, 147, 0.26, 'square', 0.05); },
    welcome: (t) => [293.66, 440, 587.33].forEach((f, i) => blip(t + i * 0.09, f, 0.32, 'sine', 0.11)),
  };

  function play(name) {
    if (!enabled) return;
    const c = ensure();
    if (!c) return;
    if (c.state !== 'running') { c.resume().catch(() => {}); return; }   // skip, never queue
    const fn = patterns[name];
    if (fn) { try { fn(c.currentTime + 0.01); } catch (e) { /* ignore */ } }
  }

  function renderToggle() {
    const btn = $('soundToggleBtn');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(enabled));
    $('sfxLabel').textContent = enabled ? 'Sound on' : 'Sound off';
    $('sfxIconOn').classList.toggle('hidden', !enabled);
    $('sfxIconOff').classList.toggle('hidden', enabled);
  }

  function setEnabled(on) {
    enabled = !!on;
    store.set('docudoctor_sfx', enabled ? 'on' : 'off');
    renderToggle();
    if (enabled) unlock().then((ok) => { if (ok) play('toggle'); });
  }

  function init() {
    renderToggle();
    $('soundToggleBtn').addEventListener('click', () => setEnabled(!enabled));
    // Unlock audio on the first genuine user gesture.
    const events = ['pointerdown', 'keydown', 'touchend'];
    const once = () => { unlock(); events.forEach((ev) => window.removeEventListener(ev, once, true)); };
    events.forEach((ev) => window.addEventListener(ev, once, true));
  }

  return { init, play, unlock, setEnabled, isEnabled: () => enabled };
})();

/* ═══════════════════════════════════════════════════════════
   TOASTS + LOADING STATE
   ═══════════════════════════════════════════════════════════ */
function showToast(message, color = 'cyan') {
  const box = $('toastBox');
  const colors = { cyan: 'var(--accent)', emerald: 'var(--ok)', red: 'var(--bad)', amber: 'var(--warn)', fuchsia: '#d946ef', gray: 'var(--text-faint)' };
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<i style="background:${colors[color] || colors.cyan}"></i><span>${escapeHtml(message)}</span>`;
  box.appendChild(el);
  while (box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, 3200);
}

const loading = { count: 0, stageTimer: null };

function beginBusy(btn) {
  loading.count++;
  $('topProgress').classList.add('active');
  if (btn) { btn.classList.add('is-loading'); btn.disabled = true; }
}

function endBusy(btn) {
  loading.count = Math.max(0, loading.count - 1);
  if (loading.count === 0) $('topProgress').classList.remove('active');
  if (btn) { btn.classList.remove('is-loading'); btn.disabled = false; }
}

function startStages(stages) {
  stopStages();
  const el = $('stageText');
  let i = 0;
  el.textContent = stages[0];
  loading.stageTimer = setInterval(() => { i = (i + 1) % stages.length; el.textContent = stages[i]; }, 750);
}

function stopStages(finalText) {
  if (loading.stageTimer) { clearInterval(loading.stageTimer); loading.stageTimer = null; }
  if (finalText !== undefined) $('stageText').textContent = finalText;
}

/* ═══════════════════════════════════════════════════════════
   LANGUAGE DETECTION + SELECTION
   ═══════════════════════════════════════════════════════════ */
function quickDetect(code) {
  // Fallback for very short snippets that the scorer cannot rank confidently.
  if (/^\s*print\s*\(/m.test(code) || /^\s*def\s+\w+/m.test(code)) return 'python';
  if (/console\.(log|error)\s*\(/.test(code)) return 'javascript';
  if (/System\.out\.print/.test(code)) return 'java';
  if (/\bfmt\.Print/.test(code)) return 'go';
  if (/^#!.*\b(ba|z)?sh\b/m.test(code)) return 'bash';
  if (/^\s*SELECT\b[\s\S]*\bFROM\b/i.test(code)) return 'sql';
  if (/\b(?:int|void|char|float|double|long)\s+\w+\s*\([^)]*\)\s*\{/.test(code)) return 'c';
  return null;
}

/** Returns { lang, confidence (0-1), alt } or null when nothing can be inferred. */
function detectLanguage(code) {
  if (!code || !code.trim()) return null;
  const core = _detectCore(code);
  if (!core) return null;
  if (core.bestScore <= 10) {
    const quick = quickDetect(code);
    return quick ? { lang: quick, confidence: 0.55, alt: null } : null;
  }
  const gap = core.bestScore - Math.max(core.secondScore, 0);
  let confidence = 0.42 + Math.min(core.bestScore, 60) / 120 + Math.min(gap, 40) / 100;
  confidence = Math.max(0.4, Math.min(0.99, confidence));
  return { lang: core.best, confidence, alt: core.second };
}

function detectLanguageFromCode(code) {  // kept for compatibility with older callers
  const res = detectLanguage(code);
  return res ? res.lang : null;
}

function populateLanguageSelect() {
  const sel = $('languageSelect');
  sel.innerHTML = Object.entries(LANG_CONFIG)
    .map(([key, c]) => `<option value="${key}">${c.icon} ${escapeHtml(c.label)}</option>`).join('');
  sel.value = state.lang;
}

function populateStyleSelect(lang) {
  const conf = LANG_CONFIG[lang] || LANG_CONFIG.python;
  const sel = $('docStyle');
  const prev = sel.value;
  let html = '';
  if (lang === 'python') html += '<option value="auto">Auto-detect style</option>';
  html += conf.styles.map((n, i) => `<option value="${conf.styleValues[i]}">${escapeHtml(n)}</option>`).join('');
  sel.innerHTML = html;
  const values = Array.from(sel.options).map((o) => o.value);
  sel.value = values.includes(prev) ? prev : values[0];
}

function detectDocStyle(code, lang) {
  if (lang === 'python') {
    if (/(:param\s+\w+:|:return:|:rtype:)/.test(code)) return 'sphinx';
    if (/\b(Parameters|Returns)\s*\r?\n\s*-{3,}/.test(code)) return 'numpy';
    return 'google';
  }
  const conf = LANG_CONFIG[lang];
  return (conf && conf.styleValues && conf.styleValues[0]) ? conf.styleValues[0] : 'jsdoc';
}

function currentStyle(code) {
  const v = $('docStyle').value;
  return (!v || v === 'auto') ? detectDocStyle(code, state.lang) : v;
}

function setBlankLanguageState() {
  state.detected = null;
  const pod = $('detectedLangPod');
  pod.classList.add('blank');
  $('detectedLangText').textContent = 'Awaiting code';
  $('detectedLangConf').classList.add('hidden');
  $('detectedLangLock').classList.add('hidden');
  $('fileIcon').textContent = '📄';
  $('fileNameDisplay').textContent = 'untitled';
  $('statusBarLang').textContent = 'BLANK';
  $('fileTab').classList.remove('ready');
}

function applyLanguage(lang, opts = {}) {
  const conf = LANG_CONFIG[lang] || LANG_CONFIG.python;
  state.lang = LANG_CONFIG[lang] ? lang : 'python';

  $('languageSelect').value = state.lang;
  $('detectedLangPod').classList.remove('blank');
  $('detectedLangText').textContent = `${conf.icon} ${conf.label}`;

  const confEl = $('detectedLangConf');
  if (typeof opts.confidence === 'number') {
    const pct = Math.round(opts.confidence * 100);
    confEl.textContent = opts.confidence < 0.6 ? `likely · ${pct}%` : `${pct}%`;
    confEl.classList.toggle('low', opts.confidence < 0.6);
    confEl.classList.remove('hidden');
  } else {
    confEl.classList.add('hidden');
  }
  const lockEl = $('detectedLangLock');
  lockEl.textContent = state.lockLabel;
  lockEl.classList.toggle('hidden', !state.langLocked);

  $('fileIcon').textContent = conf.icon;
  if (!opts.keepFileName) $('fileNameDisplay').textContent = conf.name;
  $('statusBarLang').textContent = conf.label.toUpperCase();
  $('fileTab').classList.add('ready');
  populateStyleSelect(state.lang);
}

function flashLanguagePod() {
  const pod = $('detectedLangPod');
  pod.classList.add('flash');
  setTimeout(() => pod.classList.remove('flash'), 900);
}

/** Compatibility wrapper (also used by tests / older callers). */
function onLanguageChange(lang, autoLoad = true) {
  applyLanguage(lang, {});
  if (autoLoad) {
    $('codeEditor').value = SAMPLES[lang] || SAMPLES.python;
    onEditorChanged();
    flashEditor();
    auditCode();
  }
}

/** Detect from the editor contents and update the UI. Returns the language or null. */
function autoDetect({ announce = true } = {}) {
  const code = $('codeEditor').value;
  if (!code.trim()) { setBlankLanguageState(); return null; }
  if (state.langLocked) return state.lang;

  const res = detectLanguage(code);
  if (!res) return null;

  const changed = !state.detected || res.lang !== state.lang;
  state.detected = res;
  applyLanguage(res.lang, { confidence: res.confidence });
  if (announce && changed) {
    flashLanguagePod();
    Sfx.play('detect');
    showToast(`🔍 Detected ${LANG_CONFIG[res.lang].label} (${Math.round(res.confidence * 100)}%)`, 'cyan');
  }
  return res.lang;
}

/* ═══════════════════════════════════════════════════════════
   EDITOR
   ═══════════════════════════════════════════════════════════ */
const LINE_H = 20;

function updateGutter() {
  const ed = $('codeEditor');
  const lines = ed.value.split('\n').length || 1;
  const marks = state.lineMarks || {};
  let html = '';
  for (let i = 1; i <= lines; i++) {
    const m = marks[i];
    html += `<div${m ? ` class="mark-${m}"` : ''}>${i}</div>`;
  }
  $('gutter').innerHTML = html;
  $('gutter').scrollTop = ed.scrollTop;
  $('lineCountDisplay').textContent = `Lines: ${lines}`;
  $('charCountDisplay').textContent = `Chars: ${ed.value.length}`;
  $('editorEmpty').classList.toggle('hidden', ed.value.length > 0);
}

function markGutter(issues) {
  const marks = {};
  (issues || []).forEach((iss) => {
    const sev = String(iss.severity || '').toUpperCase();
    const cls = sev === 'ERROR' ? 'error' : (sev === 'WARNING' ? 'warning' : null);
    if (!cls || !iss.line) return;
    if (marks[iss.line] !== 'error') marks[iss.line] = cls;
  });
  state.lineMarks = marks;
  updateGutter();
}

function onEditorChanged() {
  state.lineMarks = {};      // line numbers shift as the user edits, so stale marks are dropped
  updateGutter();
}

function flashEditor() {
  const w = $('editorWrap');
  w.classList.add('flash');
  setTimeout(() => w.classList.remove('flash'), 500);
}

function jumpToLine(line) {
  const ed = $('codeEditor');
  const n = Math.max(1, parseInt(line, 10) || 1);
  const lines = ed.value.split('\n');
  let start = 0;
  for (let i = 0; i < Math.min(n - 1, lines.length); i++) start += lines[i].length + 1;
  const end = start + (lines[Math.min(n - 1, lines.length - 1)] || '').length;
  ed.focus();
  ed.setSelectionRange(start, end);
  ed.scrollTop = Math.max(0, (n - 4) * LINE_H);
  $('gutter').scrollTop = ed.scrollTop;
  Sfx.play('click');
}

function clearEditor() {
  $('codeEditor').value = '';
  state.langLocked = false;
  state.preFix = null;
  state.lineMarks = {};
  updateGutter();
  resetDashboard();
  $('diffSection').classList.add('hidden');
  setBlankLanguageState();
  populateStyleSelect(state.lang);
  Sfx.play('click');
  showToast('Editor cleared', 'gray');
}

const EXT_TO_LANG = {
  py: 'python', pyw: 'python', java: 'java',
  cpp: 'cpp', hpp: 'cpp', cc: 'cpp', cxx: 'cpp', hxx: 'cpp',
  c: 'c', h: 'c', js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  go: 'go', rs: 'rust', cs: 'csharp', php: 'php', rb: 'ruby', swift: 'swift',
  kt: 'kotlin', kts: 'kotlin', dart: 'dart', scala: 'scala', sc: 'scala',
  r: 'r', sql: 'sql', sh: 'bash', bash: 'bash', zsh: 'bash',
  ps1: 'powershell', psm1: 'powershell', pl: 'perl', pm: 'perl',
  lua: 'lua', hs: 'haskell', ex: 'elixir', exs: 'elixir', jl: 'julia',
  sol: 'solidity', m: 'objc', mm: 'objc', groovy: 'groovy',
  html: 'html', htm: 'html', css: 'css', scss: 'css', yml: 'yaml', yaml: 'yaml', json: 'json',
};

function loadFile(file) {
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { showToast('File is larger than 2 MB', 'amber'); Sfx.play('warn'); return; }
  const name = file.name;
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const reader = new FileReader();
  reader.onerror = () => { showToast('Could not read that file', 'red'); Sfx.play('error'); };
  reader.onload = (e) => {
    const content = String(e.target.result || '');
    let lang = EXT_TO_LANG[ext];
    const ambiguous = !lang || ext === 'h' || ext === 'm';
    if (ambiguous) {
      const res = detectLanguage(content);
      if (res) lang = res.lang;
    }
    $('codeEditor').value = content;
    state.preFix = null;
    state.langLocked = !!lang && !ambiguous;
    state.lockLabel = 'From file';
    applyLanguage(lang || 'python', { confidence: ambiguous ? undefined : 1, keepFileName: true });
    $('fileNameDisplay').textContent = name;
    onEditorChanged();
    flashEditor();
    showToast(`Loaded ${name}`, 'emerald');
    Sfx.play('detect');
    auditCode();
  };
  reader.readAsText(file);
}

function loadExample() {
  const order = ['python', 'c', 'cpp', 'java'];
  state.exampleIdx = ((state.exampleIdx ?? -1) + 1) % order.length;
  const lang = order[state.exampleIdx];
  $('codeEditor').value = SAMPLES[lang];
  state.langLocked = false;
  state.preFix = null;
  onEditorChanged();
  flashEditor();
  autoDetect({ announce: true });
  auditCode();
}

function initEditor() {
  const ed = $('codeEditor');
  ed.value = '';

  ed.addEventListener('scroll', () => { $('gutter').scrollTop = ed.scrollTop; });

  const onInput = debounce(() => { autoDetect({ announce: true }); }, 450);
  ed.addEventListener('input', () => { onEditorChanged(); onInput(); });

  // Paste: detect immediately, then continue straight into the audit.
  ed.addEventListener('paste', () => {
    state.langLocked = false;
    setTimeout(() => {
      onEditorChanged();
      autoDetect({ announce: true });
      if (ed.value.trim().length > 20) auditCode();
    }, 30);
  });

  // Drag & drop: files are loaded; dropped text is handled by the textarea itself.
  const wrap = $('editorWrap');
  ['dragenter', 'dragover'].forEach((ev) => wrap.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.add('dragover'); }));
  ['dragleave', 'drop'].forEach((ev) => wrap.addEventListener(ev, () => wrap.classList.remove('dragover')));
  wrap.addEventListener('drop', (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) { e.preventDefault(); loadFile(f); return; }
    state.langLocked = false;
    setTimeout(() => { onEditorChanged(); autoDetect({ announce: true }); if (ed.value.trim().length > 20) auditCode(); }, 30);
  });

  // Tab inserts spaces; Esc releases focus so keyboard users can leave the editor.
  ed.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      const s = ed.selectionStart, en = ed.selectionEnd;
      ed.value = ed.value.slice(0, s) + '    ' + ed.value.slice(en);
      ed.selectionStart = ed.selectionEnd = s + 4;
      onEditorChanged();
    } else if (e.key === 'Escape') {
      ed.blur();
    }
  });

  $('uploadBtn').addEventListener('click', () => { Sfx.play('click'); $('fileInput').click(); });
  $('fileInput').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
  $('exampleBtn').addEventListener('click', loadExample);
  $('clearBtn').addEventListener('click', clearEditor);

  // Manual language override.
  $('languageSelect').addEventListener('change', (e) => {
    state.langLocked = true;
    state.lockLabel = 'Manual';
    applyLanguage(e.target.value, {});
    Sfx.play('click');
    showToast(`Language set to ${LANG_CONFIG[e.target.value].label}`, 'cyan');
    if ($('codeEditor').value.trim()) auditCode();
  });
}

/* ═══════════════════════════════════════════════════════════
   API
   ═══════════════════════════════════════════════════════════ */
async function postJSON(url, payload) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  let data = null;
  try { data = await res.json(); } catch (e) { /* non-JSON error body */ }
  return { ok: res.ok, status: res.status, data };
}

function errorDetail(r, fallback) {
  const d = r && r.data && r.data.detail;
  if (typeof d === 'string') return d;
  if (Array.isArray(d) && d[0] && d[0].msg) return d[0].msg;
  return fallback;
}

/* ═══════════════════════════════════════════════════════════
   AUDIT
   ═══════════════════════════════════════════════════════════ */
async function auditCode() {
  const code = $('codeEditor').value;
  if (!code.trim()) { showToast('Paste or upload some code first', 'amber'); Sfx.play('warn'); return; }

  autoDetect({ announce: true });
  const seq = ++auditSeq;
  const lang = state.lang;
  const btn = $('auditBtn');

  beginBusy(btn);
  Sfx.play('start');
  startStages(['Parsing syntax tree…', 'Scoring documentation coverage…', 'Estimating Big-O complexity…', 'Checking style conventions…']);
  $('scoreRing').classList.add('scanning');
  $('issuesContainer').innerHTML = skeleton();
  $('complexityFnList').innerHTML = skeleton();
  $('styleIssueList').innerHTML = skeleton();

  try {
    const [a, c, s] = await Promise.all([
      postJSON('/api/audit', { code, language: lang }),
      postJSON('/api/complexity', { code, language: lang }),
      postJSON('/api/style', { code, language: lang }),
    ]);
    if (seq !== auditSeq) return;   // a newer audit has started; ignore this response

    if (!a.ok || !a.data) {
      const msg = errorDetail(a, 'The audit failed.');
      resetDashboard();
      stopStages(`Audit failed: ${msg}`);
      showToast(msg, 'red');
      Sfx.play('error');
      return;
    }

    state.issues = a.data.issues || [];
    markGutter(state.issues);
    renderDashboard(a.data);
    renderIssues();
    renderMetrics(a.data);
    if (c.ok && c.data) renderComplexity(c.data);
    else $('complexityFnList').innerHTML = emptyState('⚠️', 'Complexity unavailable', escapeHtml(errorDetail(c, 'The estimator could not process this code.')));
    if (s.ok && s.data) renderStyle(s.data);
    else $('styleIssueList').innerHTML = emptyState('⚠️', 'Style check unavailable', escapeHtml(errorDetail(s, 'The style analyser could not process this code.')));

    const styleTxt = s.ok && s.data ? `${s.data.style_score}%` : '--';
    stopStages(`Audit complete · ${state.issues.length} issue${state.issues.length === 1 ? '' : 's'} found`);
    showToast(`Audit ✓ Health ${a.data.score}% · MI ${a.data.maintainability_index}% · Style ${styleTxt}`, 'emerald');
    Sfx.play(a.data.score >= 60 ? 'success' : 'warn');

    runAiDeepReview(true);   // fire-and-forget so the AI tab is fresh
  } catch (err) {
    if (seq !== auditSeq) return;
    resetDashboard();
    stopStages('Could not reach the server.');
    showToast('Error connecting to server: ' + err.message, 'red');
    Sfx.play('error');
  } finally {
    if (seq === auditSeq) $('scoreRing').classList.remove('scanning');
    endBusy(btn);
  }
}

/* ── Rendering ─────────────────────────────────────────── */
function animateNumber(el, to, ms = 800, decimals = 0) {
  const from = parseFloat(el.dataset.v) || 0;
  const start = performance.now();
  const target = Number(to);
  if (!isFinite(target)) { el.textContent = String(to); return; }
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (from + (target - from) * eased).toFixed(decimals);
    if (p < 1) requestAnimationFrame(step); else { el.dataset.v = String(target); el.textContent = target.toFixed(decimals); }
  };
  requestAnimationFrame(step);
}

function renderDashboard(data) {
  const color = data.color || 'var(--accent)';
  const ring = $('circleProgress');
  ring.style.strokeDasharray = `${Math.max(0, Math.min(100, data.score))} 100`;
  ring.style.stroke = color;
  ring.style.color = color;

  animateNumber($('scoreVal'), data.score, 900, Number.isInteger(data.score) ? 0 : 1);
  const gl = $('gradeLetter');
  gl.textContent = data.grade;
  gl.style.color = color;

  const badge = $('gradeBadge');
  badge.textContent = `${data.label} (Grade ${data.grade})`;
  badge.style.color = color;
  badge.style.borderColor = `${color}55`;
  badge.style.backgroundColor = `${color}18`;

  $('statFuncsQuick').textContent = `${data.total_functions} fn`;
  $('statMiQuick').textContent = `${data.maintainability_index} (${data.maintainability_grade})`;
  $('statComplexityQuick').textContent = `${data.avg_complexity} avg`;

  const n = state.issues.length;
  $('issueCountBadge').textContent = `${n} issue${n === 1 ? '' : 's'}`;
  $('countAll').textContent = n;
  $('countError').textContent = state.issues.filter((i) => i.severity === 'ERROR').length;
  $('countWarning').textContent = state.issues.filter((i) => i.severity === 'WARNING').length;
  $('tabCountIssues').textContent = n;
}

function renderMetrics(data) {
  $('statMaintainability').textContent = `${data.maintainability_index} / 100`;
  $('statMiGrade').textContent = `Grade ${data.maintainability_grade}`;
  $('miBar').style.width = `${Math.max(0, Math.min(100, data.maintainability_index))}%`;

  const avg = Number(data.avg_complexity) || 1;
  $('statComplexity').textContent = data.avg_complexity;
  const cs = $('complexityStatus');
  if (avg <= 5) { cs.textContent = 'Low risk'; cs.style.color = 'var(--ok)'; }
  else if (avg <= 10) { cs.textContent = 'Moderate'; cs.style.color = 'var(--warn)'; }
  else { cs.textContent = 'High risk'; cs.style.color = 'var(--bad)'; }

  const total = data.total_functions || 0;
  $('statFuncs').textContent = total;
  $('statDocs').textContent = `${data.documented_functions}/${total}`;
  $('statTyped').textContent = `${data.typed_returns}/${total}`;
  $('statCoverage').textContent = total ? `${Math.round((data.documented_functions / total) * 100)}%` : '--';
}

function setFilter(filter) {
  state.filter = filter;
  [['all', 'filterAll'], ['error', 'filterError'], ['warning', 'filterWarning']].forEach(([f, id]) => {
    $(id).classList.toggle('active', f === filter);
  });
  Sfx.play('click');
  renderIssues();
}

function renderIssues() {
  const box = $('issuesContainer');
  let list = state.issues;
  if (state.filter === 'error') list = list.filter((i) => i.severity === 'ERROR');
  else if (state.filter === 'warning') list = list.filter((i) => i.severity === 'WARNING');

  if (!list.length) {
    box.innerHTML = state.issues.length
      ? emptyState('🔎', 'Nothing matches this filter', 'Try another filter above.')
      : emptyState('✨', 'All documented, typed and clean!', 'No documentation issues were found.');
    return;
  }

  box.innerHTML = list.map((iss, idx) => {
    const sev = String(iss.severity || 'INFO').toUpperCase();
    const tagCls = sev === 'ERROR' ? 'err' : (sev === 'WARNING' ? 'warn' : 'info');
    let fix = '';
    if (iss.can_fix) {
      const lbl = iss.issue_type === 'Mutable Default Arg' ? 'Heal mutable default'
        : iss.issue_type === 'Missing Return Type' ? 'Infer return type' : 'Inject docstring';
      fix = `<button type="button" class="fix" data-fix="${escapeHtml(iss.entity)}">⚡ ${lbl}</button>`;
    }
    return `
      <div class="issue sev-${sev}" data-line="${iss.line}" style="animation-delay:${Math.min(idx, 12) * 30}ms" title="Click to jump to line ${iss.line}">
        <div class="issue-top">
          <span class="tag ${tagCls}">L${iss.line}</span>
          <span class="ent">${escapeHtml(iss.entity)}</span>
          <span class="tag">${escapeHtml(iss.entity_type)}</span>
          <span class="kind">${escapeHtml(iss.issue_type)}</span>
        </div>
        <p>${escapeHtml(iss.message)}</p>
        <div class="tip">💡 ${escapeHtml(iss.recommendation)}</div>
        ${fix}
      </div>`;
  }).join('');
}

/* Big-O → rough wall-clock estimate (assumes ~10^8 simple operations per second) */
function opsFor(bigO, n) {
  const s = String(bigO || '').toLowerCase().replace(/\s+/g, '').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^');
  if (/^o\(1\)$/.test(s)) return 1;
  if (/^o\(logn\)$/.test(s)) return Math.log2(n);
  if (/^o\(n\*?logn\)$/.test(s)) return n * Math.log2(n);
  if (/^o\(n\)$/.test(s)) return n;
  let m = s.match(/^o\(n\^(\d+)\)$/);
  if (m) return Math.pow(n, parseInt(m[1], 10));
  if (/^o\(n\*n\)$/.test(s)) return n * n;
  if (/^o\(2\^n\)$/.test(s)) return Math.pow(2, n);
  if (/^o\(n!\)$/.test(s)) return Infinity;
  return null;
}

function humanTime(ops) {
  if (ops === null) return 'n/a';
  const sec = ops / 1e8;
  if (!isFinite(sec) || sec > 3.15e17) return 'never finishes';
  if (sec < 0.001) return '< 1 ms';
  if (sec < 1) return `${Math.round(sec * 1000)} ms`;
  if (sec < 60) return `${sec.toFixed(1)} s`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)} min`;
  if (sec < 86400) return `${(sec / 3600).toFixed(1)} h`;
  if (sec < 3.15e7) return `${(sec / 86400).toFixed(1)} days`;
  return `${(sec / 3.15e7).toExponential(1)} years`;
}

function renderSpeedScale(overallTime) {
  const el = $('speedScale');
  const sizes = [1000, 10000, 1000000];
  if (opsFor(overallTime, 10) === null) {
    el.innerHTML = `<h4>Practical execution speed</h4><small>No time estimate for <b>${escapeHtml(overallTime)}</b> — the bound depends on more than one input size.</small>`;
    return;
  }
  const rows = sizes.map((n) => `<tr><td>N = ${n.toLocaleString()}</td><td>${humanTime(opsFor(overallTime, n))}</td></tr>`).join('');
  el.innerHTML = `<h4>Practical execution speed for ${escapeHtml(overallTime)}</h4>
    <small>Reference estimate at ~10⁸ simple operations per second. Real timings depend on hardware and data.</small>
    <table>${rows}</table>`;
}

function renderComplexity(data) {
  const risk = ['low', 'medium', 'high', 'critical'].includes(data.overall_risk) ? data.overall_risk : 'low';
  const t = $('overallTimeBig');
  t.textContent = `Time: ${data.overall_time}`;
  t.className = `pill risk-${risk}`;
  $('overallSpaceBig').textContent = `Space: ${data.overall_space}`;
  $('tabBadgeComplexity').textContent = data.overall_time;
  renderSpeedScale(data.overall_time);

  const list = $('complexityFnList');
  if (!data.functions || !data.functions.length) {
    list.innerHTML = emptyState('🧮', 'No functions detected', escapeHtml(data.summary || ''));
    return;
  }
  list.innerHTML = data.functions.map((fn, i) => `
    <div class="fn-row" data-line="${fn.line}" style="animation-delay:${Math.min(i, 12) * 30}ms" title="Jump to line ${fn.line}">
      <div class="row"><span class="nm">${escapeHtml(fn.name)}</span><span class="ln">L${fn.line}</span></div>
      <div class="row">
        <span class="pill risk-${['low', 'medium', 'high', 'critical'].includes(fn.risk) ? fn.risk : 'low'}" style="font-size:12px;padding:3px 9px">⏱ ${escapeHtml(fn.time_complexity)}</span>
        <span class="pill space" style="font-size:12px;padding:3px 9px">📦 ${escapeHtml(fn.space_complexity)}</span>
      </div>
      <p>${escapeHtml(fn.time_reason)}</p>
    </div>`).join('');
}

function renderStyle(data) {
  const score = Number(data.style_score) || 0;
  $('styleScoreVal').textContent = `${score}/100`;
  $('styleGradeBadge').textContent = `${data.style_grade} · ${data.style_label}`;
  const bar = $('styleScoreBar');
  bar.style.width = `${Math.max(0, Math.min(100, score))}%`;
  bar.style.background = score >= 85 ? 'linear-gradient(90deg,var(--ok),var(--accent))'
    : score >= 70 ? 'linear-gradient(90deg,var(--accent),var(--info))'
    : score >= 55 ? 'linear-gradient(90deg,var(--warn),#fb923c)'
    : 'linear-gradient(90deg,var(--bad),#f43f5e)';

  const bd = data.breakdown || {};
  $('styleNaming').textContent = bd.naming ?? 0;
  $('styleStructure').textContent = bd.structure ?? 0;
  $('styleFormat').textContent = bd.formatting ?? 0;
  $('styleTotal').textContent = (data.issues || []).length;
  $('statStyleQuick').textContent = `${score}% (${data.style_grade})`;
  $('tabBadgeStyle').textContent = `${score}%`;

  const list = $('styleIssueList');
  if (!data.issues || !data.issues.length) {
    list.innerHTML = emptyState('✨', 'Style looks clean!', 'No style issues found.');
    return;
  }
  const icons = { naming: '🏷', structure: '🏗', formatting: '📐', complexity: '🔄' };
  list.innerHTML = data.issues.map((iss, i) => {
    const sev = String(iss.severity || 'info').toLowerCase();
    const cls = sev === 'error' ? 'err' : (sev === 'warning' ? 'warn' : 'info');
    return `
      <div class="issue sev-${sev.toUpperCase()}" data-line="${iss.line}" style="animation-delay:${Math.min(i, 12) * 25}ms">
        <div class="issue-top">
          <span>${icons[iss.category] || '📌'}</span>
          <span class="tag ${cls}">${escapeHtml(iss.code)}</span>
          <span class="tag">L${iss.line}</span>
        </div>
        <p>${escapeHtml(iss.message)}</p>
      </div>`;
  }).join('');
}

function resetDashboard() {
  $('scoreVal').textContent = '--'; $('scoreVal').dataset.v = '0';
  $('gradeLetter').textContent = '?'; $('gradeLetter').style.color = '';
  const gb = $('gradeBadge');
  gb.textContent = 'Awaiting code'; gb.style.color = ''; gb.style.borderColor = ''; gb.style.backgroundColor = '';
  $('circleProgress').style.strokeDasharray = '0 100';
  $('stageText').textContent = 'Paste code to begin.';
  ['statFuncsQuick', 'statMiQuick', 'statComplexityQuick', 'statStyleQuick'].forEach((id) => { $(id).textContent = '--'; });
  ['tabBadgeComplexity', 'tabBadgeStyle'].forEach((id) => { $(id).textContent = '--'; });
  $('tabCountIssues').textContent = '0';
  ['countAll', 'countError', 'countWarning'].forEach((id) => { $(id).textContent = '0'; });
  $('issueCountBadge').textContent = '0 issues';
  state.issues = [];

  $('issuesContainer').innerHTML = emptyState('🔍', 'No results yet', 'Paste or upload code, then press <b>Audit code</b>.');
  $('overallTimeBig').textContent = 'Time: --'; $('overallTimeBig').className = 'pill';
  $('overallSpaceBig').textContent = 'Space: --';
  $('speedScale').innerHTML = '<h4>Practical execution speed</h4><small>Run an audit to see how the estimated complexity scales with input size.</small>';
  $('complexityFnList').innerHTML = emptyState('⏱', 'No complexity data', 'Run an audit to estimate Big-O per function.');
  $('styleScoreVal').textContent = '--'; $('styleGradeBadge').textContent = 'Grade -'; $('styleScoreBar').style.width = '0%';
  ['styleNaming', 'styleStructure', 'styleFormat', 'styleTotal'].forEach((id) => { $(id).textContent = '--'; });
  $('styleIssueList').innerHTML = emptyState('🎨', 'No style data', 'Run an audit to review naming, structure and formatting.');
  $('aiReviewOutput').innerHTML = emptyState('🧠', 'AI review', 'Click <b>Run review</b> for a deep inspection of bottlenecks, edge cases and best practices.');
  $('statMaintainability').textContent = '-- / 100'; $('statMiGrade').textContent = 'Grade -'; $('miBar').style.width = '0%';
  $('statComplexity').textContent = '--'; $('complexityStatus').textContent = 'Awaiting audit'; $('complexityStatus').style.color = '';
  ['statFuncs', 'statDocs', 'statTyped', 'statCoverage'].forEach((id) => { $(id).textContent = '--'; });
}

/* ═══════════════════════════════════════════════════════════
   TABS
   ═══════════════════════════════════════════════════════════ */
function switchRightTab(tabId) {
  ['issues', 'complexity', 'style', 'aiReview', 'metrics'].forEach((t) => {
    const cap = t.charAt(0).toUpperCase() + t.slice(1);
    const pane = $('tabPane' + cap);
    const btn = $('tabBtn' + cap);
    const on = t === tabId;
    pane.classList.toggle('flex', on);
    btn.classList.toggle('tab-btn-active', on);
    btn.setAttribute('aria-selected', String(on));
  });
}

/* ═══════════════════════════════════════════════════════════
   HEAL (docstring injection)
   ═══════════════════════════════════════════════════════════ */
async function fixCode(target = null) {
  const code = $('codeEditor').value;
  if (!code.trim()) { showToast('Paste or upload some code first', 'amber'); Sfx.play('warn'); return; }

  autoDetect({ announce: true });
  const btn = target ? null : $('healBtn');
  let reAudit = false;
  beginBusy(btn);
  Sfx.play('start');
  startStages([target ? `Healing '${target}'…` : 'Healing code…', 'Generating documentation…', 'Verifying the patch…']);
  $('scoreRing').classList.add('scanning');

  try {
    const r = await postJSON('/api/fix', {
      code, language: state.lang, style: currentStyle(code), target: target || null, use_ai: true,
    });
    if (!r.ok || !r.data) {
      const msg = errorDetail(r, 'Fix failed.');
      showToast(msg, 'red'); Sfx.play('error'); stopStages(`Heal failed: ${msg}`);
      return;
    }
    if (!r.data.patched_count) {
      showToast('Nothing to heal — everything is already documented', 'amber');
      Sfx.play('warn'); stopStages('Nothing to heal.');
      return;
    }
    state.preFix = code;
    state.lastPatched = r.data.patched_code;
    $('codeEditor').value = r.data.patched_code;
    onEditorChanged();
    flashEditor();
    renderDiff(r.data.diff);
    showToast(target ? `✨ Healed '${target}'` : `✨ Healed ${r.data.patched_count} item(s)`, 'fuchsia');
    Sfx.play('heal');
    stopStages('Patch applied — re-auditing…');
    $('diffSection').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    reAudit = true;
    auditCode();
  } catch (err) {
    showToast('Error healing: ' + err.message, 'red'); Sfx.play('error'); stopStages('Could not reach the server.');
  } finally {
    if (!reAudit) $('scoreRing').classList.remove('scanning');
    endBusy(btn);
  }
}

function fixSpecific(entity) { return fixCode(entity); }

function undoFix() {
  if (state.preFix === null) return;
  $('codeEditor').value = state.preFix;
  state.preFix = null;
  onEditorChanged();
  flashEditor();
  $('diffSection').classList.add('hidden');
  showToast('↩ Restored the code from before the heal', 'cyan');
  Sfx.play('click');
  auditCode();
}

function renderDiff(diff) {
  const section = $('diffSection');
  const out = $('diffOutput');
  state.lastDiffRaw = diff || '';
  section.classList.remove('hidden');
  $('undoBtn').classList.toggle('hidden', state.preFix === null);

  if (!diff || !diff.trim()) { out.innerHTML = '<div class="empty">No changes.</div>'; $('diffSummary').textContent = ''; return; }

  let oldNo = 0, newNo = 0, adds = 0, dels = 0;
  const rows = [];
  diff.split('\n').forEach((line) => {
    if (line.startsWith('---') || line.startsWith('+++')) return;
    if (line.startsWith('@@')) {
      const m = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)/);
      if (m) { oldNo = parseInt(m[1], 10); newNo = parseInt(m[2], 10); }
      rows.push(`<div class="diff-line hunk"><span class="n"></span><span>${escapeHtml(line)}</span></div>`);
    } else if (line.startsWith('+')) {
      adds++; rows.push(`<div class="diff-line add"><span class="n">${newNo++}</span><span>${escapeHtml(line)}</span></div>`);
    } else if (line.startsWith('-')) {
      dels++; rows.push(`<div class="diff-line del"><span class="n">${oldNo++}</span><span>${escapeHtml(line)}</span></div>`);
    } else if (line.length || rows.length) {
      rows.push(`<div class="diff-line ctx"><span class="n">${newNo ? newNo : ''}</span><span>${escapeHtml(line)}</span></div>`);
      oldNo++; newNo++;
    }
  });
  out.innerHTML = rows.join('');
  $('diffSummary').textContent = `+${adds}  −${dels}`;
}

/* ═══════════════════════════════════════════════════════════
   AI REVIEW
   ═══════════════════════════════════════════════════════════ */
async function runAiDeepReview(silent = false) {
  const code = $('codeEditor').value;
  if (!code.trim()) { if (!silent) { showToast('Paste or load code first', 'amber'); Sfx.play('warn'); } return; }

  const seq = ++aiSeq;
  const out = $('aiReviewOutput');
  const btn = $('runAiReviewBtn');
  btn.classList.add('is-loading'); btn.disabled = true;
  out.innerHTML = `${skeleton()}<p class="stage" style="text-align:center">Inspecting structure, complexity and bug risks…</p>`;
  if (!silent) Sfx.play('start');

  try {
    const r = await postJSON('/api/ai-review', { code, language: state.lang });
    if (seq !== aiSeq) return;
    if (!r.ok || !r.data) {
      out.innerHTML = emptyState('⚠️', 'AI review failed', escapeHtml(errorDetail(r, 'Please try again in a moment.')));
      if (!silent) { showToast(errorDetail(r, 'AI review failed.'), 'red'); Sfx.play('error'); }
      return;
    }
    const d = r.data;
    if (!d.available) {
      out.innerHTML = `<div class="panel warn"><h4>🔑 AI setup needed</h4><p>${escapeHtml(d.message)}</p></div>`;
      return;
    }

    const items = (arr, cls, icon) => (arr || []).map((x) =>
      `<div class="panel ${cls}"><h4>${icon} ${escapeHtml(x.title)}</h4><p>${escapeHtml(x.description)}</p></div>`).join('');
    const opts = items(d.optimizations, 'opt', '⚡') || '<div class="empty" style="padding:14px">No critical bottlenecks identified.</div>';
    const bugs = items(d.bug_risks, 'bug', '⚠️') || '<div class="empty" style="padding:14px">No critical unhandled exceptions flagged.</div>';
    const tips = (d.best_practices || []).length
      ? `<div class="panel tips"><h4>💡 Engineering best practices</h4><ul>${d.best_practices.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul></div>` : '';
    const score = typeof d.cleanliness_score === 'number' ? `<span class="grade-badge">Score ${d.cleanliness_score}/10</span>` : '';
    const notice = d.cloud_notice ? `<p style="font-size:11.5px;color:var(--text-faint)">ℹ️ ${escapeHtml(d.cloud_notice)}</p>` : '';

    out.innerHTML = `
      <div class="panel">
        <div class="row" style="justify-content:space-between"><h4>Executive assessment</h4><span class="row">${score}<span class="grade-badge">${escapeHtml(d.model_used || 'AI engine')}</span></span></div>
        <p>${escapeHtml(d.overall_assessment)}</p>
      </div>
      <div class="sec-title">Algorithmic optimizations</div>${opts}
      <div class="sec-title">Bug risks &amp; edge cases</div>${bugs}
      ${tips}${notice}`;
    if (!silent) { showToast('🧠 AI review complete', 'fuchsia'); Sfx.play('success'); }
  } catch (err) {
    if (seq !== aiSeq) return;
    out.innerHTML = emptyState('⚠️', 'AI review failed', escapeHtml(err.message));
    if (!silent) { showToast('AI review error: ' + err.message, 'red'); Sfx.play('error'); }
  } finally {
    if (seq === aiSeq) { btn.classList.remove('is-loading'); btn.disabled = false; }
  }
}

/* ═══════════════════════════════════════════════════════════
   EXPORT / COPY / DOWNLOAD
   ═══════════════════════════════════════════════════════════ */
function currentFilename() { return (LANG_CONFIG[state.lang] || LANG_CONFIG.python).name; }

function saveBlob(content, type, filename) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([content], { type })), download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function exportMarkdownReport(btn) {
  const code = $('codeEditor').value;
  if (!code.trim()) { showToast('Load some code first', 'amber'); Sfx.play('warn'); return; }
  autoDetect({ announce: false });
  beginBusy(btn || null);
  try {
    const r = await postJSON('/api/report', { code, language: state.lang, filename: currentFilename() });
    if (!r.ok || !r.data) { const m = errorDetail(r, 'Report failed.'); showToast(m, 'red'); Sfx.play('error'); return; }
    saveBlob(r.data.report, 'text/markdown', r.data.filename || 'DOCUDOCTOR_REPORT.md');
    showToast(`📄 Exported ${r.data.filename || 'DOCUDOCTOR_REPORT.md'}`, 'emerald');
    Sfx.play('success');
  } catch (err) {
    showToast('Report error: ' + err.message, 'red'); Sfx.play('error');
  } finally { endBusy(btn || null); }
}

function copyPatchedCode() {
  const code = state.lastPatched || $('codeEditor').value;
  if (!code) { showToast('No code to copy', 'amber'); return; }
  const done = () => { showToast('📋 Copied to clipboard', 'emerald'); Sfx.play('click'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => showToast('Copy blocked by the browser', 'amber'));
  else { const ta = $('codeEditor'); ta.select(); document.execCommand('copy'); done(); }
}

function downloadCode() {
  const code = $('codeEditor').value;
  if (!code.trim()) { showToast('No code to download', 'amber'); return; }
  saveBlob(code, 'text/plain', `healed_${currentFilename()}`);
  showToast(`📥 Downloaded healed_${currentFilename()}`, 'emerald');
  Sfx.play('click');
}

/* ═══════════════════════════════════════════════════════════
   SPLASH / WELCOME
   The splash runs for ~1.5 s once per browser session. It never blocks the
   user (click or any key skips it) and it is bypassed entirely for users who
   prefer reduced motion or have already seen it this session.
   ═══════════════════════════════════════════════════════════ */
let welcomeDismissed = false;

function dismissWelcomeIntro(byUser = false) {
  if (welcomeDismissed) return;
  welcomeDismissed = true;
  try { sessionStorage.setItem('docudoctor_intro_seen', '1'); } catch (e) { /* ignore */ }

  const overlay = $('welcomeIntroOverlay');
  const app = $('mainWorkspaceApp');
  overlay.classList.add('welcome-exit-warp');
  app.classList.add('studio-revealed');
  setTimeout(() => { overlay.style.display = 'none'; }, 520);

  if (byUser) Sfx.unlock().then((ok) => { if (ok) Sfx.play('welcome'); });
}

function initWelcomeAnimation() {
  const overlay = $('welcomeIntroOverlay');
  let seen = false;
  try { seen = sessionStorage.getItem('docudoctor_intro_seen') === '1'; } catch (e) { /* ignore */ }
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (seen || reduced) { overlay.style.display = 'none'; welcomeDismissed = true; $('mainWorkspaceApp').classList.add('studio-revealed'); return; }

  const steps = [
    { at: 0, text: 'Starting up…' },
    { at: 25, text: 'Loading the AST engine…' },
    { at: 55, text: 'Calibrating complexity & style analysers…' },
    { at: 80, text: 'Connecting AI docstring engine…' },
    { at: 100, text: 'Ready.' },
  ];
  const bar = $('welcomeProgressBar');
  const label = $('welcomeProgressText');
  const total = 1500;
  const t0 = Date.now();
  const timer = setInterval(() => {
    const pct = Math.min(100, ((Date.now() - t0) / total) * 100);
    bar.style.width = pct + '%';
    const step = steps.filter((s) => pct >= s.at).pop();
    if (step) label.textContent = step.text;
    if (pct >= 100) { clearInterval(timer); setTimeout(() => dismissWelcomeIntro(false), 150); }
  }, 40);

  const skip = () => { clearInterval(timer); dismissWelcomeIntro(true); cleanup(); };
  const cleanup = () => { overlay.removeEventListener('pointerdown', skip); window.removeEventListener('keydown', skip); };
  overlay.addEventListener('pointerdown', skip);
  window.addEventListener('keydown', skip);

  // Failsafe: never leave the user stuck behind the splash (e.g. background tab timer throttling).
  setTimeout(() => { clearInterval(timer); dismissWelcomeIntro(false); cleanup(); }, 4000);
}

/* ═══════════════════════════════════════════════════════════
   INIT
   ═══════════════════════════════════════════════════════════ */
function initDelegatedClicks() {
  // Issues / complexity / style cards: click to jump to the line, buttons inside trigger actions.
  document.addEventListener('click', (e) => {
    const fixBtn = e.target.closest('[data-fix]');
    if (fixBtn) { e.stopPropagation(); fixSpecific(fixBtn.getAttribute('data-fix')); return; }
    const card = e.target.closest('.issue[data-line], .fn-row[data-line]');
    if (card) jumpToLine(card.getAttribute('data-line'));
  });
}

function initShortcuts() {
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) fixCode(); else auditCode();
    }
  });
}

window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  Sfx.init();
  populateLanguageSelect();
  populateStyleSelect('python');
  onLanguageChange('python', false);
  setBlankLanguageState();
  initEditor();
  initDelegatedClicks();
  initShortcuts();

  $('auditBtn').addEventListener('click', () => auditCode());
  $('healBtn').addEventListener('click', () => fixCode());
  $('reportBtn').addEventListener('click', () => exportMarkdownReport($('reportBtn')));
  $('diffReportBtn').addEventListener('click', () => exportMarkdownReport($('diffReportBtn')));
  $('runAiReviewBtn').addEventListener('click', () => runAiDeepReview(false));
  $('undoBtn').addEventListener('click', undoFix);
  $('downloadBtn').addEventListener('click', downloadCode);
  $('copyBtn').addEventListener('click', copyPatchedCode);

  updateGutter();
  resetDashboard();
  switchRightTab('issues');
  initWelcomeAnimation();
});
