/* =========================================================
   أدوات مزرعة حليمة — دليل المبيدات 2026
   ========================================================= */

function normAr(s) {
  return toLatinDigits(String(s == null ? '' : s)).toLowerCase()
    .replace(/[أإآٱ]/g, 'ا').replace(/[ىئ]/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '').replace(/\s+/g, ' ').trim();
}

function pestStatus(item) {
  if (!item || !item.expiry) return { key: 'unknown', label: 'غير محدد', rel: 'تاريخ الصلاحية غير محدد', days: null };
  const days = daysUntil(item.expiry);
  if (days === null) return { key: 'unknown', label: 'غير محدد', rel: 'تاريخ الصلاحية غير صحيح', days: null };
  if (days < 0) return { key: 'expired', label: 'منتهي الصلاحية', rel: 'انتهى منذ ' + fmtNum(Math.abs(days), 0) + ' يوم', days };
  if (days <= 90) return { key: 'soon', label: 'قريب من الانتهاء', rel: days === 0 ? 'ينتهي اليوم' : ('باقي ' + fmtNum(days, 0) + ' يوم'), days };
  return { key: 'valid', label: 'ساري', rel: 'باقي ' + fmtNum(days, 0) + ' يوم', days };
}

function pestCatsList() {
  const cats = ((FARM_DATA.pesticides && FARM_DATA.pesticides.categories) || []).map(c => c.name);
  state.pesticides.forEach(p => { if (p.cat && !cats.includes(p.cat)) cats.push(p.cat); });
  return cats;
}

function renderPesticides() {
  const f = state.pestFilters;
  const searchEl = document.getElementById('pestSearch');
  if (searchEl && searchEl.value !== f.q) searchEl.value = f.q;
  const formEl = document.getElementById('pestFormFilter');
  if (formEl && formEl.value !== f.form) formEl.value = f.form;
  const statusEl = document.getElementById('pestStatusFilter');
  if (statusEl && statusEl.value !== f.status) statusEl.value = f.status;
  const sortEl = document.getElementById('pestSort');
  if (sortEl && sortEl.value !== f.sort) sortEl.value = f.sort;

  const items = state.pesticides;
  const counts = { valid: 0, soon: 0, expired: 0, unknown: 0, cats: {} };
  items.forEach(p => {
    counts[pestStatus(p).key]++;
    counts.cats[p.cat] = (counts.cats[p.cat] || 0) + 1;
  });

  const statsEl = document.getElementById('pestStats');
  if (statsEl) {
    statsEl.innerHTML =
      '<div class="pest-stat all"><span class="ps-n">' + fmtNum(items.length, 0) + '</span><span class="ps-l">إجمالي الأصناف</span></div>' +
      '<div class="pest-stat valid"><span class="ps-n">' + fmtNum(counts.valid, 0) + '</span><span class="ps-l">ساري</span></div>' +
      '<div class="pest-stat soon"><span class="ps-n">' + fmtNum(counts.soon, 0) + '</span><span class="ps-l">قريب من الانتهاء</span></div>' +
      '<div class="pest-stat expired"><span class="ps-n">' + fmtNum(counts.expired, 0) + '</span><span class="ps-l">منتهي الصلاحية</span></div>';
  }

  const catsEl = document.getElementById('pestCats');
  if (catsEl) {
    const cats = pestCatsList();
    catsEl.innerHTML = '<button type="button" class="chip' + (f.cat === '' ? ' active' : '') + '" onclick="setPestCat(\'\')">الكل <small>' + fmtNum(items.length, 0) + '</small></button>' +
      cats.map(c => '<button type="button" class="chip' + (f.cat === c ? ' active' : '') + '" onclick="setPestCat(\'' + esc(c).replace(/'/g, '\\\'') + '\')">' + esc(c) + ' <small>' + fmtNum(counts.cats[c] || 0, 0) + '</small></button>').join('');
  }

  const q = normAr(f.q);
  let list = items.filter(p => {
    if (f.cat && p.cat !== f.cat) return false;
    if (f.form && p.form !== f.form) return false;
    const st = pestStatus(p).key;
    if (f.status && st !== f.status) return false;
    if (q) {
      const hay = normAr([p.name, p.active, p.purpose, p.cat, p.form, p.phi, p.duration].join(' '));
      if (!q.split(' ').every(w => hay.includes(w))) return false;
    }
    return true;
  });

  if (f.sort === 'expiry_asc') {
    list = list.slice().sort((a, b) => {
      const ea = a.expiry || '9999-12-31', eb = b.expiry || '9999-12-31';
      return ea.localeCompare(eb);
    });
  } else if (f.sort === 'name') {
    list = list.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  }

  const rc = document.getElementById('pestResultCount');
  if (rc) rc.textContent = 'عرض ' + fmtNum(list.length, 0) + ' من ' + fmtNum(items.length, 0) + ' صنف';

  const listEl = document.getElementById('pestList');
  if (!listEl) return;
  if (!list.length) {
    listEl.innerHTML = '<div class="empty-state" style="grid-column:1/-1">' + ico('search') + 'مفيش نتائج مطابقة للبحث<small>جرّب كلمة تانية أو غيّر الفلاتر.</small></div>';
    return;
  }
  listEl.innerHTML = list.map(p => {
    const st = pestStatus(p);
    const val = (x) => x ? esc(x) : '<span style="color:#98A79D">—</span>';
    const idJs = String(p.id).replace(/\\/g, '\\\\').replace(/'/g, '\\\'');
    return '<article class="pest-card st-' + st.key + '">' +
      '<div class="pest-top">' +
        '<div><h3>' + esc(p.name) + '</h3><div class="pest-active">' + (p.active ? esc(p.active) : 'المادة الفعالة غير محددة') + '</div></div>' +
        '<div class="pest-badges"><span class="pill cat">' + esc(p.cat || '—') + '</span><span class="pill st-' + st.key + '">' + st.label + '</span></div>' +
      '</div>' +
      '<div class="pest-meta">' +
        '<div class="pm"><span>تاريخ الإنتاج</span><b dir="ltr">' + fmtDateShort(p.prod) + '</b></div>' +
        '<div class="pm"><span>النوع</span><b>' + val(p.form) + '</b></div>' +
        '<div class="pm"><span>PHI (فترة الأمان)</span><b>' + val(p.phi) + '</b></div>' +
        '<div class="pm"><span>مدة الصلاحية</span><b>' + val(p.duration) + '</b></div>' +
        '<div class="pm"><span>تاريخ الانتهاء</span><b dir="ltr">' + fmtDateShort(p.expiry) + '</b><span class="rel ' + st.key + '">' + st.rel + '</span></div>' +
        '<div class="pm"><span>الغرض</span><b>' + val(p.purpose) + '</b></div>' +
      '</div>' +
      '<div class="pest-actions">' +
        '<button class="btn ghost sm" type="button" onclick="openPesticideModal(\'' + idJs + '\')">' + ico('edit') + ' تعديل</button>' +
        '<button class="btn ghost sm danger" type="button" onclick="deletePesticide(\'' + idJs + '\')">' + ico('trash') + ' حذف</button>' +
      '</div>' +
      '</article>';
  }).join('');
}

function onPestSearch() {
  const el = document.getElementById('pestSearch');
  state.pestFilters.q = el ? el.value : '';
  renderPesticides();
}
function onPestFilter() {
  const formEl = document.getElementById('pestFormFilter');
  const statusEl = document.getElementById('pestStatusFilter');
  const sortEl = document.getElementById('pestSort');
  state.pestFilters.form = formEl ? formEl.value : '';
  state.pestFilters.status = statusEl ? statusEl.value : '';
  state.pestFilters.sort = sortEl ? sortEl.value : 'default';
  renderPesticides();
}
function setPestCat(cat) {
  state.pestFilters.cat = cat || '';
  renderPesticides();
}

/* ---------- إضافة / تعديل ---------- */
function parseDurationMonths(text) {
  const s = toLatinDigits(String(text == null ? '' : text)).replace(/[أإآ]/g, 'ا');
  const m = /(\d+(?:\.\d+)?)\s*(شهور|شهر|سنوات|سنه|سنة|سنين|اعوام|عام)/.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  if (!isFinite(n) || n <= 0) return null;
  const unit = m[2];
  if (unit.includes('شهر')) return Math.round(n);
  return Math.round(n * 12);
}

function autoExpiryFromForm() {
  const prodEl = document.getElementById('pestProd');
  const durEl = document.getElementById('pestDuration');
  const expEl = document.getElementById('pestExpiry');
  if (!prodEl || !durEl || !expEl) return;
  const months = parseDurationMonths(durEl.value);
  if (!prodEl.value || !months) return;
  const iso = addMonthsToISO(prodEl.value, months);
  if (iso) expEl.value = iso;
}

function openPesticideModal(id) {
  const modal = document.getElementById('pestModal');
  if (!modal) return;
  const editing = id ? state.pesticides.find(p => String(p.id) === String(id)) : null;
  const setVal = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v == null ? '' : v; };
  const title = document.getElementById('pestModalTitle');
  if (title) title.textContent = editing ? 'تعديل مبيد' : 'إضافة مبيد';
  const sel = document.getElementById('pestCat');
  if (sel) {
    const cats = pestCatsList();
    sel.innerHTML = cats.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');
  }
  setVal('pestId', editing ? editing.id : '');
  setVal('pestName', editing ? editing.name : '');
  if (sel) sel.value = editing && editing.cat ? editing.cat : (pestCatsList()[0] || '');
  setVal('pestActive', editing ? editing.active : '');
  setVal('pestProd', editing ? editing.prod : '');
  setVal('pestFormSel', editing ? editing.form : '');
  setVal('pestDuration', editing ? editing.duration : '');
  setVal('pestExpiry', editing ? editing.expiry : '');
  setVal('pestPhi', editing ? editing.phi : '');
  setVal('pestPurpose', editing ? editing.purpose : '');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  const nameEl = document.getElementById('pestName');
  if (nameEl) setTimeout(() => { try { nameEl.focus(); } catch (e) {} }, 60);
}

function closePesticideModal() {
  const modal = document.getElementById('pestModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

function savePesticide(ev) {
  if (ev && ev.preventDefault) ev.preventDefault();
  const g = id => { const el = document.getElementById(id); return el ? el.value : ''; };
  const name = g('pestName').trim();
  const cat = g('pestCat').trim();
  if (!name) { toast('اكتب اسم الصنف', 'error'); return; }
  if (!cat) { toast('اختر التصنيف', 'error'); return; }
  const id = g('pestId');
  const data = {
    cat,
    name,
    active: g('pestActive').trim(),
    prod: g('pestProd'),
    form: g('pestFormSel'),
    phi: g('pestPhi').trim(),
    duration: g('pestDuration').trim(),
    expiry: g('pestExpiry'),
    purpose: g('pestPurpose').trim()
  };
  if (id) {
    const idx = state.pesticides.findIndex(p => String(p.id) === String(id));
    if (idx >= 0) state.pesticides[idx] = Object.assign({}, state.pesticides[idx], data);
    else state.pesticides.push(Object.assign({ id: uid('p') }, data));
  } else {
    state.pesticides.push(Object.assign({ id: uid('p') }, data));
  }
  store.set(K.pesticides, state.pesticides);
  closePesticideModal();
  renderPesticides();
  renderHome();
  toast(id ? 'تم تعديل الصنف' : 'تمت إضافة الصنف للدليل', 'success');
}

function deletePesticide(id) {
  const item = state.pesticides.find(p => String(p.id) === String(id));
  if (!item) return;
  if (!confirm('حذف «' + item.name + '» من دليل المبيدات؟')) return;
  state.pesticides = state.pesticides.filter(p => String(p.id) !== String(id));
  store.set(K.pesticides, state.pesticides);
  renderPesticides();
  renderHome();
  toast('تم حذف الصنف');
}

function resetPesticides() {
  if (!confirm('استعادة قائمة المبيدات الأصلية من الشيت؟ أي إضافة أو تعديل هيتلغي.')) return;
  store.remove(K.pesticides);
  state.pesticides = deepCopy(FARM_DATA.pesticides.items);
  renderPesticides();
  renderHome();
  toast('تمت استعادة القائمة الأصلية', 'success');
}
