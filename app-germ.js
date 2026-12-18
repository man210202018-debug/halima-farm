/* =========================================================
   أدوات مزرعة حليمة — تقييم الإنبات (تجاري / تقاوي)
   نفس معادلات شيتات: تقيم الانبات تجاري / تقيم الانبات تقاوي
   ========================================================= */

function germKey(type, stage) { return type + '_' + stage; }
function factorOf(stage) { return stage === 'final' ? 0.9 : 0.75; }

function blankGermRow(type) {
  if (type === 'seed') return { b: '', c: '', d: '', e: '' };
  return { b: '', c: '', d: '', e: '', f: '', g: '' };
}
function rowHasInput(row) {
  return !!row && Object.keys(row).some(k => String(row[k] == null ? '' : row[k]).trim() !== '');
}
function defaultGermRows(type, stage) {
  const src = (FARM_DATA.germ && FARM_DATA.germ[type] && FARM_DATA.germ[type][stage]) || [];
  const keys = type === 'seed' ? ['b', 'c', 'd', 'e'] : ['b', 'c', 'd', 'e', 'f', 'g'];
  if (!src.length) return [blankGermRow(type)];
  return src.map(r => {
    const o = {};
    keys.forEach(k => { o[k] = str(r[k]); });
    return o;
  });
}
function ensureGermDraft(type, stage) {
  const key = germKey(type, stage);
  if (!Array.isArray(state.germ.drafts[key]) || !state.germ.drafts[key].length) {
    state.germ.drafts[key] = defaultGermRows(type, stage);
    store.set(K.germDrafts, state.germ.drafts);
  }
  return state.germ.drafts[key];
}
function currentGermRows() { return ensureGermDraft(state.germ.type, state.germ.stage); }
function saveGermDrafts() { store.set(K.germDrafts, state.germ.drafts); }

/* ---------- الحسابات (تجاري) ----------
   B=عدد العينات C=متوسط مواصفة الزراعة D=عدد أمتار العينة
   E=الجزئي المدخل F=السليم المدخل G=الإجمالي الأصلي
   H=IF(D>0, IF((E*f+F)/D > (B*C)/D, 0, E), "")
   I=IF(D>0, IF((E*f+F)/D > (B*C)/D, C*B, F), "")
   J=IF(D>0, (B*C)/D, "")
   K=IF(D>0, (H*f+I)/D, "")
   L=IF(D>0, G/D, "")
   M=IF(B*C>0, ((H*f+I)/(C*B))*100, "")
*/
function computeCommRow(row, factor) {
  const B = parseNum(row.b), C = parseNum(row.c), D = parseNum(row.d);
  const E = parseNum(row.e), F = parseNum(row.f), G = parseNum(row.g);
  const b = B === null ? 0 : B, c = C === null ? 0 : C;
  const e = E === null ? 0 : E, f = F === null ? 0 : F, g = G === null ? 0 : G;
  const hasD = D !== null && D > 0;
  let H = null, I = null, J = null, K = null, L = null, M = null, cond = false;
  if (hasD) {
    cond = ((e * factor + f) / D) > ((b * c) / D);
    H = cond ? 0 : e;
    I = cond ? c * b : f;
    J = (b * c) / D;
    K = (H * factor + I) / D;
    L = g / D;
    M = (b * c) > 0 ? ((H * factor + I) / (c * b)) * 100 : null;
  }
  return { B, C, D, E, F, G, H, I, J, K, L, M, cond, hasD, hasInput: rowHasInput(row) };
}
function computeComm(rows, factor) {
  const list = (rows || []).map(r => computeCommRow(r, factor));
  const sum = k => list.reduce((s, r) => s + (r[k] === null ? 0 : r[k]), 0);
  const avg = k => {
    const vals = list.map(r => r[k]).filter(v => v !== null && typeof v === 'number' && isFinite(v));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  return {
    rows: list,
    totE: sum('E'), totF: sum('F'), totG: sum('G'), totH: sum('H'), totI: sum('I'),
    avgJ: avg('J'), avgK: avg('K'), avgL: avg('L'), avgM: avg('M'),
    filled: list.filter(r => r.hasInput).length
  };
}

/* ---------- الحسابات (تقاوي) ----------
   B=عدد العينات C=العدد الإجمالي D=السليم E=الجزئي
   F=IF(B="","",B*3)
   G=IFERROR((C/B)/3,"")
   H=IFERROR(((E*f+D)/F,"")
   I=IFERROR(((E*f+D)/C,"")
   الإجمالي: G52=(C52/B52)/3, H52=(E52*f+D52)/F52, I52=(E52*f+D52)/C52
*/
function computeSeedRow(row, factor) {
  const B = parseNum(row.b), C = parseNum(row.c), D = parseNum(row.d), E = parseNum(row.e);
  const d = D === null ? 0 : D, e = E === null ? 0 : E;
  const F = B !== null ? B * 3 : null;
  const G = (B !== null && B !== 0) ? (((C === null ? 0 : C) / B) / 3) : null;
  const H = (F !== null && F !== 0) ? ((e * factor + d) / F) : null;
  const I = (C !== null && C !== 0) ? ((e * factor + d) / C) : null;
  return { B, C, D, E, F, G, H, I, hasInput: rowHasInput(row) };
}
function computeSeed(rows, factor) {
  const list = (rows || []).map(r => computeSeedRow(r, factor));
  const sum = k => list.reduce((s, r) => s + (r[k] === null ? 0 : r[k]), 0);
  const B = sum('B'), C = sum('C'), D = sum('D'), E = sum('E'), F = sum('F');
  return {
    rows: list, totB: B, totC: C, totD: D, totE: E, totF: F,
    G52: B > 0 ? (C / B) / 3 : 0,
    H52: F > 0 ? ((E * factor + D) / F) : 0,
    I52: C > 0 ? ((E * factor + D) / C) : 0,
    filled: list.filter(r => r.hasInput).length
  };
}
function germCompute(type, stage, rows) {
  const factor = factorOf(stage);
  return type === 'seed' ? computeSeed(rows, factor) : computeComm(rows, factor);
}

/* ---------- التبديل بين الأنواع والتقييمات ---------- */
function setGermType(type) {
  if (type !== 'comm' && type !== 'seed') return;
  if (state.germ.type === type) return;
  saveGermDrafts();
  state.germ.type = type;
  store.set(K.germCurrent, { type: state.germ.type, stage: state.germ.stage });
  renderGermFull();
}
function setGermStage(stage) {
  if (stage !== 'initial' && stage !== 'final') return;
  if (state.germ.stage === stage) return;
  saveGermDrafts();
  state.germ.stage = stage;
  store.set(K.germCurrent, { type: state.germ.type, stage: state.germ.stage });
  renderGermFull();
}

/* ---------- العرض ---------- */
function renderGermFull() {
  const type = state.germ.type, stage = state.germ.stage, factor = factorOf(stage);
  document.querySelectorAll('#germTypeSeg button').forEach(b => b.classList.toggle('active', b.getAttribute('data-type') === type));
  document.querySelectorAll('#germStageSeg button').forEach(b => b.classList.toggle('active', b.getAttribute('data-stage') === stage));
  const banner = document.getElementById('germInfoBanner');
  if (banner) {
    banner.innerHTML = type === 'comm'
      ? '<b>النوع:</b> تجاري — <b>التقييم:</b> ' + STAGE_LABEL[stage] + ' — <b>المعامل:</b> ' + factor + '<br>' +
        'لو فعلي الإنبات (المدخل) > المواصفة: الجزئي المعتمد يتحول تلقائياً إلى (0) والسليم المعتمد يبقى (متوسط مواصفة الزراعة × عدد العينات)، والفعلي المنزرع دايماً = الإجمالي الأصلي ÷ عدد الأمتار.'
      : '<b>النوع:</b> تقاوي — <b>التقييم:</b> ' + STAGE_LABEL[stage] + ' — <b>المعامل:</b> ' + factor + '<br>' +
        'عدد الأمتار = عدد العينات × 3، والمواصفة = (العدد الإجمالي ÷ عدد العينات) ÷ 3، وفعلي الإنبات = (الجزئي × ' + factor + ' + السليم) ÷ عدد الأمتار، ونسبة الإنبات = (الجزئي × ' + factor + ' + السليم) ÷ العدد الإجمالي.';
  }
  const fx = document.getElementById('germFormulas');
  if (fx) fx.innerHTML = germFormulaHtml(type, stage);
  ensureGermDraft(type, stage);
  renderGermRows();
  renderGermComputed();
}

function renderGermRows() {
  const wrap = document.getElementById('germRows');
  if (!wrap) return;
  const type = state.germ.type, stage = state.germ.stage, factor = factorOf(stage);
  const rows = currentGermRows();
  const cnt = document.getElementById('germRowsCount');
  if (cnt) cnt.textContent = '(' + rows.length + ' عينة)';
  const inp = (i, k, value) =>
    '<input type="number" step="any" inputmode="decimal" value="' + esc(value) + '" oninput="onGermInput(' + i + ',\'' + k + '\',this.value)" aria-label="' + k + '">';

  wrap.innerHTML = rows.map((row, i) => {
    let fields = '', comps = '', badge = '—';
    if (type === 'comm') {
      fields =
        '<label class="field"><span>عدد العينات</span>' + inp(i, 'b', row.b) + '</label>' +
        '<label class="field"><span>متوسط مواصفة الزراعة</span>' + inp(i, 'c', row.c) + '</label>' +
        '<label class="field"><span>عدد أمتار العينة</span>' + inp(i, 'd', row.d) + '</label>' +
        '<label class="field"><span>الجزئي (المدخل)</span>' + inp(i, 'e', row.e) + '</label>' +
        '<label class="field"><span>السليم (المدخل)</span>' + inp(i, 'f', row.f) + '</label>' +
        '<label class="field"><span>إجمالي الدرنات (الأصلي)</span>' + inp(i, 'g', row.g) + '</label>';
      comps =
        '<div class="comp"><span>الجزئي المعتمد</span><b id="gH_' + i + '">—</b></div>' +
        '<div class="comp"><span>السليم المعتمد</span><b id="gI_' + i + '">—</b></div>' +
        '<div class="comp"><span>المواصفة</span><b id="gJ_' + i + '">—</b></div>' +
        '<div class="comp hl"><span>فعلي الإنبات (' + factor + ')</span><b id="gK_' + i + '">—</b></div>' +
        '<div class="comp"><span>الفعلي المنزرع</span><b id="gL_' + i + '">—</b></div>' +
        '<div class="comp hl"><span>نسبة الإنبات (%)</span><b id="gM_' + i + '">—</b></div>';
    } else {
      fields =
        '<label class="field"><span>عدد العينات</span>' + inp(i, 'b', row.b) + '</label>' +
        '<label class="field"><span>العدد الإجمالي</span>' + inp(i, 'c', row.c) + '</label>' +
        '<label class="field"><span>السليم</span>' + inp(i, 'd', row.d) + '</label>' +
        '<label class="field"><span>الجزئي</span>' + inp(i, 'e', row.e) + '</label>';
      comps =
        '<div class="comp"><span>عدد الأمتار</span><b id="gF_' + i + '">—</b></div>' +
        '<div class="comp"><span>المواصفة</span><b id="gG_' + i + '">—</b></div>' +
        '<div class="comp hl"><span>فعلي الإنبات (' + factor + ')</span><b id="gH_' + i + '">—</b></div>' +
        '<div class="comp hl"><span>نسبة الإنبات (%)</span><b id="gI_' + i + '">—</b></div>';
    }
    return '<div class="sample-card" id="gCard_' + i + '">' +
      '<div class="sample-head">' +
        '<div class="sample-num"><b>' + (i + 1) + '</b> عينة <span class="mini-badge empty" id="gBadge_' + i + '">' + badge + '</span></div>' +
        '<button class="icon-btn danger" type="button" onclick="germRemoveRow(' + i + ')" title="حذف العينة" aria-label="حذف العينة">' + ico('trash') + '</button>' +
      '</div>' +
      '<div class="input-grid ' + (type === 'comm' ? 'comm' : 'seeds') + '">' + fields + '</div>' +
      '<div class="computed-grid">' + comps + '</div>' +
      '</div>';
  }).join('');
}

function setTxt(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }

function renderGermComputed() {
  const type = state.germ.type, stage = state.germ.stage, factor = factorOf(stage);
  const rows = currentGermRows();
  const res = germCompute(type, stage, rows);
  window._germRes = res;

  res.rows.forEach((r, i) => {
    const card = document.getElementById('gCard_' + i);
    const badge = document.getElementById('gBadge_' + i);
    if (type === 'comm') {
      setTxt('gH_' + i, r.H === null ? '—' : fmtNum(r.H, 2));
      setTxt('gI_' + i, r.I === null ? '—' : fmtNum(r.I, 2));
      setTxt('gJ_' + i, r.J === null ? '—' : fmtNum(r.J, 2));
      setTxt('gK_' + i, r.K === null ? '—' : fmtNum(r.K, 2));
      setTxt('gL_' + i, r.L === null ? '—' : fmtNum(r.L, 2));
      setTxt('gM_' + i, r.M === null ? '—' : fmtNum(r.M, 2) + '%');
      if (card) card.classList.toggle('cond-triggered', r.cond === true);
      if (badge) {
        if (!r.hasInput) { badge.className = 'mini-badge empty'; badge.textContent = '—'; }
        else if (!r.hasD) { badge.className = 'mini-badge empty'; badge.textContent = 'اكتب عدد أمتار العينة'; }
        else if (r.cond) { badge.className = 'mini-badge cond'; badge.textContent = 'الشرط مطبق: الجزئي المعتمد = 0'; }
        else { badge.className = 'mini-badge'; badge.textContent = 'بدون تعديل'; }
      }
    } else {
      setTxt('gF_' + i, r.F === null ? '—' : fmtNum(r.F, 2));
      setTxt('gG_' + i, r.G === null ? '—' : fmtNum(r.G, 2));
      setTxt('gH_' + i, r.H === null ? '—' : fmtNum(r.H, 2));
      setTxt('gI_' + i, r.I === null ? '—' : fmtNum(r.I * 100, 2) + '%');
      if (card) card.classList.remove('cond-triggered');
      if (badge) {
        if (!r.hasInput) { badge.className = 'mini-badge empty'; badge.textContent = '—'; }
        else { badge.className = 'mini-badge'; badge.textContent = 'تم الحساب تلقائياً'; }
      }
    }
  });

  const sumEl = document.getElementById('germSummary');
  if (sumEl) sumEl.innerHTML = germSummaryHtml(type, stage, res);
  const printEl = document.getElementById('germPrintTable');
  if (printEl) printEl.innerHTML = germPrintTableHtml(type, stage, res);
  prepGermPrint(res);
}

function germSummaryHtml(type, stage, res) {
  const factor = factorOf(stage);
  let tiles = '', pills = '';
  if (type === 'comm') {
    tiles =
      '<div class="stat-tile"><div class="st-k">فعلي الإنبات (' + factor + ') — متوسط</div><div class="st-v">' + fmtNum(res.avgK, 2) + '</div></div>' +
      '<div class="stat-tile"><div class="st-k">نسبة الإنبات (%) — متوسط</div><div class="st-v">' + (res.avgM === null ? '—' : fmtNum(res.avgM, 1) + '<small>%</small>') + '</div></div>' +
      '<div class="stat-tile"><div class="st-k">الفعلي المنزرع — متوسط</div><div class="st-v">' + fmtNum(res.avgL, 2) + '</div></div>' +
      '<div class="stat-tile"><div class="st-k">المواصفة — متوسط</div><div class="st-v">' + fmtNum(res.avgJ, 2) + '</div></div>';
    pills =
      '<span class="sum-pill">عينات مدخلة<b>' + fmtNum(res.filled, 0) + '</b></span>' +
      '<span class="sum-pill">الجزئي المعتمد<b>' + fmtNum(res.totH, 2) + '</b></span>' +
      '<span class="sum-pill">السليم المعتمد<b>' + fmtNum(res.totI, 2) + '</b></span>' +
      '<span class="sum-pill">الجزئي المدخل<b>' + fmtNum(res.totE, 2) + '</b></span>' +
      '<span class="sum-pill">السليم المدخل<b>' + fmtNum(res.totF, 2) + '</b></span>' +
      '<span class="sum-pill">الإجمالي الأصلي<b>' + fmtNum(res.totG, 2) + '</b></span>';
  } else {
    tiles =
      '<div class="stat-tile"><div class="st-k">فعلي الإنبات (' + factor + ')</div><div class="st-v">' + fmtNum(res.H52, 2) + '</div></div>' +
      '<div class="stat-tile"><div class="st-k">نسبة الإنبات (%)</div><div class="st-v">' + fmtNum(res.I52 * 100, 1) + '<small>%</small></div></div>' +
      '<div class="stat-tile"><div class="st-k">المواصفة</div><div class="st-v">' + fmtNum(res.G52, 2) + '</div></div>' +
      '<div class="stat-tile"><div class="st-k">إجمالي عدد الأمتار</div><div class="st-v">' + fmtNum(res.totF, 2) + '</div></div>';
    pills =
      '<span class="sum-pill">عدد العينات<b>' + fmtNum(res.totB, 2) + '</b></span>' +
      '<span class="sum-pill">العدد الإجمالي<b>' + fmtNum(res.totC, 2) + '</b></span>' +
      '<span class="sum-pill">السليم<b>' + fmtNum(res.totD, 2) + '</b></span>' +
      '<span class="sum-pill">الجزئي<b>' + fmtNum(res.totE, 2) + '</b></span>' +
      '<span class="sum-pill">عدد الأمتار<b>' + fmtNum(res.totF, 2) + '</b></span>';
  }
  return '<div class="summary-card">' +
    '<div class="summary-title"><span>النتيجة الإجمالية — ' + TYPE_LABEL[type] + ' / ' + STAGE_LABEL[stage] + '</span><span class="k-pill">معامل ' + factor + '</span></div>' +
    '<div class="summary-grid">' + tiles + '</div>' +
    '<div class="sum-pills">' + pills + '</div>' +
    '</div>';
}

function germPrintTableHtml(type, stage, res) {
  const factor = factorOf(stage);
  const v = (x, d, suf) => (x === null || x === undefined) ? '—' : fmtNum(x, d) + (suf || '');
  const filled = res.rows.filter(r => r.hasInput);
  if (type === 'comm') {
    const body = filled.map((r, i) =>
      '<tr><td>' + (i + 1) + '</td><td>' + v(r.B, 2) + '</td><td>' + v(r.C, 2) + '</td><td>' + v(r.D, 2) + '</td><td>' + v(r.E, 2) + '</td><td>' + v(r.F, 2) + '</td><td>' + v(r.G, 2) + '</td>' +
      '<td>' + v(r.H, 2) + '</td><td>' + v(r.I, 2) + '</td><td>' + v(r.J, 2) + '</td><td>' + v(r.K, 2) + '</td><td>' + v(r.L, 2) + '</td><td>' + v(r.M, 2) + '%</td></tr>'
    ).join('');
    return '<table class="print-table"><thead><tr>' +
      '<th>م</th><th>عدد العينات</th><th>متوسط مواصفة الزراعة</th><th>عدد أمتار العينة</th><th>الجزئي (مدخل)</th><th>السليم (مدخل)</th><th>الإجمالي الأصلي</th>' +
      '<th>الجزئي المعتمد</th><th>السليم المعتمد</th><th>المواصفة</th><th>فعلي الإنبات (' + factor + ')</th><th>الفعلي المنزرع</th><th>نسبة الإنبات (%)</th>' +
      '</tr></thead><tbody>' + (body || '<tr><td colspan="13">لا توجد بيانات</td></tr>') + '</tbody>' +
      '<tfoot><tr><td colspan="4">الإجمالي / المتوسط</td><td>' + fmtNum(res.totE, 2) + '</td><td>' + fmtNum(res.totF, 2) + '</td><td>' + fmtNum(res.totG, 2) + '</td>' +
      '<td>' + fmtNum(res.totH, 2) + '</td><td>' + fmtNum(res.totI, 2) + '</td><td>' + v(res.avgJ, 2) + '</td><td>' + v(res.avgK, 2) + '</td><td>' + v(res.avgL, 2) + '</td><td>' + v(res.avgM, 2) + '%</td></tr></tfoot></table>';
  }
  const body = filled.map((r, i) =>
    '<tr><td>' + (i + 1) + '</td><td>' + v(r.B, 2) + '</td><td>' + v(r.C, 2) + '</td><td>' + v(r.D, 2) + '</td><td>' + v(r.E, 2) + '</td>' +
    '<td>' + v(r.F, 2) + '</td><td>' + v(r.G, 2) + '</td><td>' + v(r.H, 2) + '</td><td>' + (r.I === null ? '—' : fmtNum(r.I * 100, 2) + '%') + '</td></tr>'
  ).join('');
  return '<table class="print-table"><thead><tr>' +
    '<th>م</th><th>عدد العينات</th><th>العدد الإجمالي</th><th>السليم</th><th>الجزئي</th><th>عدد الأمتار</th><th>المواصفة</th><th>فعلي الإنبات (' + factor + ')</th><th>نسبة الإنبات (%)</th>' +
    '</tr></thead><tbody>' + (body || '<tr><td colspan="9">لا توجد بيانات</td></tr>') + '</tbody>' +
    '<tfoot><tr><td>الإجمالي</td><td>' + fmtNum(res.totB, 2) + '</td><td>' + fmtNum(res.totC, 2) + '</td><td>' + fmtNum(res.totD, 2) + '</td><td>' + fmtNum(res.totE, 2) + '</td>' +
    '<td>' + fmtNum(res.totF, 2) + '</td><td>' + fmtNum(res.G52, 2) + '</td><td>' + fmtNum(res.H52, 2) + '</td><td>' + fmtNum(res.I52 * 100, 2) + '%</td></tr></tfoot></table>';
}

function germFormulaHtml(type, stage) {
  const f = factorOf(stage);
  if (type === 'comm') {
    return '<h4>معادلات التقييم التجاري — ' + STAGE_LABEL[stage] + '</h4>' +
      '<div class="fx">المواصفة = (عدد العينات × متوسط مواصفة الزراعة) ÷ عدد أمتار العينة</div>' +
      '<div class="fx">شرط التعديل: (الجزئي × ' + f + ' + السليم) ÷ عدد الأمتار &gt; المواصفة</div>' +
      '<div class="fx">الجزئي المعتمد = الشرط ? 0 : الجزئي المدخل</div>' +
      '<div class="fx">السليم المعتمد = الشرط ? (متوسط مواصفة الزراعة × عدد العينات) : السليم المدخل</div>' +
      '<div class="fx">فعلي الإنبات = (الجزئي المعتمد × ' + f + ' + السليم المعتمد) ÷ عدد أمتار العينة</div>' +
      '<div class="fx">الفعلي المنزرع = إجمالي الدرنات الأصلي ÷ عدد أمتار العينة</div>' +
      '<div class="fx">نسبة الإنبات % = ((الجزئي المعتمد × ' + f + ' + السليم المعتمد) ÷ (متوسط مواصفة الزراعة × عدد العينات)) × 100</div>' +
      '<div class="fx">المتوسط العام = متوسط (AVERAGE) لصفوف العينات المحسوبة فقط</div>';
  }
  return '<h4>معادلات تقييم التقاوي — ' + STAGE_LABEL[stage] + '</h4>' +
    '<div class="fx">عدد الأمتار = عدد العينات × 3</div>' +
    '<div class="fx">المواصفة = (العدد الإجمالي ÷ عدد العينات) ÷ 3</div>' +
    '<div class="fx">فعلي الإنبات = (الجزئي × ' + f + ' + السليم) ÷ عدد الأمتار</div>' +
    '<div class="fx">نسبة الإنبات % = ((الجزئي × ' + f + ' + السليم) ÷ العدد الإجمالي) × 100</div>' +
    '<div class="fx">صف الإجماليات: SUM للأعمدة، والمواصفة/الفعلي/النسبة تُحسب من الإجماليات</div>';
}

function prepGermPrint(res) {
  res = res || window._germRes;
  const type = state.germ.type, stage = state.germ.stage, factor = factorOf(stage);
  const title = document.getElementById('germPrintTitle');
  if (title) title.textContent = 'تقييم الإنبات ' + TYPE_LABEL[type] + ' — ' + STAGE_LABEL[stage] + ' — مزرعة حليمة (م/ حسين علي)';
  const meta = document.getElementById('germPrintMeta');
  if (meta) meta.textContent = 'المعامل: ' + factor + ' — التاريخ: ' + fmtToday();
}

/* ---------- تعديل الصفوف ---------- */
function onGermInput(i, field, value) {
  const rows = currentGermRows();
  if (!rows[i]) return;
  rows[i][field] = value;
  saveGermDrafts();
  renderGermComputed();
}

function germAddRow() {
  const rows = currentGermRows();
  rows.push(blankGermRow(state.germ.type));
  saveGermDrafts();
  renderGermRows();
  renderGermComputed();
  toast('تمت إضافة عينة جديدة');
}

function germRemoveRow(i) {
  const rows = currentGermRows();
  if (!rows[i]) return;
  if (rowHasInput(rows[i]) && !confirm('حذف العينة رقم ' + (i + 1) + '؟')) return;
  if (rows.length > 1) rows.splice(i, 1);
  else rows[0] = blankGermRow(state.germ.type);
  saveGermDrafts();
  renderGermRows();
  renderGermComputed();
}

function germClearDraft() {
  if (!confirm('مسح بيانات التقييم الحالي؟')) return;
  const rows = currentGermRows();
  const n = Math.max(rows.length, 1);
  state.germ.drafts[germKey(state.germ.type, state.germ.stage)] = Array.from({ length: n }, () => blankGermRow(state.germ.type));
  saveGermDrafts();
  renderGermRows();
  renderGermComputed();
  toast('تم مسح البيانات');
}

/* ---------- حفظ وفتح العملية ---------- */
function saveGermOperation() {
  const type = state.germ.type, stage = state.germ.stage, factor = factorOf(stage);
  const rows = currentGermRows();
  const res = computeGermFor(type, stage, rows);
  if (res.filled === 0) {
    toast('مفيش بيانات — دخل عينات الأول قبل الحفظ', 'error');
    return;
  }
  const noteEl = document.getElementById('germNote');
  const note = noteEl ? noteEl.value.trim() : '';
  let summary;
  if (type === 'comm') {
    summary = [
      { k: 'فعلي الإنبات', v: fmtNum(res.avgK, 2) },
      { k: 'نسبة الإنبات', v: (res.avgM === null ? '—' : fmtNum(res.avgM, 1) + '%') },
      { k: 'الفعلي المنزرع', v: fmtNum(res.avgL, 2) },
      { k: 'عينات', v: fmtNum(res.filled, 0) }
    ];
  } else {
    summary = [
      { k: 'فعلي الإنبات', v: fmtNum(res.H52, 2) },
      { k: 'نسبة الإنبات', v: fmtNum(res.I52 * 100, 1) + '%' },
      { k: 'المواصفة', v: fmtNum(res.G52, 2) },
      { k: 'عينات', v: fmtNum(res.filled, 0) }
    ];
  }
  const item = {
    id: uid('h'),
    ts: new Date().toISOString(),
    type: 'germ_' + type,
    title: 'تقييم إنبات ' + TYPE_LABEL[type] + ' — ' + STAGE_LABEL[stage],
    auto: 'معامل ' + factor + ' — ' + res.filled + ' عينة',
    note,
    data: { type, stage, rows: deepCopy(rows) },
    summary
  };
  addHistory(item);
  if (noteEl) noteEl.value = '';
  toast('تم حفظ العملية في السجل', 'success');
}

function computeGermFor(type, stage, rows) {
  return germCompute(type, stage, rows);
}

function openGermOperation(item) {
  const d = item.data || {};
  const type = d.type === 'seed' ? 'seed' : 'comm';
  const stage = d.stage === 'final' ? 'final' : 'initial';
  state.germ.type = type;
  state.germ.stage = stage;
  const key = germKey(type, stage);
  state.germ.drafts[key] = (Array.isArray(d.rows) && d.rows.length) ? deepCopy(d.rows) : defaultGermRows(type, stage);
  saveGermDrafts();
  store.set(K.germCurrent, { type, stage });
  const noteEl = document.getElementById('germNote');
  if (noteEl) noteEl.value = item.note || '';
  renderGermFull();
  renderHome();
}
