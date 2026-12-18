/* =========================================================
   أدوات مزرعة حليمة — حاسبة المصاطب المزروعة
   ========================================================= */

function saveAreaDraft() { store.set(K.areaDraft, state.area); }

function syncAreaInputs() {
  const f = document.getElementById('areaFrom');
  const t = document.getElementById('areaTo');
  const m = document.getElementById('areaFeddanM2');
  if (f) f.value = str(state.area.from);
  if (t) t.value = str(state.area.to);
  if (m) m.value = str(state.area.feddanM2);
}

function onAreaInput() {
  const f = document.getElementById('areaFrom');
  const t = document.getElementById('areaTo');
  const m = document.getElementById('areaFeddanM2');
  state.area.from = f ? f.value : '';
  state.area.to = t ? t.value : '';
  state.area.feddanM2 = m ? m.value : '';
  saveAreaDraft();
  renderAreaResults();
}

/*
  نفس معادلات شيت «حساب المصاطب»:
  F = E + C
  G = IF(C>0, D/C, 0)
  H = MAX(0, MIN(to, F) - MAX(from-1, E))
  I = H * G
  الإجمالي: B6 = SUM(H), B7 = SUM(I), B8 = B7 * B5
*/
function computeArea(from, to, feddanM2, towers) {
  const f = parseNum(from);
  const t = parseNum(to);
  const m2 = parseNum(feddanM2);
  const list = Array.isArray(towers) ? towers : [];
  let cum = 0;
  const rows = list.map((tw, i) => {
    const C = num0(tw.count);
    const D = num0(tw.area);
    const E = cum;
    const F = E + C;
    cum = F;
    const G = C > 0 ? D / C : 0;
    let H = 0;
    if (f !== null && t !== null) H = Math.max(0, Math.min(t, F) - Math.max(f - 1, E));
    if (Math.abs(H) < 1e-12) H = 0;
    const I = H * G;
    return { name: tw.name || ('برج ' + (i + 1)), C, D, E, F, G, H, I };
  });
  const resCount = rows.reduce((s, r) => s + r.H, 0);
  const resFeddan = rows.reduce((s, r) => s + r.I, 0);
  const totalCount = rows.reduce((s, r) => s + r.C, 0);
  const totalArea = rows.reduce((s, r) => s + r.D, 0);
  const resM2 = (m2 === null ? 0 : resFeddan * m2);
  const warnings = [];
  if (f === null || t === null) {
    warnings.push('اكتب رقم صحيح في «من مصطبة» و«إلى مصطبة».');
  } else {
    if (f > t) warnings.push('«من مصطبة» أكبر من «إلى مصطبة» — النطاق هيطلع صفر.');
    if (f < 1) warnings.push('«من مصطبة» لازم تكون 1 على الأقل.');
    if (t > totalCount + 1e-9) warnings.push('«إلى مصطبة» أكبر من إجمالي المصاطب (' + fmtNum(totalCount, 2) + ').');
  }
  if (m2 === null || m2 <= 0) warnings.push('اكتب عدد المتر المربع في الفدان (أكبر من صفر) عشان تتحسب المساحة بالمتر.');
  return { f, t, m2, rows, resCount, resFeddan, resM2, totalCount, totalArea, warnings };
}

function renderArea() {
  syncAreaInputs();
  renderTowersEditor();
  renderAreaResults();
}

function renderAreaResults() {
  const res = computeArea(state.area.from, state.area.to, state.area.feddanM2, state.towers);
  window._areaRes = res;

  const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  setText('areaResCount', fmtNum(res.resCount, 2));
  setText('areaResFeddan', fmtNum(res.resFeddan, 3));
  setText('areaResM2', fmtNum(res.resM2, 2));
  setText('areaTotalHint', fmtNum(res.totalCount, 2));
  setText('areaRangeLabel', '— النطاق: من ' + (res.f === null ? '؟' : fmtNum(res.f, 2)) + ' إلى ' + (res.t === null ? '؟' : fmtNum(res.t, 2)) + ' مصطبة');

  const warn = document.getElementById('areaWarn');
  if (warn) {
    if (res.warnings.length) {
      warn.hidden = false;
      warn.innerHTML = res.warnings.map(w => '⚠ ' + esc(w)).join('<br>');
    } else {
      warn.hidden = true;
      warn.innerHTML = '';
    }
  }

  const tbody = document.getElementById('areaTableBody');
  if (tbody) {
    tbody.innerHTML = res.rows.map(r => {
      const cls = r.H > 0 ? 'in-range' : 'dim';
      return '<tr class="' + cls + '">' +
        '<td>' + esc(r.name) + '</td>' +
        '<td class="ltr">' + fmtNum(r.C, 2) + '</td>' +
        '<td class="ltr">' + fmtNum(r.D, 2) + '</td>' +
        '<td class="ltr">' + fmtNum(r.E, 2) + '</td>' +
        '<td class="ltr">' + fmtNum(r.F, 2) + '</td>' +
        '<td class="ltr">' + fmtNum(r.G, 4) + '</td>' +
        '<td class="ltr">' + fmtNum(r.H, 2) + '</td>' +
        '<td class="ltr">' + fmtNum(r.I, 3) + '</td>' +
        '</tr>';
    }).join('');
  }
  const tfoot = document.getElementById('areaTableFoot');
  if (tfoot) {
    tfoot.innerHTML = '<tr>' +
      '<td>الإجمالي</td>' +
      '<td class="ltr">' + fmtNum(res.totalCount, 2) + '</td>' +
      '<td class="ltr">' + fmtNum(res.totalArea, 2) + '</td>' +
      '<td>—</td><td>—</td><td>—</td>' +
      '<td class="ltr">' + fmtNum(res.resCount, 2) + '</td>' +
      '<td class="ltr">' + fmtNum(res.resFeddan, 3) + '</td>' +
      '</tr>';
  }
  prepAreaPrint(res);
}

function prepAreaPrint(res) {
  res = res || window._areaRes;
  const meta = document.getElementById('areaPrintMeta');
  if (!meta || !res) return;
  meta.textContent = 'من مصطبة ' + (res.f === null ? '؟' : fmtNum(res.f, 2)) + ' إلى ' + (res.t === null ? '؟' : fmtNum(res.t, 2)) +
    ' — عدد المصاطب: ' + fmtNum(res.resCount, 2) +
    ' — المساحة: ' + fmtNum(res.resFeddan, 3) + ' فدان (' + fmtNum(res.resM2, 2) + ' م²)' +
    ' — فدان = ' + fmtNum(res.m2, 0) + ' م² — التاريخ: ' + fmtToday();
}

/* ---------- تعديل بيانات الأبراج ---------- */
function saveTowers() { store.set(K.towers, state.towers); }

function renderTowersEditor() {
  const tbody = document.getElementById('towersEditBody');
  if (!tbody) return;
  tbody.innerHTML = state.towers.map((t, i) =>
    '<tr>' +
    '<td><input class="txt" type="text" value="' + esc(t.name || '') + '" oninput="onTowerEdit(' + i + ',\'name\',this.value)" aria-label="اسم البرج"></td>' +
    '<td><input type="number" step="any" inputmode="decimal" value="' + esc(num0(t.count)) + '" oninput="onTowerEdit(' + i + ',\'count\',this.value)" aria-label="عدد المصاطب"></td>' +
    '<td><input type="number" step="any" inputmode="decimal" value="' + esc(num0(t.area)) + '" oninput="onTowerEdit(' + i + ',\'area\',this.value)" aria-label="المساحة بالفدان"></td>' +
    '<td><button class="icon-btn danger" type="button" onclick="removeTowerRow(' + i + ')" title="حذف البرج" aria-label="حذف البرج">' + ico('trash') + '</button></td>' +
    '</tr>'
  ).join('');
}

function onTowerEdit(i, field, value) {
  if (!state.towers[i]) return;
  state.towers[i][field] = value;
  saveTowers();
  renderAreaResults();
}

function removeTowerRow(i) {
  const name = state.towers[i] ? state.towers[i].name : '';
  if (!confirm('حذف «' + name + '» من قائمة الأبراج؟')) return;
  state.towers.splice(i, 1);
  saveTowers();
  renderArea();
  renderHome();
  toast('تم حذف البرج');
}

function addTowerRow() {
  state.towers.push({ name: 'برج ' + (state.towers.length + 1), count: 0, area: 0 });
  saveTowers();
  renderArea();
  renderHome();
  toast('تمت إضافة برج جديد — عدّل بياناته');
}

function resetTowers() {
  if (!confirm('استعادة بيانات الأبراج الأصلية من الشيت؟')) return;
  state.towers = deepCopy(FARM_DATA.area.towers);
  saveTowers();
  renderArea();
  renderHome();
  toast('تمت استعادة البيانات الأصلية', 'success');
}

function areaPreset(kind) {
  if (kind === 'all') {
    const res = computeArea(1, 1, state.area.feddanM2, state.towers);
    state.area.from = 1;
    state.area.to = res.totalCount;
  } else {
    state.area = { from: 1, to: 100, feddanM2: 4200 };
  }
  saveAreaDraft();
  renderArea();
}

/* ---------- حفظ وفتح العملية ---------- */
function saveAreaOperation() {
  const res = computeArea(state.area.from, state.area.to, state.area.feddanM2, state.towers);
  if (res.f === null || res.t === null) {
    toast('اكتب «من مصطبة» و«إلى مصطبة» الأول', 'error');
    return;
  }
  const noteEl = document.getElementById('areaNote');
  const note = noteEl ? noteEl.value.trim() : '';
  const item = {
    id: uid('h'),
    ts: new Date().toISOString(),
    type: 'area',
    title: 'حاسبة المصاطب المزروعة',
    auto: 'من مصطبة ' + fmtNum(res.f, 2) + ' إلى ' + fmtNum(res.t, 2) + ' — فدان = ' + fmtNum(res.m2, 0) + ' م²',
    note,
    data: { from: res.f, to: res.t, feddanM2: res.m2, towers: deepCopy(state.towers) },
    summary: [
      { k: 'عدد المصاطب', v: fmtNum(res.resCount, 2) },
      { k: 'المساحة (فدان)', v: fmtNum(res.resFeddan, 3) },
      { k: 'المساحة (م²)', v: fmtNum(res.resM2, 2) }
    ]
  };
  addHistory(item);
  if (noteEl) noteEl.value = '';
  toast('تم حفظ العملية في السجل', 'success');
}

function openAreaOperation(item) {
  const d = item.data || {};
  state.area = { from: d.from, to: d.to, feddanM2: d.feddanM2 };
  saveAreaDraft();
  if (Array.isArray(d.towers) && d.towers.length) {
    state.towers = deepCopy(d.towers);
    saveTowers();
  }
  const noteEl = document.getElementById('areaNote');
  if (noteEl) noteEl.value = item.note || '';
  renderArea();
  renderHome();
}
