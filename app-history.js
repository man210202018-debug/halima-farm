/* =========================================================
   أدوات مزرعة حليمة — سجل العمليات + النسخ الاحتياطي + التشغيل
   ========================================================= */

const HISTORY_FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'area', label: 'المصاطب' },
  { key: 'germ_comm', label: 'إنبات تجاري' },
  { key: 'germ_seed', label: 'إنبات تقاوي' }
];

function addHistory(item) {
  state.history.unshift(item);
  store.set(K.history, state.history);
  renderHistory();
  renderHome();
}

function histIcon(type) {
  if (type === 'area') return { cls: 'area', name: 'grid' };
  if (type === 'germ_seed') return { cls: 'germ_seed', name: 'flask' };
  return { cls: 'germ_comm', name: 'sprout' };
}

function historyCardHtml(item, compact) {
  const ic = histIcon(item.type);
  const chips = (item.summary || []).map(s =>
    '<span class="hs-chip">' + esc(s.k) + ': ' + esc(s.v) + '</span>'
  ).join('');
  const note = item.note ? '<div class="history-note">ملاحظة: ' + esc(item.note) + '</div>' : '';
  return '<div class="history-card">' +
    '<div class="history-ico ' + ic.cls + '">' + ico(ic.name) + '</div>' +
    '<div class="history-body">' +
      '<div class="history-top">' +
        '<div><h3>' + esc(item.title || 'عملية محفوظة') + '</h3>' + (item.auto ? '<div class="history-auto">' + esc(item.auto) + '</div>' : '') + '</div>' +
        '<span class="history-date">' + ico('clock') + esc(fmtDateTime(item.ts)) + '</span>' +
      '</div>' +
      note +
      (chips ? '<div class="history-summary">' + chips + '</div>' : '') +
      '<div class="history-actions">' +
        '<button class="btn primary sm" type="button" data-id="' + esc(item.id) + '" onclick="openHistoryItem(this.getAttribute(\'data-id\'))">' + ico('edit') + ' فتح</button>' +
        '<button class="btn ghost sm danger" type="button" data-id="' + esc(item.id) + '" onclick="deleteHistoryItem(this.getAttribute(\'data-id\'))">' + ico('trash') + ' حذف</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderHistory() {
  const filtersEl = document.getElementById('historyFilters');
  if (filtersEl) {
    filtersEl.innerHTML = HISTORY_FILTERS.map(f => {
      const count = f.key === 'all' ? state.history.length : state.history.filter(h => h.type === f.key).length;
      return '<button type="button" class="chip' + (state.historyFilter === f.key ? ' active' : '') + '" onclick="setHistoryFilter(\'' + f.key + '\')">' + f.label + ' <small>' + fmtNum(count, 0) + '</small></button>';
    }).join('');
  }
  const listEl = document.getElementById('historyList');
  const footEl = document.getElementById('historyFoot');
  const list = state.history.slice().sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  const filtered = state.historyFilter === 'all' ? list : list.filter(h => h.type === state.historyFilter);
  if (listEl) {
    if (!filtered.length) {
      listEl.innerHTML = '<div class="empty-state">' + ico('history') +
        (list.length ? 'مفيش عمليات في التصنيف ده' : 'لسه مفيش عمليات محفوظة') +
        '<small>' + (list.length ? 'جرّب تصنيف تاني أو اعرض الكل.' : 'احسب المصاطب أو قيّم الإنبات واضغط «حفظ العملية في السجل» وهتلاقيها هنا.') + '</small>' +
        '</div>';
    } else {
      listEl.innerHTML = filtered.map(it => historyCardHtml(it)).join('');
    }
  }
  if (footEl) {
    if (list.length) {
      footEl.innerHTML = '<span class="muted">إجمالي العمليات المحفوظة: ' + fmtNum(list.length, 0) + '</span>' +
        '<button class="btn ghost sm danger" type="button" onclick="clearHistory()">' + ico('trash') + ' مسح كل السجل</button>';
    } else {
      footEl.innerHTML = '';
    }
  }
}

function setHistoryFilter(f) {
  state.historyFilter = f;
  renderHistory();
}

function deleteHistoryItem(id) {
  const item = state.history.find(h => String(h.id) === String(id));
  if (!item) return;
  if (!confirm('حذف العملية «' + (item.title || '') + '» من السجل؟')) return;
  state.history = state.history.filter(h => String(h.id) !== String(id));
  store.set(K.history, state.history);
  renderHistory();
  renderHome();
  toast('تم حذف العملية');
}

function clearHistory() {
  if (!state.history.length) return;
  if (!confirm('مسح كل العمليات المحفوظة؟ مش هينفع ترجعها تاني.')) return;
  state.history = [];
  state.historyFilter = 'all';
  store.set(K.history, state.history);
  renderHistory();
  renderHome();
  toast('تم مسح السجل');
}

function openHistoryItem(id) {
  const item = state.history.find(h => String(h.id) === String(id));
  if (!item) return;
  if (item.type === 'area') {
    openAreaOperation(item);
    navigate('area');
  } else if (item.type === 'germ_comm' || item.type === 'germ_seed') {
    openGermOperation(item);
    navigate('germination');
  }
}

/* ---------- النسخ الاحتياطي ---------- */
function exportBackup() {
  const backup = {
    app: 'halima-farm',
    version: 1,
    exportedAt: new Date().toISOString(),
    history: state.history,
    towers: state.towers,
    area: state.area,
    pesticides: state.pesticides,
    germ: { type: state.germ.type, stage: state.germ.stage, drafts: state.germ.drafts }
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'halima-farm-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
  toast('تم تنزيل النسخة الاحتياطية', 'success');
}

function importBackup(ev) {
  const input = ev && ev.target;
  const file = input && input.files && input.files[0];
  if (!file) return;
  const done = () => { if (input) input.value = ''; };
  file.text().then(txt => {
    let d;
    try { d = JSON.parse(txt); } catch (e) { toast('الملف مش نسخة احتياطية صالحة', 'error'); done(); return; }
    if (!d || typeof d !== 'object' || d.app !== 'halima-farm') {
      toast('الملف مش نسخة احتياطية بتاعة التطبيق', 'error');
      done();
      return;
    }
    if (!confirm('استيراد النسخة الاحتياطية هيستبدل البيانات الحالية على الجهاز. تكمل؟')) { done(); return; }
    if (Array.isArray(d.history)) { state.history = d.history; store.set(K.history, state.history); }
    if (Array.isArray(d.towers) && d.towers.length) { state.towers = d.towers; store.set(K.towers, state.towers); }
    if (d.area && typeof d.area === 'object') {
      state.area = { from: d.area.from, to: d.area.to, feddanM2: d.area.feddanM2 };
      store.set(K.areaDraft, state.area);
    }
    if (Array.isArray(d.pesticides)) { state.pesticides = d.pesticides; store.set(K.pesticides, state.pesticides); }
    if (d.germ && typeof d.germ === 'object') {
      if (d.germ.drafts && typeof d.germ.drafts === 'object') {
        state.germ.drafts = d.germ.drafts;
        store.set(K.germDrafts, state.germ.drafts);
      }
      const t = d.germ.type === 'seed' ? 'seed' : 'comm';
      const s = d.germ.stage === 'final' ? 'final' : 'initial';
      state.germ.type = t;
      state.germ.stage = s;
      store.set(K.germCurrent, { type: t, stage: s });
    }
    state.historyFilter = 'all';
    state.pestFilters = { q: '', cat: '', form: '', status: '', sort: 'default' };
    syncAreaInputs();
    renderTowersEditor();
    renderGermFull();
    renderPesticides();
    renderHome();
    showRoute(currentRoute(), { keepScroll: true });
    toast('تم استيراد النسخة الاحتياطية بنجاح', 'success');
    done();
  }).catch(() => {
    toast('تعذر قراءة الملف', 'error');
    done();
  });
}

/* ---------- التشغيل ---------- */
function initApp() {
  loadState();
  syncAreaInputs();
  renderTowersEditor();
  renderAreaResults();
  renderGermFull();
  renderPesticides();
  renderHistory();
  renderHome();

  window.addEventListener('hashchange', onHashChange);
  const modal = document.getElementById('pestModal');
  if (modal) modal.addEventListener('click', e => { if (e.target === modal) closePesticideModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePesticideModal(); });

  if (!location.hash) {
    try { history.replaceState(null, '', location.pathname + location.search + '#/home'); } catch (e) {}
  }
  showRoute(currentRoute(), { keepScroll: true });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
  else initApp();
}
