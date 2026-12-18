/* =========================================================
   أدوات مزرعة حليمة — Core (helpers, storage, router, home)
   ========================================================= */

var FARM_DATA = (typeof window !== 'undefined' && window.FARM_DATA) ? window.FARM_DATA : {};

const FACTORS = { initial: 0.75, final: 0.9 };
const STAGE_LABEL = { initial: 'مبدئي (0.75)', final: 'نهائي (0.90)' };
const TYPE_LABEL = { comm: 'تجاري', seed: 'تقاوي' };

const K = {
  areaDraft: 'hf_area_draft_v1',
  towers: 'hf_towers_v1',
  germDrafts: 'hf_germ_drafts_v1',
  germCurrent: 'hf_germ_current_v1',
  pesticides: 'hf_pesticides_v1',
  history: 'hf_history_v1'
};

/* ---------- Storage ---------- */
const store = {
  get(key, fallback) {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  },
  remove(key) {
    try { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); } catch (e) {}
  }
};

/* ---------- Pure helpers ---------- */
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function deepCopy(o) { return JSON.parse(JSON.stringify(o)); }
function ico(name) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-' + name + '"></use></svg>'; }
function uid(prefix) { return (prefix || 'h') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function str(v) { return (v === null || v === undefined) ? '' : String(v); }

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function toLatinDigits(s) {
  return String(s == null ? '' : s)
    .replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d)));
}
function parseNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = toLatinDigits(String(v)).trim();
  if (!s) return null;
  s = s.replace(/٫/g, '.').replace(/٬/g, '').replace(/,/g, '').replace(/\s+/g, '');
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function num0(v) { const n = parseNum(v); return n === null ? 0 : n; }

function fmtNum(v, d) {
  if (v === null || v === undefined || typeof v !== 'number' || !isFinite(v)) return '—';
  if (d === undefined) d = 2;
  const neg = v < 0;
  const p = Math.pow(10, d);
  const r = Math.round((Math.abs(v) + Number.EPSILON) * p) / p;
  return (neg && r !== 0 ? '-' : '') + r.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
}

function fmtDateShort(iso) { return iso ? String(iso) : '—'; }

function daysUntil(iso) {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function fmtDateTime(ts) {
  try {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch (e) { return ''; }
}
function fmtToday() {
  try {
    return new Date().toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) { return new Date().toISOString().slice(0, 10); }
}

function pad2(n) { return (n < 10 ? '0' : '') + n; }
function addMonthsToISO(iso, months) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1, day = Number(m[3]);
  const total = y * 12 + mo + months;
  const ny = Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const lastDay = new Date(ny, nm + 1, 0).getDate();
  const nd = Math.min(day, lastDay);
  return ny + '-' + pad2(nm + 1) + '-' + pad2(nd);
}

/* ---------- Toast ---------- */
var _toastTimer = null;
function toast(msg, kind) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast show' + (kind ? ' ' + kind : '');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.className = 'toast' + (kind ? ' ' + kind : ''); }, 2600);
}

/* ---------- State ---------- */
const state = {
  route: 'home',
  area: { from: 1, to: 100, feddanM2: 4200 },
  towers: [],
  germ: { type: 'comm', stage: 'initial', drafts: {} },
  pesticides: [],
  history: [],
  historyFilter: 'all',
  pestFilters: { q: '', cat: '', form: '', status: '', sort: 'default' }
};

function loadState() {
  const savedArea = store.get(K.areaDraft, null);
  state.area = Object.assign({ from: 1, to: 100, feddanM2: 4200 }, (savedArea && typeof savedArea === 'object') ? savedArea : {});
  const savedTowers = store.get(K.towers, null);
  state.towers = (Array.isArray(savedTowers) && savedTowers.length) ? savedTowers : deepCopy(FARM_DATA.area.towers);
  const cur = store.get(K.germCurrent, null) || {};
  state.germ.type = cur.type === 'seed' ? 'seed' : 'comm';
  state.germ.stage = cur.stage === 'final' ? 'final' : 'initial';
  const drafts = store.get(K.germDrafts, null);
  state.germ.drafts = (drafts && typeof drafts === 'object') ? drafts : {};
  const savedPest = store.get(K.pesticides, null);
  state.pesticides = Array.isArray(savedPest) ? savedPest : deepCopy(FARM_DATA.pesticides.items);
  const savedHist = store.get(K.history, null);
  state.history = Array.isArray(savedHist) ? savedHist : [];
}

/* ---------- Home ---------- */
function renderHome() {
  const statsEl = document.getElementById('homeStats');
  if (statsEl) {
    const totalMasatib = state.towers.reduce((s, t) => s + num0(t.count), 0);
    statsEl.innerHTML =
      '<div class="hero-stat"><b>' + fmtNum(state.history.length, 0) + '</b><span>عمليات محفوظة</span></div>' +
      '<div class="hero-stat"><b>' + fmtNum(totalMasatib, 1) + '</b><span>مصطبة</span></div>' +
      '<div class="hero-stat"><b>' + fmtNum(state.pesticides.length, 0) + '</b><span>صنف مبيد</span></div>' +
      '<div class="hero-stat"><b>' + fmtNum(state.towers.length, 0) + '</b><span>برج</span></div>';
  }
  const recentEl = document.getElementById('homeRecent');
  if (!recentEl) return;
  const list = state.history.slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  if (!list.length) {
    recentEl.innerHTML =
      '<div class="empty-state">' + ico('history') +
      'لسه مفيش عمليات محفوظة' +
      '<small>ابدأ بحساب المصاطب أو تقييم الإنبات واضغط «حفظ العملية في السجل».</small>' +
      '</div>';
    return;
  }
  recentEl.innerHTML = '<div class="history-list">' + list.slice(0, 3).map(it => historyCardHtml(it, true)).join('') + '</div>';
}

/* ---------- Router ---------- */
const ROUTES = ['home', 'area', 'germination', 'pesticides', 'history'];

function currentRoute() {
  let h = '';
  try { h = (location.hash || '').replace(/^#\/?/, '').split('?')[0]; } catch (e) {}
  return ROUTES.includes(h) ? h : 'home';
}

function showRoute(route, opts) {
  if (!ROUTES.includes(route)) route = 'home';
  state.route = route;
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + route));
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.getAttribute('data-nav') === route));
  if (route === 'home') renderHome();
  if (route === 'area') renderArea();
  if (route === 'germination') renderGermFull();
  if (route === 'pesticides') renderPesticides();
  if (route === 'history') renderHistory();
  if (!opts || !opts.keepScroll) {
    try { window.scrollTo(0, 0); } catch (e) {}
  }
}

function navigate(route) {
  if (!ROUTES.includes(route)) route = 'home';
  if (currentRoute() === route) showRoute(route);
  else location.hash = '#/' + route;
}

function onHashChange() { showRoute(currentRoute()); }

/* ---------- Print ---------- */
function printView() {
  if (state.route === 'area' && typeof prepAreaPrint === 'function') prepAreaPrint();
  if (state.route === 'germination' && typeof prepGermPrint === 'function') prepGermPrint();
  window.print();
}
