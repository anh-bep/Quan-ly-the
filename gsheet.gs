/* =====================================================================
   QUẢN LÝ THẺ → GOOGLE SHEET  (mã chính; bộ nạp trong Sheet tự tải file này từ GitHub)
   - Lấy thẻ, giao dịch, sao kê từ app Thẻ Xinh theo giờ cố định (chỉ đọc).
   - Mỗi kỳ sao kê một sheet "T12-2026", mỗi năm một sheet "Năm 2027".
   - App là nơi nhập liệu. Sheet tháng được dựng lại mỗi lần cập nhật,
     chỉ cột "Ghi chú tay" là được giữ lại. Sheet năm: các dòng nhập tay
     phía trên vạch "▼ TỰ ĐỘNG" không bao giờ bị đụng tới.
   ===================================================================== */

var TX_URL = 'https://hushwgnyqjvxvwagahin.supabase.co';
var TX_KEY = 'sb_publishable_uzqzuXEiU0XlRBkl9nxPug_YEaMnjEL'; // khoá công khai của app, không phải khoá quản trị
var TZ = 'Asia/Ho_Chi_Minh';
var DEFAULT_START = '2026-11'; // lương tháng bắt đầu lấy dữ liệu
var MANUAL_ROWS = ["Long's salary", "TA's salary", 'Tiêu vặt Long', 'Tiêu vặt TA', 'Savings', 'Gia đình', 'Tiền ăn',
  'Chi phí dịch vụ chung cư', 'Tiền vay', 'Dự trù'];
var FOOD_JAR = 'Hũ tiền ăn'; // khoản chi lấy từ hũ tiền ăn (dòng "Tiền ăn" ở sheet năm)
var MARK = '▼ TỰ ĐỘNG TỪ QUẢN LÝ THẺ – đừng sửa từ dòng này trở xuống';
function isMark(v) { return typeof v === 'string' && v.indexOf('▼ TỰ ĐỘNG') === 0; }
var C = { head: '#1C7A80', total: '#B5E9EB', mark: '#85CED1', input: '#FFF8F2', bg: '#F1FAFA', ink: '#14383B', mute: '#6B7F82', red: '#C0392B', font: 'Roboto', size: 10 }; // màu theo file công chúa đã chỉnh

/* ---------------- Danh mục: giống hệt app ---------------- */
var CATS = [['an', 'Ăn uống'], ['mua', 'Mua sắm'], ['sieuthi', 'Siêu thị'], ['thoitrang', 'Thời trang'], ['online', 'Mua online'],
  ['dilai', 'Đi lại'], ['hoadon', 'Hoá đơn'], ['giaitri', 'Giải trí'], ['suckhoe', 'Sức khoẻ'], ['dulich', 'Du lịch'],
  ['nuocngoai', 'Nước ngoài'], ['hoc', 'Học tập'], ['mypham', 'Mỹ phẩm'], ['giadung', 'Gia dụng'], ['giadinh', 'Gia đình'], ['khac', 'Khác']];
var CATN = {}; CATS.forEach(function (c) { CATN[c[0]] = c[1]; });
var ROW_FEE = 'Phí / lãi', ROW_BACK = 'Hoàn tiền';
var CAT_ROWS = CATS.map(function (c) { return c[1]; }).concat([ROW_FEE, ROW_BACK]);
var L_ = { chi: 'Chi tiêu', phi: 'Phí / lãi', hoan: 'Hoàn tiền', tt: 'Thanh toán', gop: 'Trả góp' };

/* ---------------- Ngày & kỳ sao kê: cùng công thức với app ---------------- */
function pad(n) { return (n < 10 ? '0' : '') + n; }
function ymOf(k) { var p = k.split('-'); return +p[0] * 12 + (+p[1] - 1); }
function daysIn(ym) { return new Date(Date.UTC(Math.floor(ym / 12), ym % 12 + 1, 0)).getUTCDate(); }
function ymKey(ym, day) { return Math.floor(ym / 12) + '-' + pad(ym % 12 + 1) + '-' + pad(Math.min(day, daysIn(ym))); }
function stmtKey(c, ym) { return ymKey(ym, +c.stmtDay || 1); }
function dueKey(c, ym) { return ymKey(+c.dueDay > +c.stmtDay ? ym : ym + 1, +c.dueDay || 1); }
function stmtIdx(c, k) { var ym = ymOf(k); return k <= stmtKey(c, ym) ? ym : ym + 1; }
function sheetName(ym) { return 'T' + (ym % 12 + 1) + '-' + Math.floor(ym / 12); }
function serial(k) { var p = k.split('-'); return (Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(1899, 11, 30)) / 86400000; }
function cardLabel(c) { return (c.name || c.bank || 'Thẻ') + (c.last4 ? ' *' + c.last4 : ''); }
function todayKey() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

/* ---------------- Kỳ lương: lương ngày 25 trả cho sao kê có hạn thanh toán sau ngày đó ----------------
   Một kỳ sao kê thuộc "lương tháng X" nếu ngày nhận lương gần nhất (trước hoặc đúng hạn thanh toán) là ngày 25/X.
   VD hạn 28/12 → lương T12; hạn 10/01 → lương T12; hạn 21/12 → lương T11. */
function salaryDay() { return +(props().getProperty('LUONG') || 25); }
function salaryYm(due) { return ymOf(due) - (+due.slice(8, 10) >= salaryDay() ? 0 : 1); }
function addDay(k, n) { var p = k.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
function dm(k) { return k.slice(8, 10) + '/' + k.slice(5, 7); }

/* ---------------- Dựng dữ liệu (không đụng tới Sheet) ---------------- */
function buildModel(docs, startYm, today) {
  var cards = [], byId = {}, txs = [], stmts = [], who = [];
  docs.forEach(function (d) {
    var x = d.data || {};
    if (d.kind === 'card') { x.id = d.id; cards.push(x); byId[d.id] = x; }
    else if (d.kind === 'tx') { x.id = d.id; txs.push(x); }
    else if (d.kind === 'stmt') { x.id = d.id; stmts.push(x); }
    else if (d.kind === 'setting' && d.id === 'setting:main' && Array.isArray(x.who)) who = x.who.filter(String);
  });
  who = who.filter(function (w) { return w !== FOOD_JAR; });
  cards.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  var S = {}; // lương tháng → { entries: [{card, k, ...}], rows: [] }
  var endYm = startYm;
  cards.forEach(function (c) {
    var my = txs.filter(function (t) { return t.card === c.id && t.date; });
    var ss = stmts.filter(function (x) { return x.card === c.id && x.closeDate; }).sort(function (a, b) { return a.closeDate < b.closeDate ? 1 : -1; });
    var A = ss[0] || null, kA = A ? stmtIdx(c, A.closeDate) : null;
    // Sổ cái giống app: mốc = sao kê mới nhất, giao dịch trước mốc không cộng lại
    var L = [], R = {}; // R[k] = các dòng giao dịch hiển thị của kỳ k
    function addRow(k, r) { (R[k] = R[k] || []).push(r); }
    my.forEach(function (t) {
      var a = +t.amount || 0, note = t.note || '', w = t.who || '', cat = t.cat === 'khac' && t.catText ? 'Khác' : (CATN[t.cat] || 'Khác');
      if (t.type === 'chi' && t.inst && +t.inst.months > 1) {
        var n = Math.max(1, +t.inst.months), fee = +t.inst.fee || 0, p = Math.floor(a / n), k0 = stmtIdx(c, t.date);
        for (var i = 0; i < n; i++) {
          var pr = i === n - 1 ? a - p * (n - 1) : p, k = k0 + i, pd = stmtKey(c, k);
          if (!A || pd > A.closeDate) L.push({ k: k, amt: pr + fee });
          addRow(k, { id: t.id + '#' + (i + 1), date: t.date, note: (note || 'Trả góp') + ' (góp ' + (i + 1) + '/' + n + ')', type: L_.gop, cat: cat, who: w, amt: pr + fee });
        }
        return;
      }
      var k = stmtIdx(c, t.date), r = { id: t.id, date: t.date, note: note + (t.cat === 'khac' && t.catText ? ' [' + t.catText + ']' : ''), who: w };
      if (t.type === 'tt') { r.type = L_.tt; r.cat = 'Thanh toán thẻ'; r.amt = -a; r.who = ''; }
      else if (t.type === 'hoan') { r.type = L_.hoan; r.cat = ROW_BACK; r.amt = -a; }
      else if (t.type === 'phi') { r.type = L_.phi; r.cat = ROW_FEE; r.amt = a; }
      else { r.type = L_.chi; r.cat = cat; r.amt = a; }
      addRow(k, r);
      if (!A || t.date > A.closeDate) L.push({ k: k, amt: r.amt });
    });
    if (A) L.push({ k: kA, amt: +A.balance || 0 });
    var cur = stmtIdx(c, today);
    var first = stmtIdx(c, ymKey(startYm - 2, 1));
    for (var k = first; k <= cur; k++) {
      var sk = ss.filter(function (x) { return stmtIdx(c, x.closeDate) === k; })[0] || null;
      var due = (sk && sk.dueDate) || dueKey(c, k), sm = salaryYm(due);
      if (sm < startYm) continue;
      var B = null;
      if (sk) B = +sk.balance || 0;
      else if (!A || k >= kA) B = L.filter(function (p) { return p.k <= k; }).reduce(function (s, p) { return s + p.amt; }, 0);
      var paid = my.filter(function (t) { return (t.type === 'tt' || t.type === 'hoan') && stmtIdx(c, t.date) === k + 1; }).reduce(function (s, t) { return s + (+t.amount || 0); }, 0);
      var e = { card: c.id, k: k, from: addDay(stmtKey(c, k - 1), 1), to: stmtKey(c, k), due: due, stmt: sk, B: B, paid: paid, open: k === cur, rows: R[k] || [] };
      (S[sm] = S[sm] || { entries: [] }).entries.push(e);
      if (sm > endYm) endYm = sm;
    }
  });
  // nhãn thẻ: nếu 1 thẻ có 2 kỳ trong cùng 1 tháng lương thì thêm ngày chốt để phân biệt
  Object.keys(S).forEach(function (sm) {
    var cnt = {}; S[sm].entries.forEach(function (e) { cnt[e.card] = (cnt[e.card] || 0) + 1; });
    S[sm].entries.forEach(function (e) { e.label = cardLabel(byId[e.card]) + (cnt[e.card] > 1 ? ' (chốt ' + dm(e.to) + ')' : ''); });
  });
  var months = [];
  for (var ym = startYm; ym <= endYm; ym++) months.push({ ym: ym, entries: (S[ym] || { entries: [] }).entries });
  return { cards: cards, byId: byId, who: who, months: months };
}

/* ---------------- Lấy dữ liệu từ Supabase bằng chìa chỉ-xem ---------------- */
function fetchDocs(token) {
  var all = [], off = 0, group = '';
  for (var guard = 0; guard < 40; guard++) {
    var res = UrlFetchApp.fetch(TX_URL + '/rest/v1/rpc/thexinh_export', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { apikey: TX_KEY }, payload: JSON.stringify({ p_token: token, p_offset: off })
    });
    var code = res.getResponseCode(), body = res.getContentText();
    if (code !== 200) { var msg = body; try { msg = JSON.parse(body).message || body; } catch (e) {} throw new Error(msg); }
    var j = JSON.parse(body); group = j.group;
    all = all.concat(j.docs || []);
    if (!j.more) break;
    off += 500;
  }
  return { group: group, docs: all };
}

/* ---------------- Menu ---------------- */
// Danh sách mục menu. Bộ nạp (loader) đọc danh sách này để dựng menu, nên thêm mục mới ở đây là đủ.
function menuSpec() {
  return [
    ['1. Dán chìa khoá từ app', 'nhapChiaKhoa'],
    ['2. Cập nhật ngay', 'capNhat'],
    ['3. Bật cập nhật tự động mỗi ngày', 'batTuDong'],
    null,
    ['Tắt cập nhật tự động', 'tatTuDong'],
    ['Đổi tháng lương bắt đầu lấy dữ liệu', 'doiKyBatDau'],
    ['Đổi ngày nhận lương (đang là ngày ' + salaryDay() + ')', 'doiNgayLuong'],
    ['Dùng sheet năm đang mở làm mẫu định dạng', 'datMauNam']
  ];
}
function onOpen() {
  var m = SpreadsheetApp.getUi().createMenu('\uD83D\uDCB3 Quản lý thẻ');
  menuSpec().forEach(function (it) { if (it) m.addItem(it[0], it[1]); else m.addSeparator(); });
  m.addToUi();
}

function props() { return PropertiesService.getScriptProperties(); }
function nhapChiaKhoa() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Chìa khoá Quản lý thẻ', 'Trong app: Cài đặt → Google Sheet → Tạo chìa khoá → Copy. Dán vào đây:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var tok = r.getResponseText().trim();
  if (!/^txs_[0-9a-f]{48}$/.test(tok)) { ui.alert('Chìa khoá chưa đúng. Chìa đúng bắt đầu bằng "txs_" và dài 52 ký tự.'); return; }
  props().setProperty('TOKEN', tok);
  capNhat();
}
function doiKyBatDau() {
  var ui = SpreadsheetApp.getUi(), cur = props().getProperty('START') || DEFAULT_START;
  var r = ui.prompt('Kỳ bắt đầu', 'Lấy dữ liệu từ lương tháng nào? Nhập dạng mm/yyyy (đang là ' + cur.split('-')[1] + '/' + cur.split('-')[0] + '):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var m = r.getResponseText().trim().match(/^(\d{1,2})\s*[\/\-.]\s*(\d{4})$/);
  if (!m || +m[1] < 1 || +m[1] > 12) { ui.alert('Nhập dạng 12/2026 nhé'); return; }
  props().setProperty('START', m[2] + '-' + pad(+m[1]));
  capNhat();
}
function doiNgayLuong() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Ngày nhận lương', 'Lương về ngày mấy hằng tháng? (1–31)', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var d = parseInt(r.getResponseText(), 10); if (!(d >= 1 && d <= 31)) { ui.alert('Nhập số từ 1 đến 31 nhé'); return; }
  props().setProperty('LUONG', String(d)); capNhat();
}
function batTuDong() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Cập nhật tự động', 'Mấy giờ mỗi ngày? Nhập số giờ 0–23 (ví dụ 7 là khoảng 7h–8h sáng):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var h = parseInt(r.getResponseText(), 10);
  if (!(h >= 0 && h <= 23)) { ui.alert('Nhập một số từ 0 đến 23 nhé'); return; }
  tatTuDong(true);
  ScriptApp.newTrigger('capNhat').timeBased().everyDays(1).atHour(h).inTimezone(TZ).create();
  ui.alert('Đã bật. Mỗi ngày khoảng ' + h + 'h–' + (h + 1) + 'h, Sheet tự lấy dữ liệu mới từ app.');
}
function tatTuDong(silent) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'capNhat') ScriptApp.deleteTrigger(t); });
  if (silent !== true) SpreadsheetApp.getUi().alert('Đã tắt cập nhật tự động.');
}

/* ---------------- Cập nhật ---------------- */
function capNhat() {
  var ss = SpreadsheetApp.getActive(), tok = props().getProperty('TOKEN');
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try {
    if (!tok) throw new Error('Chưa có chìa khoá. Vào menu \uD83D\uDCB3 Quản lý thẻ → 1. Dán chìa khoá từ app');
    var got = fetchDocs(tok);
    detectSep(ss);
    var startYm = ymOf((props().getProperty('START') || DEFAULT_START) + '-01');
    var md = buildModel(got.docs, startYm, todayKey());
    var stamp = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    // giữ "Ghi chú tay" của mọi sheet tháng (dòng có thể chuyển sheet)
    var keep = {};
    ss.getSheets().forEach(function (sh) {
      if (!/^T\d{1,2}-\d{4}$/.test(sh.getName())) return;
      var v = sh.getDataRange().getValues(), hr = -1;
      var im = -1, inote = -1;
      for (var i = 0; i < v.length; i++) if (v[i][0] === 'Ngày' && v[i].indexOf('Mã') >= 0) { hr = i; im = v[i].indexOf('Mã'); inote = v[i].indexOf('Ghi chú tay'); break; }
      if (hr >= 0 && inote >= 0) for (var j = hr + 1; j < v.length; j++) if (v[j][im] && String(v[j][inote]).trim()) keep[v[j][im]] = v[j][inote];
    });
    md.months.forEach(function (mo) { mo.lay = writeMonth(ss, md, mo, stamp, keep); });
    var years = {}; md.months.forEach(function (mo) { years[Math.floor(mo.ym / 12)] = true; });
    var tplY = +(yearTplName().replace(/\D/g, '')) || 0;
    Object.keys(years).map(Number).sort(function (a, b) { return (b === tplY) - (a === tplY) || a - b; }).forEach(function (y) { writeYear(ss, md, y, stamp); });
    arrange(ss);
    props().setProperty('LAST_OK', stamp); props().deleteProperty('LAST_ERR');
    try { ss.toast('Đã cập nhật ' + stamp, 'Quản lý thẻ'); } catch (e) {}
  } catch (e) {
    props().setProperty('LAST_ERR', String(e.message || e));
    try { ss.toast('Lỗi: ' + (e.message || e), 'Quản lý thẻ', 15); } catch (e2) {}
    markError(ss, String(e.message || e));
    throw e;
  } finally { lock.releaseLock(); }
}

function markError(ss, msg) {
  ss.getSheets().forEach(function (sh) {
    if (/^Năm \d{4}$/.test(sh.getName())) sh.getRange('D1').setValue('⚠️ Lần cập nhật ' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + ' bị lỗi: ' + msg).setFontColor(C.red);
  });
}
function styleBase(rg) { return rg.setFontFamily(C.font).setFontSize(C.size).setFontColor(C.ink).setVerticalAlignment('middle'); }
function head(rg) { return rg.setBackground(C.head).setFontColor('#FFFFFF').setFontWeight('bold').setWrap(true); }
function money(rg) { return rg.setNumberFormat('#,##0;-#,##0;"-"'); }
/* Dấu ngăn cách trong công thức: Sheet tiếng Việt (và nhiều nước) dùng ";" thay cho "," */
var SEP = ',';
function detectSep(ss) {
  var t = ss.insertSheet('_txsep_' + Date.now());
  try {
    t.getRange('A1').setFormula('=SUM(1,2)'); SpreadsheetApp.flush();
    SEP = t.getRange('A1').getValue() === 3 ? ',' : ';';
  } catch (e) { SEP = /^(en|ja|zh|ko|th|he|ar|hi)/i.test(ss.getSpreadsheetLocale() || '') ? ',' : ';'; }
  finally { ss.deleteSheet(t); }
}
/* Đổi "," thành SEP trong công thức, bỏ qua phần nằm trong ngoặc kép (tên thẻ, chữ) */
function fx(v) {
  if (SEP === ',' || typeof v !== 'string' || v.charAt(0) !== '=') return v;
  var out = '', q = false;
  for (var i = 0; i < v.length; i++) { var ch = v.charAt(i); if (ch === '"') q = !q; out += (!q && ch === ',') ? SEP : ch; }
  return out;
}
function fxRows(a) { return a.map(function (r) { return r.map(fx); }); }
function col(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

/* Sheet "lương tháng": mỗi thẻ 1 dòng = kỳ sao kê trả bằng lương tháng đó */
var MCOLS = 12;
function writeMonth(ss, md, mo, stamp, keep) {
  var name = sheetName(mo.ym), sh = ss.getSheetByName(name);
  if (sh) { sh.clear(); sh.getBandings().forEach(function (b) { b.remove(); }); try { sh.showColumns(1, sh.getMaxColumns()); } catch (e) {} }
  else sh = ss.insertSheet(name);
  if (sh.getMaxColumns() < 13) sh.insertColumnsAfter(sh.getMaxColumns(), 13 - sh.getMaxColumns());
  var E = mo.entries, rows = [];
  E.forEach(function (e) { e.rows.forEach(function (r) { rows.push({ r: r, e: e }); }); });
  rows.sort(function (a, b) { return (md.cards.indexOf(md.byId[a.e.card]) - md.cards.indexOf(md.byId[b.e.card])) || (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : 0) || (a.r.id < b.r.id ? -1 : 1); });
  var whoCols = ['Chung', FOOD_JAR].concat(md.who);
  rows.forEach(function (x) { if (x.r.who && whoCols.indexOf(x.r.who) < 0) whoCols.push(x.r.who); });
  var nE = E.length, r0 = 4, rt = r0 + Math.max(nE, 1), rCat = rt + 3, rc = rCat + 1 + CAT_ROWS.length, rData = rc + 3;
  var d0 = rData + 1, d1 = Math.max(d0, rData + rows.length);
  var need = d1 + 5; if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  styleBase(sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()));
  var y = Math.floor(mo.ym / 12), m = mo.ym % 12 + 1;
  sh.getRange('A1').setValue('\uD83D\uDCB3 Lương tháng ' + pad(m) + '/' + y + ' – các kỳ sao kê cần trả').setFontSize(13).setFontWeight('bold').setFontColor(C.head);
  sh.getRange('A2').setValue('Lấy từ app Quản lý thẻ lúc ' + stamp + '. Mỗi thẻ là kỳ sao kê có hạn thanh toán trả bằng lương ngày ' + salaryDay() + '/' + pad(m) + '. Sửa giao dịch trong app; ở đây chỉ ghi được cột "Ghi chú tay".').setFontColor(C.mute).setFontSize(9);
  var B = function (c) { return '$' + c + '$' + d0 + ':$' + c + '$' + d1; };
  head(sh.getRange(3, 1, 1, MCOLS)).setValues([['Thẻ', 'Kỳ sao kê', 'Chi tiêu & phí', 'Hoàn tiền', 'Trả góp kỳ này', 'Cộng kỳ (app tính)', 'Sao kê ngân hàng', 'Chênh lệch', 'Số phải trả', 'Hạn thanh toán', 'Đã trả / hoàn', 'Còn phải trả']]);
  var lay = { cardRows: {}, rCat: rCat, rc: rc, whoCol: {} };
  if (nE) {
    var v1 = [], f1 = [], v2 = [], f2 = [];
    E.forEach(function (e, i) {
      var r = r0 + i, q = '"' + e.label.replace(/"/g, '""') + '"';
      (lay.cardRows[e.card] = lay.cardRows[e.card] || []).push(r);
      v1.push([e.label, dm(e.from) + ' – ' + dm(e.to) + (e.open ? ' (đang mở)' : '')]);
      f1.push(['=SUMIFS(' + B('G') + ',' + B('B') + ',' + q + ',' + B('D') + ',"' + L_.chi + '")+SUMIFS(' + B('G') + ',' + B('B') + ',' + q + ',' + B('D') + ',"' + L_.phi + '")',
        '=-SUMIFS(' + B('G') + ',' + B('B') + ',' + q + ',' + B('D') + ',"' + L_.hoan + '")',
        '=SUMIFS(' + B('G') + ',' + B('B') + ',' + q + ',' + B('D') + ',"' + L_.gop + '")',
        '=C' + r + '-D' + r + '+E' + r]);
      // Số phải trả: sao kê ngân hàng nếu đã nhập, chưa có thì đúng số app đang tính cho kỳ này
      v2.push([e.stmt ? +e.stmt.balance || 0 : '', e.stmt ? '=G' + r + '-F' + r : '', e.stmt ? '=G' + r : (e.open || e.B == null ? '=F' + r : e.B), serial(e.due), e.paid]);
      f2.push(['=MAX(0,I' + r + '-K' + r + ')']);
    });
    sh.getRange(r0, 1, nE, 2).setValues(v1);
    sh.getRange(r0, 1, nE, 1).setFontWeight('bold');
    sh.getRange(r0, 3, nE, 4).setFormulas(fxRows(f1));
    sh.getRange(r0, 7, nE, 5).setValues(fxRows(v2));
    sh.getRange(r0, 12, nE, 1).setFormulas(fxRows(f2));
    sh.getRange(r0, 7, nE, 1).setBackground(C.input);
    sh.getRange(r0, 9, nE, 1).setFontWeight('bold');
    sh.getRange(r0, 10, nE, 1).setNumberFormat('dd/mm/yyyy');
  } else sh.getRange(r0, 1).setValue('Không có kỳ sao kê nào trả bằng lương tháng này').setFontColor(C.mute);
  sh.getRange(rt, 1).setValue('Cộng');
  ['C', 'D', 'E', 'F', 'G', 'I', 'K', 'L'].forEach(function (c) { sh.getRange(c + rt).setFormula(nE ? '=SUM(' + c + r0 + ':' + c + (rt - 1) + ')' : '=0'); });
  sh.getRange(rt, 1, 1, MCOLS).setFontWeight('bold').setBackground(C.total);
  money(sh.getRange(r0, 3, rt - r0 + 1, 7)); money(sh.getRange(r0, 11, rt - r0 + 1, 2));
  sh.getRange(rt + 1, 1).setValue('Số phải trả = sao kê ngân hàng nếu đã nhập trong app; chưa có thì là số app đang tính cho kỳ đó (giống màn hình chi tiết thẻ). Chênh lệch ≠ 0: app thiếu/thừa giao dịch, phí, lãi hoặc dư nợ kỳ trước. "Đã trả / hoàn" = tiền trả và hoàn tiền sau ngày chốt.').setFontColor(C.mute).setFontSize(9);
  lay.totalRow = rt;

  var nW = whoCols.length;
  head(sh.getRange(rCat, 1, 1, 2 + nW)).setValues([['Hạng mục', 'Tổng'].concat(whoCols)]);
  whoCols.forEach(function (w, i) { lay.whoCol[w] = col(3 + i); });
  var cf = CAT_ROWS.map(function (h, i) {
    var r = rCat + 1 + i, line = ['=SUMIFS(' + B('G') + ',' + B('E') + ',$A' + r + ')'];
    whoCols.forEach(function (w) { line.push(w === 'Chung' ? '=SUMIFS(' + B('G') + ',' + B('E') + ',$A' + r + ',' + B('F') + ',"")' : '=SUMIFS(' + B('G') + ',' + B('E') + ',$A' + r + ',' + B('F') + ',' + col(3 + whoCols.indexOf(w)) + '$' + rCat + ')'); });
    return line;
  });
  sh.getRange(rCat + 1, 1, CAT_ROWS.length, 1).setValues(CAT_ROWS.map(function (h) { return [h]; }));
  sh.getRange(rCat + 1, 2, CAT_ROWS.length, 1 + nW).setFormulas(fxRows(cf));
  sh.getRange(rc, 1).setValue('Cộng');
  for (var k = 0; k < 1 + nW; k++) { var cl = col(2 + k); sh.getRange(rc, 2 + k).setFormula('=SUM(' + cl + (rCat + 1) + ':' + cl + (rc - 1) + ')'); }
  sh.getRange(rc, 1, 1, 2 + nW).setFontWeight('bold').setBackground(C.total);
  money(sh.getRange(rCat + 1, 2, CAT_ROWS.length + 1, 1 + nW));
  lay.catRow = {}; CAT_ROWS.forEach(function (h, i) { lay.catRow[h] = rCat + 1 + i; });

  head(sh.getRange(rData, 1, 1, 8)).setValues([['Ngày', 'Thẻ', 'Nội dung', 'Loại', 'Hạng mục', 'Ai chi', 'Số tiền', 'Ghi chú tay']]);
  sh.getRange(rData, 13).setValue('Mã');
  if (rows.length) {
    sh.getRange(d0, 1, rows.length, 8).setValues(rows.map(function (x) {
      return [serial(x.r.date), x.e.label, x.r.note, x.r.type, x.r.cat, x.r.who, x.r.amt, keep[x.r.id] || ''];
    }));
    sh.getRange(d0, 13, rows.length, 1).setValues(rows.map(function (x) { return [x.r.id]; }));
    sh.getRange(d0, 1, rows.length, 1).setNumberFormat('dd/mm/yyyy');
    money(sh.getRange(d0, 7, rows.length, 1));
    var bd = sh.getRange(d0, 1, rows.length, 8).applyRowBanding(SpreadsheetApp.BandingTheme.CYAN, false, false);
    try { bd.setFirstRowColor('#FFFFFF').setSecondRowColor(C.bg); } catch (e) {}
    sh.getRange(d0, 8, rows.length, 1).setBackground(C.input);
    rows.forEach(function (x, i) { if (x.r.type === L_.tt) sh.getRange(d0 + i, 1, 1, 7).setFontColor(C.mute); });
  } else sh.getRange(d0, 1).setValue('Chưa có giao dịch').setFontColor(C.mute);
  sh.setFrozenRows(0);
  sh.setColumnWidth(1, 140); sh.setColumnWidths(2, MCOLS - 1, 108); sh.setColumnWidth(3, 180); sh.setColumnWidth(8, 140);
  sh.hideColumns(13); // cột M = "Mã": để Sheet nhận ra dòng nào là dòng nào
  sh.setTabColor(C.head);
  return lay;
}

/* ======================= SHEET NĂM =======================
   - Sheet mẫu (mặc định "Năm 2026", đổi được trong menu): công chúa tự chỉnh màu, chữ, nhãn, xoá dòng.
     Mỗi lần cập nhật, đoạn mã CHỈ ghi lại công thức (cột B–N) của các dòng tự động, không đụng định dạng hay nhãn.
   - Các sheet năm khác: chép bố cục + định dạng phần tự động từ sheet mẫu, chép định dạng phần nhập tay
     (giữ nguyên số đã nhập), rồi ghi công thức của năm đó.
   - Mỗi dòng tự động có một "mã dòng" ở cột P (ẩn) để đoạn mã nhận ra dòng nào là dòng nào. */
var KEYCOL = 16;
function yearTplName() { return props().getProperty('YEAR_TEMPLATE') || 'Năm 2026'; }
function datMauNam() {
  var sh = SpreadsheetApp.getActiveSheet(), ui = SpreadsheetApp.getUi();
  if (!/^Năm \d{4}$/.test(sh.getName())) { ui.alert('Mở một sheet "Năm ...." rồi chọn lại mục này.'); return; }
  props().setProperty('YEAR_TEMPLATE', sh.getName());
  ui.alert('Từ giờ "' + sh.getName() + '" là sheet mẫu: các sheet năm khác sẽ theo bố cục và định dạng của sheet này.');
  capNhat();
}
function findMark(sh) {
  var v = sh.getRange(1, 1, sh.getMaxRows(), 1).getValues();
  for (var i = 0; i < v.length; i++) if (isMark(v[i][0])) return i + 1;
  return -1;
}
function norm(x) { return String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
/* Đọc mã dòng (cột P). Sheet cũ chưa có mã thì nhận diện theo nhãn một lần rồi ghi mã vào. */
function readKeys(sh, mk, md) {
  var n = sh.getLastRow() - mk; if (n <= 0) return {};
  var keys = sh.getRange(mk + 1, KEYCOL, n, 1).getValues(), at = {}, any = false, i;
  for (i = 0; i < n; i++) if (keys[i][0]) { at[keys[i][0]] = mk + 1 + i; any = true; }
  if (any) return at;
  var v = sh.getRange(mk + 1, 1, n, 2).getValues(), sec = 0, sec2 = 0, write = [];
  var cardBy = {}; md.cards.forEach(function (c) { cardBy[norm('THẺ ' + cardLabel(c))] = c.id; });
  var whoAll = ['Chung', FOOD_JAR].concat(md.who), catBy = {}; CAT_ROWS.forEach(function (h) { catBy[norm(h)] = h; });
  for (i = 0; i < n; i++) {
    var lab = String(v[i][0] || ''), L = norm(lab), isData = String(v[i][1] || '') !== '', k = '';
    if (!isData) {
      if (/^1\.|thẻ tín dụng/.test(L)) sec = 1; else if (/^2\.|không phải chi chung/.test(L)) { sec = 2; sec2 = 0; }
      else if (/^3\.|cấn trừ|còn lại/.test(L)) sec = 3; else if (/^4\.|theo người/.test(L)) sec = 4; else if (/^5\.|hạng mục/.test(L)) sec = 5;
    } else if (/^balance/.test(L)) k = 'balance';
    else if (sec === 1) k = cardBy[L] ? 'card:' + cardBy[L] : (/tổng trả thẻ/.test(L) ? 'cardSum' : '');
    else if (sec === 2) k = /trả lại|mượn/.test(L) ? 'borrow' : /hũ tiền ăn/.test(L) ? 'food' : /chung/.test(L) ? 'common' : '';
    else if (sec === 3) {
      if (/tiền ăn/.test(L)) k = 'left:' + FOOD_JAR;
      else { var nm = L.replace(/tiêu vặt/, '').replace(/(còn lại|sau).*$/, '').trim(); md.who.forEach(function (w) { if (norm(w) === nm) k = 'left:' + w; }); }
    } else if (sec === 4) whoAll.forEach(function (w) { if (norm(w) === L) k = 'who:' + w; });
    else if (sec === 5) k = catBy[L] ? 'cat:' + catBy[L] : (L === 'cộng' ? 'catSum' : '');
    write.push([k]); if (k) at[k] = mk + 1 + i;
  }
  sh.getRange(mk + 1, KEYCOL, n, 1).setValues(write);
  return at;
}
/* Dựng phần tự động từ đầu (chỉ dùng khi chưa có sheet mẫu) */
function freshBlock(sh, mk, md) {
  var rows = [], st = [];
  function sec(t) { rows.push([t, '']); st.push('sec'); }
  function gap() { rows.push(['', '']); st.push(''); }
  function row(lab, key, style) { rows.push([lab, key]); st.push(style || 'row'); }
  sec('1. Thẻ tín dụng – số phải trả theo sao kê (link sheet lương tháng, cột "Số phải trả")');
  md.cards.forEach(function (c) { row('THẺ ' + cardLabel(c), 'card:' + c.id); });
  row('Tổng trả thẻ', 'cardSum', 'total'); gap();
  sec('2. Phần trong thẻ không phải chi chung của nhà');
  row('Người khác trả lại (mượn tạm: ' + (md.who.join(', ') || 'chưa đặt tên') + ')', 'borrow');
  row('Trả thẻ bằng hũ tiền ăn (đã có trong dòng Tiền ăn)', 'food');
  row('Chi tiêu chung của nhà qua thẻ', 'common', 'total'); gap();
  row('BALANCE (thu – chi, sau khi trừ phần người khác trả lại và phần hũ tiền ăn)', 'balance', 'total'); gap();
  sec('3. Số tiền còn lại sau khi cấn trừ thẻ');
  row('Tiền ăn', 'left:' + FOOD_JAR); md.who.forEach(function (w) { row('Tiêu vặt ' + w, 'left:' + w); }); gap();
  sec('4. Chi tiêu thẻ theo người (link sheet lương tháng)');
  ['Chung', FOOD_JAR].concat(md.who).forEach(function (w) { row(w, 'who:' + w); }); gap();
  sec('5. Chi tiêu thẻ theo hạng mục (link sheet lương tháng)');
  CAT_ROWS.forEach(function (h) { row(h, 'cat:' + h); }); row('Cộng', 'catSum', 'total');
  var need = mk + rows.length + 2; if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  var rg = sh.getRange(mk + 1, 1, rows.length, KEYCOL); rg.clear(); styleBase(rg);
  rows.forEach(function (r, i) {
    var R = mk + 1 + i; sh.getRange(R, 1).setValue(r[0]); sh.getRange(R, KEYCOL).setValue(r[1]);
    if (st[i] === 'sec') sh.getRange(R, 1).setFontWeight('bold').setFontColor(C.head);
    if (st[i] === 'row' || st[i] === 'total') money(sh.getRange(R, 2, 1, 13));
    if (st[i] === 'total') sh.getRange(R, 1, 1, 14).setFontWeight('bold').setBackground(C.total);
  });
}
/* Thêm dòng cho thẻ / người / hạng mục mới (sao định dạng từ dòng cùng nhóm phía trên) */
function addMissingRows(sh, at, md) {
  function insertAfter(afterRow, label, key) {
    sh.insertRowsAfter(afterRow, 1);
    sh.getRange(afterRow, 1, 1, KEYCOL).copyTo(sh.getRange(afterRow + 1, 1, 1, KEYCOL), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange(afterRow + 1, 1).setValue(label); sh.getRange(afterRow + 1, KEYCOL).setValue(key);
    Object.keys(at).forEach(function (k) { if (at[k] > afterRow) at[k]++; }); at[key] = afterRow + 1;
  }
  function lastOf(prefix) { var m = 0; Object.keys(at).forEach(function (k) { if (k.indexOf(prefix) === 0 && at[k] > m) m = at[k]; }); return m; }
  md.cards.forEach(function (c) { var k = 'card:' + c.id; if (!at[k]) { var a = lastOf('card:') || (at.cardSum ? at.cardSum - 1 : 0); if (a) insertAfter(a, 'THẺ ' + cardLabel(c), k); } });
  ['Chung', FOOD_JAR].concat(md.who).forEach(function (w) { var k = 'who:' + w; if (!at[k]) { var a = lastOf('who:'); if (a) insertAfter(a, w, k); } });
  CAT_ROWS.forEach(function (h) { var k = 'cat:' + h; if (!at[k]) { var a = lastOf('cat:'); if (a) insertAfter(a, h, k); } });
}
/* Sao phần tự động + định dạng phần nhập tay từ sheet mẫu sang sheet năm khác */
function mirrorFromTemplate(tpl, sh, mk) {
  var mkT = findMark(tpl), nT = tpl.getLastRow() - mkT;
  if (mkT < 0 || nT <= 0) return false;
  var cols = Math.max(KEYCOL, tpl.getLastColumn());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
  var need = mk + nT + 2; if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  var below = sh.getMaxRows() - mk; if (below > 0) sh.getRange(mk + 1, 1, below, sh.getMaxColumns()).clear();
  tpl.getRange(mkT, 1, nT + 1, cols).copyTo(sh.getRange(mk, 1, nT + 1, cols)); // vạch + phần tự động (nhãn, định dạng, mã dòng)
  if (mkT === mk) tpl.getRange(1, 1, mk - 1, cols).copyTo(sh.getRange(1, 1, mk - 1, cols), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  for (var c = 1; c <= cols; c++) sh.setColumnWidth(c, tpl.getColumnWidth(c));
  for (var r = 0; r <= nT; r++) sh.setRowHeight(mk + r, tpl.getRowHeight(mkT + r));
  return true;
}
function writeYear(ss, md, y, stamp) {
  var name = 'Năm ' + y, sh = ss.getSheetByName(name), mcols = 12, i, tpl = ss.getSheetByName(yearTplName());
  if (tpl && tpl.getName() === name) tpl = null; // đang ghi chính sheet mẫu
  if (!sh) {
    if (tpl) {
      sh = tpl.copyTo(ss).setName(name);
      var mkN = findMark(sh);
      if (mkN > 4) sh.getRange(4, 3, mkN - 4, mcols).clearContent(); // xoá số nhập tay của năm mẫu, giữ nhãn và công thức Tổng cộng
      sh.getRange('A1').setValue(String(sh.getRange('A1').getValue()).replace(/\d{4}/, String(y)));
    } else {
      sh = ss.insertSheet(name);
      styleBase(sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()));
      sh.getRange('A1').setValue('\uD83D\uDDD3\uFE0F Tổng hợp năm ' + y + ' (theo lương tháng)').setFontSize(13).setFontWeight('bold').setFontColor(C.head);
      var hdr = ['Khoản mục', 'Tổng cộng']; for (i = 1; i <= mcols; i++) hdr.push('T' + i);
      head(sh.getRange(3, 1, 1, 2 + mcols)).setValues([hdr]);
      sh.getRange(4, 1, MANUAL_ROWS.length, 1).setValues(MANUAL_ROWS.map(function (x) { return [x]; }));
      sh.getRange(4, 2, MANUAL_ROWS.length, 1).setFormulas(MANUAL_ROWS.map(function (x, k) { return ['=SUM(C' + (4 + k) + ':N' + (4 + k) + ')']; }));
      sh.getRange(4, 3, MANUAL_ROWS.length, mcols).setBackground(C.bg);
      sh.getRange(4 + MANUAL_ROWS.length, 1).setValue('(thêm dòng nhập tay phía trên vạch: chèn dòng mới phía trên vạch; thu ghi số dương, chi ghi số âm)').setFontColor(C.mute).setFontSize(9);
      sh.getRange(6 + MANUAL_ROWS.length, 1).setValue(MARK);
      sh.getRange(6 + MANUAL_ROWS.length, 1, 1, 2 + mcols).setBackground(C.mark).setFontColor('#FFFFFF').setFontWeight('bold');
      sh.setFrozenRows(3); sh.setFrozenColumns(1);
      sh.setColumnWidth(1, 260); sh.setColumnWidths(2, 1 + mcols, 105);
      sh.setTabColor(C.mark);
    }
  }
  var mk = findMark(sh);
  if (mk < 0) { mk = sh.getLastRow() + 2; sh.getRange(mk, 1).setValue(MARK); }
  if (sh.getMaxColumns() < KEYCOL) sh.insertColumnsAfter(sh.getMaxColumns(), KEYCOL - sh.getMaxColumns());
  if (tpl) { readKeys(tpl, findMark(tpl), md); mirrorFromTemplate(tpl, sh, mk); }
  var at = readKeys(sh, mk, md);
  if (!Object.keys(at).length) { freshBlock(sh, mk, md); at = readKeys(sh, mk, md); }
  addMissingRows(sh, at, md);
  sh.hideColumns(KEYCOL);
  sh.getRange('D1').setValue('Cập nhật từ app lúc ' + stamp);

  var byM = {}; md.months.forEach(function (mo) { if (Math.floor(mo.ym / 12) === y && ss.getSheetByName(sheetName(mo.ym))) byM[mo.ym % 12] = mo; });
  function ref(mo, cell) { return "'" + sheetName(mo.ym) + "'!" + cell; }
  function sumLabel(lbl, m) { return 'SUMIF($A$4:$A$' + (mk - 1) + ',"' + lbl + '",' + col(3 + m) + '$4:' + col(3 + m) + '$' + (mk - 1) + ')'; }
  function whoTotal(mo, w) { var c2 = mo.lay.whoCol[w]; return c2 ? ref(mo, c2 + mo.lay.rc) : '0'; }
  function cardRefs(mo, id) { var rs = mo.lay.cardRows[id]; return rs ? rs.map(function (x) { return ref(mo, 'I' + x); }).join('+') : '0'; }
  // ô cùng tháng ở dòng có mã k trong sheet năm; dòng đó bị xoá thì tính thẳng từ sheet tháng
  function cell(k, m, fallback) { return at[k] ? col(3 + m) + at[k] : '(' + fallback + ')'; }
  var others = md.who;
  function gen(k, mo, m) {
    var p = k.split(':'), w = p.slice(1).join(':');
    if (p[0] === 'card') return mo.lay.cardRows[w] ? '=-(' + cardRefs(mo, w) + ')' : '';
    if (k === 'cardSum') return '=' + (md.cards.map(function (c) { return cell('card:' + c.id, m, '-(' + cardRefs(mo, c.id) + ')'); }).join('+') || '0');
    if (k === 'borrow') return '=' + (others.map(function (x) { return cell('who:' + x, m, whoTotal(mo, x)); }).join('+') || '0');
    if (k === 'food') return '=' + cell('who:' + FOOD_JAR, m, whoTotal(mo, FOOD_JAR));
    if (k === 'common') return '=' + cell('cardSum', m, md.cards.map(function (c) { return '-(' + cardRefs(mo, c.id) + ')'; }).join('+') || '0') + '+' + cell('borrow', m, others.map(function (x) { return whoTotal(mo, x); }).join('+') || '0') + '+' + cell('food', m, whoTotal(mo, FOOD_JAR));
    if (k === 'balance') { var cl = col(3 + m); return '=SUM(' + cl + '4:' + cl + (mk - 1) + ')+' + cell('common', m, '0'); }
    if (p[0] === 'left') return '=-' + sumLabel(w === FOOD_JAR ? 'Tiền ăn' : 'Tiêu vặt ' + w, m) + '-' + cell('who:' + w, m, whoTotal(mo, w));
    if (p[0] === 'who') return '=' + whoTotal(mo, w);
    if (p[0] === 'cat') return '=' + ref(mo, 'B' + mo.lay.catRow[w]);
    if (k === 'catSum') return '=' + ref(mo, 'B' + mo.lay.rc);
    return null;
  }
  Object.keys(at).forEach(function (k) {
    var r = at[k], row = ['=SUM(C' + r + ':N' + r + ')'], ok = true;
    for (var m = 0; m < mcols; m++) { var mo = byM[m], f = mo ? gen(k, mo, m) : ''; if (f === null) { ok = false; break; } row.push(f); }
    if (ok) sh.getRange(r, 2, 1, 1 + mcols).setValues([row.map(fx)]); // chỉ ghi công thức, không đổi định dạng
  });
}

/* Thứ tự tab: sheet năm (mới → cũ), rồi kỳ sao kê (mới → cũ); các sheet khác để cuối */
function arrange(ss) {
  var sh = ss.getSheets(), key = function (s) {
    var n = s.getName(), m;
    if ((m = n.match(/^Năm (\d{4})$/))) return [0, -(+m[1])];
    if ((m = n.match(/^T(\d{1,2})-(\d{4})$/))) return [1, -(+m[2] * 12 + +m[1])];
    return [2, 0];
  };
  var want = sh.slice().sort(function (a, b) { var x = key(a), y = key(b); return x[0] - y[0] || x[1] - y[1]; });
  want.forEach(function (s, i) { if (ss.getSheets()[i].getSheetId() !== s.getSheetId()) { ss.setActiveSheet(s); ss.moveActiveSheet(i + 1); } });
  var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('Trang tính1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  ss.setActiveSheet(want[0]);
}
