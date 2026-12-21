/* Thẻ Xinh – app.js  (đọc STYLE.md trước khi sửa giao diện) */
(() => {
'use strict';
const CFG = window.THEXINH_CONFIG || {}, MS = window.THEXINH_MASCOTS;
const LS = 'thexinh_v1', LSUI = 'thexinh_ui';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ico = id => `<svg class="i"><use href="#${id}"/></svg>`;
const mas = id => `<span class="ms">${MS.svgOf(id)}</span>`;
const M = id => MS.pick(id);

/* ================= NGÀY THÁNG & TIỀN ================= */
const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pkey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => dkey(new Date());
const fmt = k => { if (!k) return ''; const d = pkey(k); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const fmtS = k => { const d = pkey(k); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
const diffDays = (a, b) => Math.round((pkey(b) - pkey(a)) / 864e5);
const DOWL = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const daysIn = ym => new Date(Math.floor(ym / 12), ym % 12 + 1, 0).getDate();
const ymOf = k => { const d = pkey(k); return d.getFullYear() * 12 + d.getMonth(); };
const ymKey = (ym, day) => `${Math.floor(ym / 12)}-${pad(ym % 12 + 1)}-${pad(Math.min(day, daysIn(ym)))}`;
const monthLabel = ym => `Tháng ${ym % 12 + 1}/${Math.floor(ym / 12)}`;

const NF = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }); // nhóm 3 số bằng dấu chấm, không bao giờ ra dạng 1e+21
const fmtInt = n => NF.format(Math.round(Math.abs(+n || 0)));
const vnd = n => (n < 0 ? '−' : '') + fmtInt(n) + 'đ';
const MONEY_MAX = 999e12; // tối đa 999 nghìn tỷ
function parseMoney(s) {
  let t = String(s ?? '').toLowerCase().replace(/\s|đ|₫|vnd|vnđ/g, '').replace(/^[+-]/, '');
  if (!t) return NaN;
  let m = t.match(/^(\d+(?:[.,]\d+)?)(tr|triệu|trieu|m)(\d*)$/);
  if (m) { const base = parseFloat(m[1].replace(',', '.')); const frac = m[3] ? parseFloat('0.' + m[3]) : 0; return Math.round((base + frac) * 1e6); }
  m = t.match(/^(\d+(?:[.,]\d+)?)(k|nghìn|ngàn|ngan|nghin)$/);
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1000);
  if (!/^[\d.,]+$/.test(t)) return NaN;
  if (t.replace(/\D/g, '').length > 15) return NaN;
  if (/^\d{1,3}([.,]\d{3})+[.,]\d{1,2}$/.test(t) || /^\d{4,}[.,]\d{1,2}$/.test(t)) t = t.replace(/[.,]\d{1,2}$/, ''); // bỏ phần lẻ ",00" / ".00"
  return parseInt(t.replace(/[.,]/g, ''), 10);
}
const vndS = n => { const a = Math.abs(+n || 0); if (a >= 1e9) return (Math.round(a / 1e8) / 10).toString().replace('.', ',') + ' tỷ'; if (a >= 1e6) return (Math.round(a / 1e5) / 10).toString().replace('.', ',') + 'tr'; return vnd(a); };
const moneyIn = v => (+v ? fmtInt(v) : '');
const grpDigits = d => d.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/* Ô nhập tiền: tự chèn dấu chấm mỗi 3 số khi gõ, giữ đúng vị trí con trỏ */
function liveMoney(el, ev) {
  const v = el.value;
  if (/^\s*[-+−]/.test(v) || (ev && ev.inputType === 'insertFromPaste')) { const n = parseMoney(v); if (!isNaN(n)) { el.value = moneyIn(n); return; } }
  if (!/^[\d.,\s]*$/.test(v)) return; // đang gõ kiểu 150k, 1tr5: đổi khi rời ô
  const pos = el.selectionStart == null ? v.length : el.selectionStart, before = v.slice(0, pos).replace(/\D/g, '').length;
  const digits = v.replace(/\D/g, '').slice(0, 15), out = grpDigits(digits);
  if (out === v) return;
  el.value = out;
  let i = 0, seen = 0; while (i < out.length && seen < Math.min(before, digits.length)) { if (/\d/.test(out[i])) seen++; i++; }
  try { el.setSelectionRange(i, i); } catch (e) {}
}

/* ================= LƯU TRỮ TRÊN MÁY ================= */
let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(LS)); if (s && s.docs) return Object.assign({ queue: [], lastPull: null, groupId: null, groupName: null, invite: null }, s); } catch (e) {}
  return blankState();
}
function blankState() { return { docs: {}, queue: [], lastPull: null, groupId: null, groupName: null, invite: null, owner: null }; }
function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }
function put(id, kind, data, deleted = false) {
  S.docs[id] = { id, kind, data, deleted, updated_at: new Date().toISOString() };
  if (!S.queue.includes(id)) S.queue.push(id);
  save(); scheduleSync();
}
function remove(id) { const d = S.docs[id]; put(id, d ? d.kind : 'x', d ? d.data : {}, true); }
const docsOf = kind => Object.values(S.docs).filter(d => d.kind === kind && !d.deleted);

let UI = Object.assign({ tab: 'home', month: ymOf(today()), card: 'all' }, (() => { try { return JSON.parse(localStorage.getItem(LSUI)) || {}; } catch (e) { return {}; } })());
const saveUI = () => { try { localStorage.setItem(LSUI, JSON.stringify(UI)); } catch (e) {} };

function settings() { const d = S.docs['setting:main']; return Object.assign({ remind: 5, mascot: 'heo' }, d && !d.deleted ? d.data : {}); }
const FOOD_JAR = 'Hũ tiền ăn';
const whoList = () => (settings().who || []).filter(Boolean);
/* Lựa chọn "Ai chi" khi thêm giao dịch: Hũ tiền ăn luôn có, cộng với danh sách tự đặt trong Cài đặt */
const whoOptions = () => [FOOD_JAR].concat(whoList().filter(w => w !== FOOD_JAR));
function setSettings(p) { put('setting:main', 'setting', Object.assign(settings(), p)); }

/* ================= DỮ LIỆU: THẺ & GIAO DỊCH ================= */
const TYPES = { chi: 'Chi tiêu', tt: 'Thanh toán', hoan: 'Hoàn tiền', phi: 'Phí / lãi' };
const TYPE_EMOJI = { chi: '💳', tt: '💸', hoan: '🎉', phi: '⚠️' };
const CATS = [
  { id: 'an', n: 'Ăn uống', e: '🍜' }, { id: 'mua', n: 'Mua sắm', e: '🛍️' }, { id: 'sieuthi', n: 'Siêu thị', e: '🧺' }, { id: 'thoitrang', n: 'Thời trang', e: '👗' }, { id: 'online', n: 'Mua online', e: '🛒' },
  { id: 'dilai', n: 'Đi lại', e: '🚕' }, { id: 'hoadon', n: 'Hoá đơn', e: '🧾' }, { id: 'giaitri', n: 'Giải trí', e: '🎬' },
  { id: 'suckhoe', n: 'Sức khoẻ', e: '💊' }, { id: 'dulich', n: 'Du lịch', e: '✈️' }, { id: 'nuocngoai', n: 'Nước ngoài', e: '🌏' },
  { id: 'hoc', n: 'Học tập', e: '📚' }, { id: 'mypham', n: 'Mỹ phẩm', e: '💄' }, { id: 'giadung', n: 'Gia dụng', e: '🏠' }, { id: 'giadinh', n: 'Gia đình', e: '👨‍👩‍👧' }, { id: 'khac', n: 'Khác', e: '🎁' }];
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
const CAT_PARENT = { sieuthi: 'mua', thoitrang: 'mua', online: 'mua', mypham: 'mua', giadung: 'mua' }; // ưu đãi ghi "Mua sắm" chung vẫn khớp, nhưng kém ưu tiên hơn ưu đãi đúng nhóm
const BANKS = window.THEXINH_BANKS || [];
const BANKID = Object.fromEntries(BANKS.map(b => [b.id, b]));
const bankOf = c => { if (!c) return null; if (c.bankId && BANKID[c.bankId]) return BANKID[c.bankId]; const n = norm(c.bank || ''); return n ? BANKS.find(b => norm(b.n) === n || norm(b.n).split(' (')[0] === n) || null : null; };
const initials = n => esc(String(n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase());
const bankLogo = b => b && b.logo ? `<img src="${b.logo}" alt="">` : `<b class="bini">${initials(b ? b.n : '')}</b>`;

const cards = () => docsOf('card').map(d => Object.assign({ id: d.id }, d.data)).sort((a, b) => (a.order || 0) - (b.order || 0));
const cardById = id => { const d = S.docs[id]; return d && !d.deleted ? Object.assign({ id }, d.data) : null; };
const txs = () => docsOf('tx').map(d => Object.assign({ id: d.id }, d.data));
const cardLabel = c => c ? `${c.name || c.bank || 'Thẻ'}${c.last4 ? ' *' + c.last4 : ''}` : 'Thẻ đã xoá';

/* Kỳ sao kê: kỳ "ym" chốt vào ngày sao kê của tháng ym; hạn thanh toán là ngày dueDay sau đó */
const stmtKey = (c, ym) => ymKey(ym, +c.stmtDay || 1);
const dueYm = (c, ym) => (+c.dueDay > +c.stmtDay ? ym : ym + 1);
const dueKey = (c, ym) => ymKey(dueYm(c, ym), +c.dueDay || 1);
const stmtIdx = (c, k) => { const ym = ymOf(k); return k <= stmtKey(c, ym) ? ym : ym + 1; };

/* Trả góp: chia gốc đều theo số kỳ, cộng phí mỗi kỳ, ghi vào từng kỳ sao kê kể từ kỳ có giao dịch */
function instParts(c, t) {
  const n = Math.max(1, +t.inst.months || 1), a = +t.amount || 0, fee = +t.inst.fee || 0, p = Math.floor(a / n), k0 = stmtIdx(c, t.date);
  return Array.from({ length: n }, (_, i) => { const pr = i === n - 1 ? a - p * (n - 1) : p; return { stmt: k0 + i, date: stmtKey(c, k0 + i), principal: pr, amt: pr + fee }; });
}
/* Sao kê ngân hàng do người dùng nhập: lấy bản có ngày chốt mới nhất làm "mốc".
   Dư nợ cuối kỳ của sao kê đã gồm mọi giao dịch đến ngày chốt, nên giao dịch trước mốc không cộng lại nữa. */
const balOf = cid => docsOf('bal').map(d => Object.assign({ id: d.id }, d.data)).filter(x => x.card === cid && x.date).sort((a, b) => (b.at || 0) - (a.at || 0))[0] || null;
const stmtsOf = cid => docsOf('stmt').map(d => Object.assign({ id: d.id }, d.data)).filter(x => x.card === cid && x.closeDate).sort((a, b) => b.closeDate.localeCompare(a.closeDate));
function ledger(c, all) {
  const out = [], A = stmtsOf(c.id)[0];
  (all || txs()).filter(t => t.card === c.id).forEach(t => {
    const a = +t.amount || 0;
    if (t.type === 'chi' && t.inst && +t.inst.months > 1) instParts(c, t).forEach(p => { if (!A || p.date > A.closeDate) out.push(Object.assign({ tx: t, inst: true }, p)); });
    else if (!A || t.date > A.closeDate) out.push({ tx: t, date: t.date, stmt: stmtIdx(c, t.date), amt: t.type === 'tt' || t.type === 'hoan' ? -a : a });
  });
  if (A) out.push({ tx: null, anchor: A, date: A.closeDate, stmt: stmtIdx(c, A.closeDate), amt: +A.balance || 0 });
  return out;
}
function cardState(c, all) {
  const T = today(), L = ledger(c, all), lim = +c.limit || 0;
  const cur = stmtIdx(c, T), K = cur - 1;
  let posted = 0, locked = 0, B = 0, credAfter = 0, cycleSpend = 0, hasClosed = false;
  L.forEach(p => {
    if (p.date <= T) posted += p.amt; else if (p.inst) locked += p.principal;
    if (p.stmt <= K) { B += p.amt; hasClosed = true; }
    else if (p.amt < 0 && p.date <= T) credAfter += -p.amt;
  });
  (all || txs()).forEach(t => { if (t.card === c.id && (t.type === 'chi' || t.type === 'phi') && stmtIdx(c, t.date) === cur) cycleSpend += +t.amount || 0; });
  let hold = 0; const SN = balOf(c.id);
  if (SN) { // theo "Dư nợ hiện tại" trong app ngân hàng: đã gồm mọi giao dịch đến hết ngày cập nhật và phần trả góp chưa đến kỳ
    posted = +SN.debt || 0; locked = 0; hold = +SN.hold || 0;
    (all || txs()).forEach(t => { if (t.card !== c.id || t.date <= SN.date || t.date > T) return; const a = +t.amount || 0; posted += t.type === 'tt' || t.type === 'hoan' ? -a : a; });
  }
  const used = posted + locked + hold, avail = lim - used;
  const A = stmtsOf(c.id)[0], useA = A && stmtIdx(c, A.closeDate) === K;
  if (A && A.closeDate < T) hasClosed = true;
  const remain = Math.max(0, B - credAfter), due = useA && A.dueDate ? A.dueDate : dueKey(c, K), left = diffDays(T, due);
  const minDue = useA && +A.minDue ? +A.minDue : 0, minLeft = Math.max(0, minDue - credAfter);
  const remindDays = c.remind != null && c.remind !== '' ? +c.remind : settings().remind;
  let level = 'none', text = 'Chưa có sao kê';
  if (hasClosed && B > 0) {
    if (remain <= 0) { level = 'ok'; text = `Đã trả đủ kỳ ${fmtS(stmtKey(c, K))} ✓`; }
    else if (left < 0) { level = 'bad'; text = `Quá hạn ${-left} ngày`; }
    else if (left === 0) { level = 'bad'; text = 'Hạn trả là hôm nay'; }
    else { level = left <= remindDays ? 'warn' : 'info'; text = `Còn ${left} ngày đến hạn ${fmtS(due)}`; }
  } else if (hasClosed) { level = 'ok'; text = 'Kỳ trước không có dư nợ'; }
  const short = level === 'ok' && remain <= 0 && B > 0 ? 'Đã trả đủ ✓' : level === 'bad' ? (left === 0 ? 'Hạn hôm nay' : `Quá hạn ${-left} ngày`) : (level === 'warn' || level === 'info') ? `Còn ${left} ngày · hạn ${fmtS(due)}` : text;
  return { SN, hold, short, posted, locked, used, avail, lim, K, cur, B, credAfter, remain, due, left, level, text, cycleSpend, A, useA, minDue, minLeft, stmtDate: useA ? A.closeDate : stmtKey(c, K),
    nextStmt: stmtKey(c, cur), nextDue: dueKey(c, cur), L };
}
/* Đối soát: app tự tính dư nợ đến ngày d (không dùng số dư ngân hàng đã nhập), mốc là sao kê gần nhất trước đó */
function appDebtAt(c, d, all, skipId) {
  const A = stmtsOf(c.id).filter(x => x.id !== skipId && x.closeDate <= d)[0] || null;
  let sum = A ? +A.balance || 0 : 0, future = 0;
  (all || txs()).filter(t => t.card === c.id).forEach(t => {
    const a = +t.amount || 0;
    if (t.type === 'chi' && t.inst && +t.inst.months > 1) instParts(c, t).forEach(p => { if (A && p.date <= A.closeDate) return; if (p.date <= d) sum += p.amt; else if (t.date <= d) future += p.principal; });
    else if ((!A || t.date > A.closeDate) && t.date <= d) sum += t.type === 'tt' || t.type === 'hoan' ? -a : a;
  });
  return { sum, future, anchor: A };
}
/* So số dư app ngân hàng (dư nợ + phong toả) với số app tự tính tới cùng ngày */
function snCheck(c, SN) {
  if (!SN) return null;
  const r = appDebtAt(c, SN.date), app = r.sum + r.future, bank = (+SN.debt || 0) + (+SN.hold || 0);
  return { app, bank, diff: bank - app, date: SN.date };
}
/* So sao kê ngân hàng đã nhập với số app tự tính tới ngày chốt */
function stmtCheck(c, s) { const r = appDebtAt(c, s.closeDate, null, s.id); if (!r.anchor) return null; /* chưa có sao kê kỳ trước làm mốc: không đủ dữ liệu để so */ return { app: r.sum, bank: +s.balance || 0, diff: (+s.balance || 0) - r.sum, noAnchor: !r.anchor, date: s.closeDate }; }
const cycleRange = (c, ym) => { const prev = pkey(stmtKey(c, ym - 1)); prev.setDate(prev.getDate() + 1); return [dkey(prev), stmtKey(c, ym)]; };

/* ================= SUPABASE & ĐỒNG BỘ ================= */
let sb = null, session = null, syncing = false, syncTimer = null, syncErr = '';
try { if (window.supabase && CFG.supabaseUrl && CFG.supabaseKey) sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'thexinh-auth' } }); } catch (e) { sb = null; }

/* ================= KHOÁ DỮ LIỆU BẰNG MẬT MÃ (tuỳ chọn) =================
   Dữ liệu được mã hoá AES-256-GCM ngay trên máy trước khi gửi lên Supabase. Khoá sinh từ mật mã của ví (PBKDF2-SHA256).
   Supabase chỉ giữ: doc 'crypto:meta' (muối + chuỗi kiểm tra, không chứa mật mã) và các bản đã mã hoá. Quên mật mã = không mở được. */
const META_ID = 'crypto:meta';
let CRYPT = { key: null, meta: null, locked: false, checked: false };
const TE = new TextEncoder(), TD = new TextDecoder();
const b64 = u8 => { let s = ''; const a = new Uint8Array(u8); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function deriveKey(pass, salt, iter) {
  const base = await crypto.subtle.importKey('raw', TE.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(salt), iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
async function encObj(key, obj) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, TE.encode(JSON.stringify(obj))); return { enc: 1, iv: b64(iv), ct: b64(ct) }; }
async function decObj(key, o) { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct)); return JSON.parse(TD.decode(pt)); }
const keyLS = () => 'thexinh_key_' + S.groupId;
async function keyOk(key, meta) { try { return (await decObj(key, meta.check)) === 'thexinh-ok'; } catch (e) { return false; } }
async function loadSavedKey(meta) {
  try { const raw = localStorage.getItem(keyLS()); if (!raw) return null; const k = await crypto.subtle.importKey('raw', unb64(raw), 'AES-GCM', true, ['encrypt', 'decrypt']); return (await keyOk(k, meta)) ? k : null; } catch (e) { return null; }
}
async function saveKey(key) { try { localStorage.setItem(keyLS(), b64(await crypto.subtle.exportKey('raw', key))); } catch (e) {} }
function forgetKeys() { try { Object.keys(localStorage).filter(k => k.startsWith('thexinh_key_')).forEach(k => localStorage.removeItem(k)); } catch (e) {} CRYPT = { key: null, meta: null, locked: false, checked: false }; }
/* Hỏi Supabase ví này có bật khoá không; nếu có mà máy chưa có khoá → khoá ví lại, chờ nhập mật mã */
async function checkCrypto() {
  const { data, error } = await sb.from('thexinh_docs').select('data,deleted').eq('group_id', S.groupId).eq('id', META_ID).maybeSingle();
  if (error) throw error;
  CRYPT.checked = true;
  if (!data || data.deleted || !data.data || !data.data.check) { CRYPT.meta = null; CRYPT.locked = false; return true; }
  CRYPT.meta = data.data;
  if (CRYPT.key && await keyOk(CRYPT.key, CRYPT.meta)) { CRYPT.locked = false; return true; }
  CRYPT.key = await loadSavedKey(CRYPT.meta);
  CRYPT.locked = !CRYPT.key; return !CRYPT.locked;
}
function unlockSheet() {
  openSheet(`${shead('🔒 Ví đang khoá')}
    <p class="sub">Ví <b>${esc(S.groupName || '')}</b> đã bật khoá bằng mật mã. Nhập mật mã của ví để mở trên máy này.</p>
    <input class="in" id="f-pass" type="password" autocomplete="current-password" placeholder="Mật mã của ví" style="margin-top:10px">
    <label class="switch"><span>Nhớ mật mã trên máy này</span><input type="checkbox" id="f-remember" checked></label>
    <button class="btn block" style="margin-top:12px" data-act="unlock">Mở ví</button>
    <p class="mini">Quên mật mã thì không ai mở lại được, kể cả người làm app. Dữ liệu chỉ còn trong file sao lưu JSON nếu đã xuất trước đó.</p>`);
  setTimeout(() => { const i = $('#f-pass'); if (i) i.focus(); }, 250);
}
function cryptoSheet() {
  const on = !!CRYPT.meta;
  openSheet(`${shead('🔒 Khoá dữ liệu bằng mật mã')}
    ${on ? `<p class="sub">Ví này <b>đang được khoá</b>. Dữ liệu trên Supabase là chuỗi mã hoá, người quản trị Supabase không đọc được.</p>
      <button class="btn danger block" style="margin-top:12px" data-act="cryptoOff">Tắt khoá (dữ liệu lên mạng ở dạng thường)</button>`
    : `<p class="sub">Bật khoá thì thẻ, giao dịch, ưu đãi được mã hoá ngay trên điện thoại trước khi gửi lên mạng. Người quản trị Supabase chỉ thấy chuỗi ký tự lộn xộn.</p>
      <div class="box" style="background:var(--badL);color:var(--bad)"><b>⚠️ Quên mật mã là mất dữ liệu</b><p style="margin-top:4px">Không ai khôi phục được, kể cả người làm app. Nên xuất file sao lưu JSON trước và ghi mật mã ở nơi an toàn. Ai dùng chung ví cũng phải biết mật mã này.</p></div>
      <label class="f" for="f-np1">Mật mã mới (ít nhất 8 ký tự)</label><input class="in" id="f-np1" type="password" autocomplete="new-password">
      <label class="f" for="f-np2">Nhập lại mật mã</label><input class="in" id="f-np2" type="password" autocomplete="new-password">
      <label class="switch"><span>Tôi hiểu quên mật mã là mất dữ liệu</span><input type="checkbox" id="f-agree"></label>
      <button class="btn block" style="margin-top:12px" data-act="cryptoOn">Bật khoá</button>`}`);
}

function setSync() {
  const el = $('#sync'); if (!el) return;
  let t = '', c = '';
  const n = S.queue.length;
  if (!sb) t = 'Lưu trên máy';
  else if (!session) t = 'Chưa đăng nhập';
  else if (!S.groupId) t = 'Đang chuẩn bị…';
  else if (CRYPT.locked) { t = 'Ví đang khoá 🔒'; c = 'wait'; }
  else if (!navigator.onLine) { t = n ? `Chờ mạng (${n})` : 'Ngoại tuyến'; c = 'wait'; }
  else if (syncing) t = 'Đang đồng bộ…';
  else if (syncErr) { t = 'Lỗi đồng bộ'; c = 'wait'; }
  else if (n) { t = `Chờ gửi (${n})`; c = 'wait'; }
  else { t = 'Đã đồng bộ ✓'; c = 'ok'; }
  el.textContent = t; el.className = 'sync ' + c;
}
function scheduleSync() { clearTimeout(syncTimer); syncTimer = setTimeout(sync, 900); setSync(); }
async function sync() {
  if (!sb || !session || !S.groupId || syncing || !navigator.onLine) return setSync();
  syncing = true; syncErr = ''; setSync();
  try {
    if (!(await checkCrypto())) { syncing = false; setSync(); if (!$('#f-pass')) unlockSheet(); return; }
    const K = CRYPT.meta ? CRYPT.key : null;
    while (S.queue.length) {
      const ids = S.queue.slice(0, 200), snap = {};
      const rows = [];
      for (const d of ids.map(id => S.docs[id]).filter(Boolean)) { if (d.id === META_ID) continue; snap[d.id] = d.updated_at; rows.push({ group_id: S.groupId, id: d.id, kind: d.kind, data: K ? await encObj(K, d.data) : d.data, deleted: !!d.deleted }); }
      if (rows.length) { const { error } = await sb.from('thexinh_docs').upsert(rows, { onConflict: 'group_id,id' }); if (error) throw error; }
      S.queue = S.queue.filter(id => !ids.includes(id) || (S.docs[id] && S.docs[id].updated_at !== snap[id]));
      save(); if (ids.every(id => S.queue.includes(id))) break;
    }
    let changed = false, more = true;
    while (more) {
      let q = sb.from('thexinh_docs').select('id,kind,data,deleted,updated_at').eq('group_id', S.groupId).order('updated_at', { ascending: true }).limit(1000);
      if (S.lastPull) q = q.gt('updated_at', new Date(new Date(S.lastPull).getTime() - 10000).toISOString());
      const { data, error } = await q; if (error) throw error;
      for (const r of data) {
        if (r.id === META_ID) { if (!S.lastPull || new Date(r.updated_at) > new Date(S.lastPull)) S.lastPull = r.updated_at; continue; }
        if (r.data && r.data.enc && r.data.ct) { if (!CRYPT.key) throw new Error('Ví đang khoá, cần mật mã'); r.data = await decObj(CRYPT.key, r.data); }
        if (!S.queue.includes(r.id)) { const l = S.docs[r.id]; if (!l || JSON.stringify(l.data) !== JSON.stringify(r.data) || l.deleted !== r.deleted) changed = true; S.docs[r.id] = { id: r.id, kind: r.kind, data: r.data, deleted: r.deleted, updated_at: r.updated_at }; }
        if (!S.lastPull || new Date(r.updated_at) > new Date(S.lastPull)) S.lastPull = r.updated_at;
      }
      more = data.length === 1000;
    }
    save(); if (changed) rerender();
  } catch (e) { syncErr = (e && e.message) || 'lỗi'; console.warn('sync', e); }
  syncing = false; setSync();
}
async function afterLogin() {
  try {
    const me = session.user.id;
    if (S.owner && S.owner !== me) { forgetKeys(); S = blankState(); save(); render(); } // máy này đang giữ dữ liệu của tài khoản khác → không đưa sang tài khoản mới
    S.owner = me; save();
    await sb.rpc('thexinh_accept_invites');
    const { data, error } = await sb.from('thexinh_members').select('group_id, thexinh_groups(id,name,invite_code)').eq('user_id', session.user.id);
    if (error) throw error;
    const gs = (data || []).map(x => x.thexinh_groups).filter(Boolean);
    const cur = gs.find(g => g.id === S.groupId);
    if (cur) { S.groupName = cur.name; S.invite = cur.invite_code; save(); }
    else if (gs.length) useGroup(gs[0], !S.groupId);
    else { // chưa có ví nào: tự tạo ví riêng, đưa dữ liệu trên máy lên
      const r = await sb.rpc('thexinh_create_group', { p_name: 'Ví thẻ của tôi' }); if (r.error) throw r.error; useGroup(r.data, true);
    }
  } catch (e) { toast('Chưa kết nối được ví: ' + viErr(e)); }
  setSync(); sync();
}
function useGroup(g, keepLocal) {
  if (!keepLocal) { S.docs = {}; S.queue = []; }
  else S.queue = Object.keys(S.docs);
  CRYPT = { key: null, meta: null, locked: false, checked: false };
  S.groupId = g.id; S.groupName = g.name; S.invite = g.invite_code; S.lastPull = null;
  save(); render(); sync();
}
function viErr(e) {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/rate limit|too many/i.test(m)) return 'Supabase đang giới hạn email (khoảng 2 email/giờ cho cả app). Đợi một lúc rồi bấm gửi đúng 1 lần nhé.';
  if (/only request this after/i.test(m)) return 'Vừa gửi rồi, đợi 1 phút rồi thử lại nhé.';
  if (/invalid|expired/i.test(m) && /otp|token/i.test(m)) return 'Mã không đúng hoặc đã hết hạn.';
  if (/Mã mời/.test(m)) return 'Mã mời không đúng.';
  if (/fetch|network/i.test(m)) return 'Không có mạng.';
  if (/relation .* does not exist|schema cache/i.test(m)) return 'Chưa tạo bảng trên Supabase (chạy file supabase.sql).';
  return m;
}
/* Đăng nhập từ link trong email (bài học từ app Tâm hồn ăn uống: iPhone cần "mã chuyển") */
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
let pendingTransfer = null;
(() => {
  const h = location.hash || ''; if (!/access_token=|error_code=|error=/.test(h)) return;
  const p = new URLSearchParams(h.slice(1)); history.replaceState(null, '', location.pathname + location.search);
  if (p.get('error') || p.get('error_code')) { pendingTransfer = { err: p.get('error_code') || p.get('error') }; return; }
  pendingTransfer = { at: p.get('access_token'), rt: p.get('refresh_token') };
})();
function transferSheet() {
  const t = pendingTransfer; pendingTransfer = null; if (!t) return;
  if (t.err) return openSheet(`${shead('Link đã hết hạn')}<p class="sub">Link đăng nhập này đã dùng rồi hoặc đã quá hạn. Mở app Quản lý thẻ, bấm Cài đặt → Đăng nhập để gửi link mới nhé.</p>`);
  if (!t.at || (isIOS && !isStandalone)) {
    openSheet(`${shead('Còn 1 bước nữa')}
      <p class="sub">Đây là trình duyệt, chưa phải app Quản lý thẻ. Copy mã bên dưới, mở app Quản lý thẻ ngoài màn hình chính rồi dán vào ô đăng nhập.</p>
      <input class="in" id="f-transfer" readonly value="${esc(t.rt)}" style="font-size:22px;letter-spacing:2px;text-align:center;margin-top:12px">
      <button class="btn block" style="margin-top:12px" data-act="copyTransfer">Copy mã</button>
      <p class="mini">Mã chỉ dùng được 1 lần. Không cần mở lại email.</p>`);
    return;
  }
  sb.auth.setSession({ access_token: t.at, refresh_token: t.rt }).then(({ error }) => { if (error) toast(viErr(error)); else toast('Đăng nhập thành công!'); });
}
if (sb) {
  sb.auth.onAuthStateChange((ev, s) => { const was = session; session = s; if ((ev === 'SIGNED_IN' || ev === 'TOKEN_REFRESHED') && !was && s) { closeSheet(); setTimeout(afterLogin, 0); } if (ev === 'SIGNED_OUT') session = null; setSync(); });
  sb.auth.getSession().then(({ data }) => { session = data.session; if (session) afterLogin(); setSync(); transferSheet(); });
} else setTimeout(transferSheet, 0);
window.addEventListener('online', () => sync());
window.addEventListener('offline', setSync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (sb && !session) sb.auth.getSession().then(({ data }) => { if (data.session && !session) { session = data.session; closeSheet(); afterLogin(); } }); sync(); rerender(); });
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 20000);

/* ================= KHUNG GIAO DIỆN ================= */
const view = $('#view');
function render() {
  document.querySelectorAll('.tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === UI.tab));
  $('#brand').innerHTML = MS.svgOf(settings().mascot);
  const f = { home: renderHome, tx: renderTx, gop: renderGop }[UI.tab] || renderHome;
  const y = window.scrollY; view.innerHTML = f(); if (render.keep) window.scrollTo(0, y); render.keep = false;
  setSync(); if (sheetRefresh) sheetRefresh();
}
const rerender = () => { render.keep = true; render(); };
let sheetRefresh = null;
/* Điều hướng giữa các trang con: đóng (X / chạm ra ngoài / lưu xong) thì quay về trang trước, không nhảy về màn hình chính */
const NAV = { cur: null, stack: [], popping: false, next: null };
const navAs = (key, open) => { NAV.next = { key, open }; };
function openSheet(html, refresh) {
  const ent = NAV.next || { key: null, open: null }; NAV.next = null;
  if (NAV.popping) { /* đang quay lại: giữ nguyên ngăn xếp */ }
  else if (!$('#layer').innerHTML) NAV.stack = [];
  else if (ent.key && NAV.cur && NAV.cur.key === ent.key) { /* vẽ lại cùng trang */ }
  else {
    const i = ent.key ? NAV.stack.findIndex(e => e.key === ent.key) : -1;
    if (i >= 0) NAV.stack.length = i; else if (NAV.cur && NAV.cur.open && NAV.cur.key !== ent.key) NAV.stack.push(NAV.cur);
  }
  NAV.cur = ent;
  $('#layer').innerHTML = `<div class="veil" data-veil><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div id="sheetBody">${html}</div></div></div>`;
  sheetRefresh = refresh || null; document.body.style.overflow = 'hidden';
}
function setSheet(html) { const b = $('#sheetBody'); if (b) { const sc = b.parentElement.scrollTop; b.innerHTML = html; b.parentElement.scrollTop = sc; } }
function closeAll() { $('#layer').innerHTML = ''; sheetRefresh = null; document.body.style.overflow = ''; NAV.stack = []; NAV.cur = null; }
function closeSheet() {
  const prev = NAV.stack.pop();
  if (!prev) return closeAll();
  NAV.popping = true; try { prev.open(); } finally { NAV.popping = false; }
  if (!$('#layer').innerHTML) closeAll();
}
const shead = t => `<div class="shead"><h2>${t}</h2><button class="iconbtn" data-act="close" aria-label="Đóng">${ico('i-close')}</button></div>`;
let toastT = null;
function toast(msg, undo) {
  clearTimeout(toastT); const l = document.createElement('div'); l.className = 'toast'; l.setAttribute('role', 'status');
  l.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button class="btn sm">Hoàn tác</button>' : ''}`;
  document.querySelectorAll('.toast').forEach(t => t.remove()); document.body.appendChild(l);
  if (undo) l.querySelector('button').onclick = () => { undo(); l.remove(); };
  toastT = setTimeout(() => l.remove(), undo ? 6000 : 3500);
}
const pillCls = lv => ({ ok: 'ok', warn: 'warn', bad: 'bad' }[lv] || '');

/* ================= TAB: TỔNG QUAN ================= */
function ccHTML(c, st) {
  const m = M(c.mascot), pct = st.lim > 0 ? Math.max(0, Math.min(100, st.used / st.lim * 100)) : 0;
  return `<button type="button" class="cc" data-act="card" data-id="${esc(c.id)}" style="background:${m.card}">
    ${mas(m.id)}
    <div class="bank">${bankOf(c) && bankOf(c).logo ? `<span class="blogo">${bankLogo(bankOf(c))}</span>` : esc(c.bank || 'Ngân hàng')}</div>
    <div class="nm">${esc(c.name || c.bank || 'Thẻ của mình')}${c.last4 ? ` <span class="l4">*${esc(c.last4)}</span>` : ''}</div>
    <div class="avail">Còn dùng được <b>${vnd(st.avail)}</b></div>
    <div class="bar" aria-label="Đã dùng ${Math.round(pct)}% hạn mức"><i style="width:${pct}%"></i></div>
    <div class="foot"><span class="pill glass">HM ${vndS(st.lim)}</span><span class="pill ${pillCls(st.level) || 'glass'}">${esc(st.short)}</span><span class="pill glass">🎁 ${(() => { const n = (c.benefits || []).filter(benValid).length; if (!n) return 'Chưa có ưu đãi'; const x = cycleBenefits(c); return x.total > 0 ? 'Hoàn ~' + vndS(x.total) + ' kỳ này' : n + ' ưu đãi'; })()}</span></div>
  </button>`;
}
function renderHome() {
  const cs = cards(), all = txs();
  if (!cs.length) return `<div class="card hello">${mas(settings().mascot)}<div><h2>Chào Thục Anh!</h2><p class="sub">Thêm thẻ tín dụng đầu tiên để app canh hạn mức và ngày trả nợ giúp nhé.</p></div></div>
    <div class="empty"><div class="parade">${['heo', 'meo', 'kilan', 'cao', 'coc'].map(mas).join('')}</div><p>Mỗi thẻ được chọn một linh vật riêng.</p><button class="btn" data-act="addCard">${ico('i-plus')} Thêm thẻ đầu tiên</button></div>`;
  const sts = cs.map(c => [c, cardState(c, all)]);
  const debt = sts.reduce((s, [, x]) => s + Math.max(0, x.posted + x.locked), 0), avail = sts.reduce((s, [, x]) => s + x.avail, 0);
  const dueList = sts.filter(([, x]) => x.remain > 0).sort((a, b) => a[1].due.localeCompare(b[1].due));
  const totalDue = dueList.reduce((s, [, x]) => s + x.remain, 0);
  return `
  <div class="stats" style="margin-top:0"><div class="stat"><div class="k">Tổng dư nợ</div><div class="v">${vnd(debt)}</div></div><div class="stat"><div class="k">Còn dùng được</div><div class="v">${vnd(avail)}</div></div></div>
  <button type="button" class="askbox" data-act="advisor"><span class="ms">${MS.svgOf('meo')}</span><span class="grow"><b>Sắp mua gì?</b><br><span class="t2">Gợi ý thẻ quẹt lợi nhất</span></span>${ico('i-search')}</button>
  <div class="sec-h"><h2>Cần thanh toán</h2>${dueList.length ? `<b class="money">${vnd(totalDue)}</b>` : ''}</div>
  ${dueList.length ? `<div class="card" style="padding:6px 14px"><ul class="rows">${dueList.map(([c, x]) => `
    <li class="row tap" data-act="pay" data-id="${esc(c.id)}"><span class="dot" style="background:${M(c.mascot).bg}">${MS.svgOf(c.mascot)}</span>
    <div class="grow"><div class="t1">${esc(cardLabel(c))}</div><div class="t2">Hạn ${fmt(x.due)}${x.minLeft ? ` · tối thiểu ${vndS(x.minLeft)}` : ''}</div></div>
    <div><div class="amt">${vnd(x.remain)}</div><span class="pill ${pillCls(x.level)}" style="font-size:13px">${x.left < 0 ? 'Quá hạn' : x.left === 0 ? 'Hôm nay' : 'Còn ' + x.left + ' ngày'}</span></div></li>`).join('')}</ul></div>`
    : '<p class="sub" style="margin:0 6px">Không có thẻ nào đang chờ thanh toán ✓</p>'}
  <div class="sec-h"><h2>Thẻ của Thục Anh</h2></div>
  ${sts.map(([c, x]) => ccHTML(c, x)).join('')}
  <button class="add-cc" data-act="addCard">${ico('i-plus')} Thêm thẻ</button>`;
}

/* ================= CHI TIẾT THẺ ================= */
/* Ô đối soát: khớp / lệch + nút ghi phần chênh lệch */
function recHTML(ck, cid, label) {
  if (!ck) return '';
  const ok = Math.abs(ck.diff) < 1;
  return `<div class="rec ${ok ? 'ok' : 'bad'}">
    <div class="kv"><span>${esc(label)}</span><b>${vnd(ck.bank)}</b></div>
    <div class="kv"><span>App tự tính (tới ${fmtS(ck.date)})</span><b>${vnd(ck.app)}</b></div>
    <div class="kv"><span>${ok ? 'Đối soát' : ck.diff > 0 ? 'Ngân hàng cao hơn app' : 'Ngân hàng thấp hơn app'}</span><b>${ok ? 'Khớp ✓' : vnd(Math.abs(ck.diff))}</b></div>
    ${ok ? '' : `<p class="mini" style="margin:2px 0 6px">${ck.diff > 0 ? 'Thường do phí, lãi, phí chuyển đổi ngoại tệ, hoặc giao dịch app chưa ghi.' : 'Thường do hoàn tiền, khoản trả hoặc giao dịch bị huỷ mà app chưa ghi, hoặc giao dịch ghi trùng.'}${ck.noAnchor ? ' App chỉ tính từ các giao dịch đã ghi, chưa có sao kê kỳ trước làm mốc.' : ''}</p>
      <div class="btns" style="margin-top:4px"><button class="btn sm" data-act="adjust" data-id="${esc(cid)}" data-date="${esc(ck.date)}" data-diff="${Math.round(ck.diff)}">Ghi chênh lệch</button><button class="btn sec sm" data-act="cardTx" data-id="${esc(cid)}">Soát giao dịch</button></div>`}
  </div>`;
}
/* Các kỳ đã chốt: kỳ gần nhất + các kỳ có sao kê đã nhập */
function periodsOf(c, st) {
  const stm = stmtsOf(c.id), all = txs(), ks = new Set([st.K, st.K - 1, st.K - 2]);
  stm.forEach(x => ks.add(stmtIdx(c, x.closeDate)));
  return [...ks].filter(k => k <= st.K).sort((a, b) => b - a).slice(0, 6).map(k => {
    const s = stm.find(x => stmtIdx(c, x.closeDate) === k) || null;
    const close = s ? s.closeDate : stmtKey(c, k);
    if (k === st.K) return { k, s: st.useA ? st.A : s, close: st.stmtDate, B: st.B, cred: st.credAfter, remain: st.remain, due: st.due, minDue: st.minDue, cur: true };
    let B;
    if (s) B = +s.balance || 0;
    else { if (st.A && k < stmtIdx(c, st.A.closeDate)) return null; if (!st.L.some(p => p.stmt <= k)) return null; B = st.L.filter(p => p.stmt <= k).reduce((a, p) => a + p.amt, 0); }
    const nx = stmtKey(c, k + 1);
    const cred = all.filter(t => t.card === c.id && (t.type === 'tt' || t.type === 'hoan') && t.date > close && t.date <= nx).reduce((a, t) => a + (+t.amount || 0), 0);
    return { k, s, close, B, cred, remain: Math.max(0, B - cred), due: (s && s.dueDate) || dueKey(c, k), minDue: s ? +s.minDue || 0 : 0 };
  }).filter(Boolean);
}
const perOpen = new Set();
function periodHTML(c, st, p) {
  const id = c.id, ck = p.s ? stmtCheck(c, p.s) : null;
  const pill = p.B <= 0 ? ['ok', 'Không có dư nợ'] : p.remain <= 0 ? ['ok', 'Đã trả ✓'] : p.cur ? [pillCls(st.level), st.short] : ['warn', 'Chưa trả đủ'];
  const key = id + ':' + p.k;
  return `<details class="per" data-per="${esc(key)}" ${perOpen.has(key) ? 'open' : ''}><summary>
      <span class="grow"><b>Kỳ chốt ${fmt(p.close)}</b>${p.s ? ' <span class="t2">📄</span>' : ''}<br><span class="pill ${pill[0]}" style="font-size:12px">${esc(pill[1])}</span>${ck && Math.abs(ck.diff) >= 1 ? ' <span class="pill bad" style="font-size:12px">Lệch app</span>' : ''}</span>
      <b class="money">${vnd(p.B)}</b><span class="chev" aria-hidden="true">›</span></summary>
    <div class="pbody">
      <div class="kv"><span>Số tiền sao kê</span><b>${vnd(p.B)}</b></div>
      ${p.s && +p.s.total > +p.s.balance ? `<div class="kv"><span>Tổng dư nợ (gồm trả góp)</span><b>${vnd(p.s.total)}</b></div>` : ''}
      <div class="kv"><span>Thanh toán tối thiểu</span><b>${p.minDue ? vnd(p.minDue) : '—'}</b></div>
      <div class="kv"><span>Đã trả / hoàn</span><b>${vnd(p.cred)}</b></div>
      <div class="kv"><span>Còn phải trả</span><b style="color:${p.remain > 0 ? 'var(--bad)' : 'var(--ok)'}">${vnd(p.remain)}</b></div>
      <div class="kv"><span>Hạn thanh toán</span><b>${fmt(p.due)}</b></div>
      ${ck ? recHTML(ck, id, 'Sao kê ngân hàng') : ''}
      <div class="btns">${p.cur && p.remain > 0 ? `<button class="btn sm" data-act="pay" data-id="${esc(id)}">Ghi đã thanh toán</button>` : ''}
        ${p.s ? `<button class="btn sec sm" data-act="stmtEdit" data-id="${esc(p.s.id)}">Sửa sao kê</button>` : `<button class="btn sec sm" data-act="stmtNew" data-id="${esc(id)}" data-close="${esc(p.close)}" data-due="${esc(p.due)}">📄 Nhập sao kê kỳ này</button>`}</div>
    </div></details>`;
}
function cardSheet(id) {
  if (!cardById(id)) return closeSheet();
  const draw = () => {
    const c = cardById(id); if (!c) return '';
    const st = cardState(c), [cf, ct] = cycleRange(c, st.cur), nben = (c.benefits || []).filter(benValid).length;
    const recent = txs().filter(t => t.card === id).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0)).slice(0, 5);
    const plans = st.L.filter(p => p.inst).reduce((o, p) => { (o[p.tx.id] = o[p.tx.id] || []).push(p); return o; }, {});
    const per = periodsOf(c, st);
    return `${shead(esc(cardLabel(c)))}
      ${ccHTML(c, st).replace('data-act="card"', 'data-act="editCard"')}
      ${nben && benBoxHTML(c, true) ? benBoxHTML(c, true) : `<button class="btn soft sm block" style="margin-bottom:12px" data-act="benefits" data-id="${esc(id)}">🎁 ${nben ? `Ưu đãi của thẻ (${nben})` : 'Thêm ưu đãi của thẻ'}</button>`}
      <div class="box"><h3>Kỳ hiện tại <span class="h-sub">(${fmtS(cf)} – ${fmtS(ct)})</span></h3>
        <div class="kv"><span>Đã chi trong kỳ</span><b>${vnd(st.cycleSpend)}</b></div>
        <div class="kv"><span>Dư nợ hiện tại</span><b>${vnd(st.posted)}</b></div>
        ${(st.SN ? st.hold : st.locked) > 0 ? `<div class="kv"><span>${st.SN ? 'Đang phong toả' : 'Trả góp chưa đến kỳ'}</span><b>${vnd(st.SN ? st.hold : st.locked)}</b></div>` : ''}
        <div class="kv"><span>Chốt sao kê · hạn trả</span><b>${fmtS(st.nextStmt)} · ${fmtS(st.nextDue)}</b></div>
        ${st.SN ? recHTML(snCheck(c, st.SN), id, `Ngân hàng (ngày ${fmtS(st.SN.date)})`) : ''}
        <button class="btn sec sm block" style="margin-top:8px" data-act="balNew" data-id="${esc(id)}">🔄 ${st.SN ? 'Cập nhật lại' : 'Đối chiếu'} số dư với app ngân hàng</button>
      </div>
      <div class="box"><h3>Các kỳ sao kê trước</h3>
        ${per.length ? per.map(p => periodHTML(c, st, p)).join('') : '<p class="sub" style="margin-top:4px">Chưa có kỳ nào đã chốt.</p>'}
        ${per.some(p => p.cur) ? '' : `<button class="btn sec sm block" style="margin-top:8px" data-act="stmtNew" data-id="${esc(id)}">📄 Nhập sao kê từ ngân hàng</button>`}
      </div>
      ${Object.keys(plans).length ? `<div class="box"><h3>Trả góp</h3><ul class="rows">${Object.values(plans).map(ps => planRow(ps)).join('')}</ul></div>` : ''}
      <div class="sec-h" style="margin-top:16px"><h3>Giao dịch gần đây</h3><button class="btn sm sec" data-act="cardTx" data-id="${esc(id)}">Xem hết</button></div>
      ${recent.length ? `<div class="box" style="margin-top:0;padding:4px 12px"><ul class="rows">${recent.map(t => txRow(t, true)).join('')}</ul></div>` : '<p class="sub" style="margin:0 6px">Chưa có giao dịch.</p>'}
      <div class="btns"><button class="btn soft" data-act="addTx" data-card="${esc(id)}">${ico('i-plus')} Giao dịch</button><button class="btn sec" data-act="editCard" data-id="${esc(id)}">Sửa thẻ</button><button class="btn sec" data-act="ics" data-id="${esc(id)}" aria-label="Nhắc hạn trên lịch">${ico('i-cal')}</button></div>`;
  };
  navAs('card:' + id, () => cardSheet(id));
  openSheet(draw(), () => { if (!cardById(id)) return closeSheet(); setSheet(draw()); });
}
/* Toàn bộ giao dịch của 1 thẻ, xem theo từng kỳ sao kê */
const ctxK = {};
function cardTxSheet(id) {
  const c0 = cardById(id); if (!c0) return closeSheet();
  if (ctxK[id] == null) ctxK[id] = stmtIdx(c0, today());
  const draw = () => {
    const c = cardById(id); if (!c) return '';
    const k = ctxK[id], [f, t] = cycleRange(c, k);
    const list = txs().filter(x => x.card === id && stmtIdx(c, x.date) === k).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
    const sum = ty => list.filter(x => ty.includes(x.type)).reduce((a, x) => a + (+x.amount || 0), 0);
    return `${shead('Giao dịch ' + esc(cardLabel(c)))}
      <div class="monthbar"><button class="iconbtn" data-act="ctxK" data-id="${esc(id)}" data-d="-1" aria-label="Kỳ trước">${ico('i-left')}</button><b>Kỳ ${fmtS(f)} – ${fmtS(t)}</b><button class="iconbtn" data-act="ctxK" data-id="${esc(id)}" data-d="1" aria-label="Kỳ sau">${ico('i-right')}</button></div>
      <div class="stats" style="margin-top:4px"><div class="stat"><div class="k">Chi + phí</div><div class="v">${vnd(sum(['chi', 'phi']))}</div></div><div class="stat"><div class="k">Trả + hoàn</div><div class="v" style="color:var(--ok)">${vnd(sum(['tt', 'hoan']))}</div></div></div>
      ${list.length ? `<div class="box" style="padding:4px 12px"><ul class="rows">${list.map(x => txRow(x, true, true)).join('')}</ul></div>` : '<p class="sub" style="margin:14px 6px">Kỳ này chưa có giao dịch.</p>'}
      <button class="btn soft block" style="margin-top:12px" data-act="addTx" data-card="${esc(id)}">${ico('i-plus')} Thêm giao dịch</button>`;
  };
  navAs('ctx:' + id, () => cardTxSheet(id));
  openSheet(draw(), () => setSheet(draw()));
}
function planRow(ps0) {
  const t0 = ps0[0].tx, c0 = cardById(t0.card), ps = c0 ? instParts(c0, t0).map(p => Object.assign({ tx: t0, inst: true }, p)) : ps0; // luôn tính đủ các kỳ, kể cả kỳ trước ngày sao kê đã nhập
  const t = ps[0].tx, T = today(), done = ps.filter(p => p.date <= T).length, n = ps.length, left = ps.filter(p => p.date > T).reduce((s, p) => s + p.principal, 0), c = cardById(t.card);
  return `<li class="row tap" data-act="editTx" data-id="${esc(t.id)}"><span class="dot" style="background:${c ? M(c.mascot).bg : '#fff'}">${c ? MS.svgOf(c.mascot) : '💳'}</span>
    <div class="grow"><div class="t1">${esc(t.note || 'Trả góp')}</div><div class="t2">${esc(cardLabel(c))} · đã góp ${done}/${n} kỳ · còn gốc ${vnd(left)}</div>
    <div class="bar" style="height:10px"><i style="width:${done / n * 100}%;background:${c ? M(c.mascot).main : 'var(--pink)'}"></i></div></div>
    <div class="amt">${vnd(ps[Math.min(done, n - 1)].amt)}<div class="t2">/tháng</div></div></li>`;
}

/* ================= TAB: GIAO DỊCH ================= */
const catName = t => t.cat === 'khac' && t.catText ? t.catText : (CAT[t.cat] || CAT.khac).n;
/* Danh mục tự gõ đã dùng trước đây, để chọn lại nhanh */
const customCats = () => [...new Set(txs().filter(t => t.cat === 'khac' && t.catText).map(t => t.catText.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
function txRow(t, inCard, withDate) {
  const c = cardById(t.card), inn = t.type === 'tt' || t.type === 'hoan';
  const ic = t.type === 'chi' ? (CAT[t.cat] || CAT.khac).e : TYPE_EMOJI[t.type];
  const sub = [inCard || withDate ? fmtS(t.date) : '', inCard || (UI.tab === 'tx' && UI.card !== 'all') ? '' : cardLabel(c), t.type !== 'chi' ? TYPES[t.type] : catName(t), t.inst && +t.inst.months > 1 ? `góp ${t.inst.months} tháng` : ''].filter(Boolean).join(' · ');
  return `<li class="row tap" data-act="editTx" data-id="${esc(t.id)}"><span class="dot" style="background:${c ? M(c.mascot).bg : '#fff'}">${ic}</span>
    <div class="grow"><div class="t1">${esc(t.note || TYPES[t.type])}</div><div class="t2">${esc(sub)}</div></div>
    <div class="amt ${inn ? 'plus' : ''}">${inn ? '+' : '−'}${vnd(t.amount)}</div></li>`;
}
function renderTx() {
  const cs = cards();
  if (UI.card !== 'all' && !cardById(UI.card)) UI.card = 'all';
  const list = txs().filter(t => ymOf(t.date) === UI.month && (UI.card === 'all' || t.card === UI.card)).sort((a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0));
  const sum = k => list.filter(t => k.includes(t.type)).reduce((s, t) => s + (+t.amount || 0), 0);
  const groups = {}; list.forEach(t => (groups[t.date] = groups[t.date] || []).push(t));
  return `<div class="monthbar"><button class="iconbtn" data-act="month" data-d="-1" aria-label="Tháng trước">${ico('i-left')}</button><b>${monthLabel(UI.month)}</b><button class="iconbtn" data-act="month" data-d="1" aria-label="Tháng sau">${ico('i-right')}</button></div>
  <div class="chips"><button class="chip txt ${UI.card === 'all' ? 'on' : ''}" data-act="fcard" data-id="all">Tất cả thẻ</button>${cs.map(c => `<button class="chip ${UI.card === c.id ? 'on' : ''}" data-act="fcard" data-id="${esc(c.id)}">${mas(c.mascot)}${esc(c.name || c.bank)}</button>`).join('')}</div>
  <div class="stats" style="margin-top:4px"><div class="stat"><div class="k">Đã chi</div><div class="v">${vnd(sum(['chi', 'phi']))}</div></div><div class="stat"><div class="k">Đã trả + hoàn</div><div class="v" style="color:var(--ok)">${vnd(sum(['tt', 'hoan']))}</div></div></div>
  <div class="btns"><button class="btn sm" data-act="ocr">📷 Nhập từ ảnh chụp</button><button class="btn sec sm" data-act="paste">${ico('i-paste')} Dán danh sách</button></div>
  ${!cs.length ? `<div class="empty"><p>Thêm thẻ trước rồi mới ghi giao dịch được nhé.</p><button class="btn" data-act="addCard">Thêm thẻ</button></div>` :
    !list.length ? `<div class="empty"><div class="parade">${mas('meo')}</div><p>Tháng này chưa có giao dịch nào.</p><button class="btn" data-act="addTx">${ico('i-plus')} Thêm giao dịch</button></div>` :
    Object.keys(groups).map(d => `<div class="day-h">${DOWL[pkey(d).getDay()]}, ${fmt(d)}</div><div class="card" style="padding:2px 12px;margin-bottom:6px"><ul class="rows">${groups[d].map(t => txRow(t)).join('')}</ul></div>`).join('')}`;
}

/* ================= TAB: TRẢ GÓP ================= */
function renderGop() {
  const all = txs(), T = today();
  const plans = [];
  cards().forEach(c => { all.filter(t => t.card === c.id && t.type === 'chi' && t.inst && +t.inst.months > 1).forEach(t => plans.push(instParts(c, t).map(p => Object.assign({ tx: t, inst: true }, p)))); });
  const active = plans.filter(ps => ps.some(p => p.date > T)), done = plans.filter(ps => !ps.some(p => p.date > T));
  const monthly = active.reduce((s, ps) => { const nx = ps.find(p => p.date > T); return s + (nx ? nx.amt : 0); }, 0);
  const left = active.reduce((s, ps) => s + ps.filter(p => p.date > T).reduce((a, p) => a + p.principal, 0), 0);
  return `<div class="card hello">${mas('coc')}<div style="flex:1;min-width:0"><h2>Trả góp</h2><p class="sub">Mỗi tháng góp khoảng <b class="money">${vnd(monthly)}</b>. Gốc còn lại <b class="money">${vnd(left)}</b>.</p></div></div>
  ${active.length ? `<div class="card" style="padding:4px 12px"><ul class="rows">${active.map(planRow).join('')}</ul></div>` : `<div class="empty"><p>Chưa có khoản trả góp nào. Khi thêm giao dịch chi tiêu, bật “Trả góp” và chọn số tháng.</p><button class="btn" data-act="addTx">${ico('i-plus')} Thêm giao dịch</button></div>`}
  ${done.length ? `<div class="sec-h"><h2>Đã góp xong</h2></div><div class="card" style="padding:4px 12px"><ul class="rows">${done.map(planRow).join('')}</ul></div>` : ''}`;
}

/* ================= FORM THẺ ================= */
let cardF = null;
function cardForm(id) {
  const c = id ? cardById(id) : null, used = cards().map(x => x.mascot);
  cardF = { id, mascot: c ? c.mascot : (MS.list.find(m => !used.includes(m.id)) || MS.list[0]).id, bankId: c ? (bankOf(c) ? bankOf(c).id : (c.bank ? '__other' : '')) : '' };
  openSheet(`${shead(c ? 'Sửa thẻ' : 'Thêm thẻ')}
    <label class="f">Chọn linh vật cho thẻ</label>
    <div class="grid5" id="mgrid">${mpicker(cardF.mascot)}</div>
    <label class="f" for="c-name">Tên gợi nhớ</label><input class="in" id="c-name" placeholder="Thẻ đi chợ" value="${esc(c ? c.name : '')}">
    <label class="f">Ngân hàng</label>
    <button type="button" class="bankbtn" data-act="bankOpen" id="bankbtn">${bankBtn()}</button>
    <div class="bankpanel" id="bankpanel" hidden><input class="in" id="bank-q" placeholder="Tìm ngân hàng…" autocomplete="off"><div class="banklist" id="banklist">${bankList('')}</div></div>
    <input class="in" id="c-bank" ${cardF.bankId === '__other' ? 'type="text" placeholder="Tên ngân hàng / công ty tài chính" style="margin-top:8px"' : 'type="hidden"'} value="${esc(c ? c.bank : '')}">
    <div class="two"><div><label class="f" for="c-last4">4 số cuối</label><input class="in" id="c-last4" inputmode="numeric" maxlength="4" placeholder="1234" value="${esc(c ? c.last4 : '')}"></div>
      <div><label class="f" for="c-limit">Hạn mức</label><input class="in" id="c-limit" inputmode="decimal" data-money="h-limit" placeholder="50.000.000" value="${esc(c ? moneyIn(c.limit) : '')}"></div></div>
    <p class="hint" id="h-limit"></p>
    <div class="two"><div><label class="f" for="c-stmt">Ngày sao kê</label><input class="in" id="c-stmt" type="number" inputmode="numeric" min="1" max="31" placeholder="20" value="${esc(c ? c.stmtDay : '')}"></div>
      <div><label class="f" for="c-due">Hạn thanh toán</label><input class="in" id="c-due" type="number" inputmode="numeric" min="1" max="31" placeholder="5" value="${esc(c ? c.dueDay : '')}"></div></div>
    <p class="hint">Ghi ngày trong tháng, ví dụ sao kê ngày 20, hạn trả ngày 5 tháng sau.</p>
    <label class="f" for="c-remind">Nhắc trước hạn (số ngày)</label><input class="in" id="c-remind" type="number" inputmode="numeric" min="0" max="20" value="${esc(c && c.remind != null ? c.remind : settings().remind)}">
    <p class="mini">🔒 App chỉ lưu 4 số cuối. Không nhập số thẻ đầy đủ hay mã CVV.</p>
    <button class="btn block" style="margin-top:16px" data-act="saveCard">${c ? 'Lưu thay đổi' : 'Thêm thẻ'}</button>
    ${c ? `<button class="btn soft block" style="margin-top:10px" data-act="benefits" data-id="${esc(id)}">🎁 Ưu đãi của thẻ</button><button class="btn danger block" style="margin-top:10px" data-act="delCard" data-id="${esc(id)}">Xoá thẻ</button>` : ''}`);
  moneyHints();
}
function bankBtn() {
  const b = BANKID[cardF.bankId];
  if (b) return `<span class="blogo">${bankLogo(b)}</span><span class="grow">${esc(b.n)}</span><span class="chev">Đổi</span>`;
  if (cardF.bankId === '__other') return `<span class="grow">Ngân hàng khác (tự gõ tên bên dưới)</span><span class="chev">Đổi</span>`;
  return `<span class="grow" style="color:var(--ink2)">Bấm để chọn ngân hàng</span><span class="chev">Chọn</span>`;
}
function bankList(q) {
  const n = norm(q), list = BANKS.filter(b => !n || norm(b.n).includes(n) || norm(b.id).includes(n));
  return list.map(b => `<button type="button" class="bankrow ${cardF.bankId === b.id ? 'on' : ''}" data-act="pickBank" data-id="${esc(b.id)}"><span class="blogo">${bankLogo(b)}</span><span>${esc(b.n)}</span></button>`).join('')
    + `<button type="button" class="bankrow" data-act="pickBank" data-id="__other"><span class="blogo"><b class="bini">+</b></span><span>Ngân hàng khác (tự gõ tên)</span></button>`;
}
const mpicker = sel => MS.list.map(m => `<button type="button" class="mpick ${m.id === sel ? 'on' : ''}" data-act="pickM" data-m="${m.id}" aria-pressed="${m.id === sel}"><span class="ms" style="background:${m.bg}">${MS.svgOf(m.id)}</span>${esc(m.name)}</button>`).join('');

/* ================= FORM GIAO DỊCH ================= */
let txF = null;
function txForm(id, preset) {
  const cs = cards(); if (!cs.length) { toast('Thêm thẻ trước nhé'); return cardForm(); }
  const t = id ? Object.assign({ id }, S.docs[id].data) : null;
  txF = Object.assign({ id, type: t ? t.type : 'chi', card: t ? t.card : (UI.card !== 'all' && cardById(UI.card) ? UI.card : cs[0].id), cat: t ? t.cat || 'khac' : 'an', catText: t && t.cat === 'khac' ? t.catText || '' : '', who: t ? t.who || '' : '', inst: !!(t && t.inst && +t.inst.months > 1) }, preset || {});
  const draw = () => `${shead(t ? 'Sửa giao dịch' : 'Thêm giao dịch')}
    ${t ? '' : `<button type="button" class="btn soft block sm" style="margin-bottom:10px" data-act="ocr">📷 Nhập nhanh từ ảnh chụp màn hình app ngân hàng</button>`}
    <div class="seg">${Object.keys(TYPES).map(k => `<button type="button" class="${txF.type === k ? 'on' : ''}" data-act="ttype" data-t="${k}">${TYPES[k]}</button>`).join('')}</div>
    <label class="f" for="t-amt">Số tiền</label>
    <input class="in big" id="t-amt" inputmode="decimal" data-money="h-amt" placeholder="0" value="${esc(txF.amtStr != null ? txF.amtStr : t ? moneyIn(t.amount) : (preset && preset.amount ? moneyIn(preset.amount) : ''))}">
    <p class="hint" id="h-amt" style="text-align:center"></p>
    <label class="f" for="t-card">Thẻ</label>
    <select class="in" id="t-card">${cs.map(c => `<option value="${esc(c.id)}" ${txF.card === c.id ? 'selected' : ''}>${esc(cardLabel(c))}${c.bank && !cardLabel(c).includes(c.bank) ? ' · ' + esc(c.bank) : ''}</option>`).join('')}</select>
    <div class="two"><div><label class="f" for="t-date">Ngày</label><input class="in" id="t-date" type="date" value="${esc(txF.date || (t ? t.date : today()))}"></div>
      <div><label class="f" for="t-note">Nội dung</label><input class="in" id="t-note" placeholder="${txF.type === 'tt' ? 'Trả nợ thẻ' : txF.type === 'hoan' ? 'Cashback' : 'Grab, Shopee…'}" value="${esc(txF.note != null ? txF.note : t ? t.note : '')}"></div></div>
    ${txF.type === 'chi' ? `<label class="f" for="t-cat">Danh mục</label>
    <select class="in" id="t-cat">${CATS.filter(x => x.id !== 'khac').map(x => `<option value="${x.id}" ${txF.cat === x.id ? 'selected' : ''}>${x.e} ${x.n}</option>`).join('')}
      ${customCats().length ? `<optgroup label="Danh mục đã tự gõ">${customCats().map(n => `<option value="x:${esc(n)}" ${txF.cat === 'khac' && txF.catText === n ? 'selected' : ''}>✏️ ${esc(n)}</option>`).join('')}</optgroup>` : ''}
      <option value="khac" ${txF.cat === 'khac' && !customCats().includes(txF.catText) ? 'selected' : ''}>🎁 Khác (tự gõ danh mục)</option></select>
    ${txF.cat === 'khac' && !customCats().includes(txF.catText) ? `<input class="in" id="t-cattext" style="margin-top:8px" placeholder="Gõ tên danh mục, vd: Thú cưng" maxlength="40" value="${esc(txF.catText || '')}">` : ''}
    <label class="f" for="t-who">Ai chi / chi từ hũ nào</label>
    <select class="in" id="t-who"><option value="" ${!txF.who ? 'selected' : ''}>Chung</option>${whoOptions().map(w => `<option value="${esc(w)}" ${txF.who === w ? 'selected' : ''}>${w === FOOD_JAR ? '🍲 ' : ''}${esc(w)}</option>`).join('')}</select>
    <label class="switch"><span>Trả góp</span><input type="checkbox" id="t-inst" ${txF.inst ? 'checked' : ''} data-act="tinst"></label>
    ${txF.inst ? `<div class="two"><div><label class="f" for="t-months">Số tháng</label><select class="in" id="t-months">${[3, 6, 9, 12, 18, 24, 36].map(n => `<option ${+(txF.months || (t && t.inst ? t.inst.months : 6)) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div><label class="f" for="t-fee">Phí mỗi tháng</label><input class="in" id="t-fee" inputmode="decimal" data-money="h-fee" placeholder="0" value="${esc(txF.feeStr != null ? txF.feeStr : t && t.inst ? moneyIn(t.inst.fee) : '')}"></div></div><p class="hint" id="h-fee"></p>
      <p class="mini">Góp bắt đầu từ kỳ sao kê có giao dịch này. Phần gốc chưa góp vẫn giữ hạn mức.</p>` : ''}` : ''}
    <button class="btn block" style="margin-top:18px" data-act="saveTx">${t ? 'Lưu thay đổi' : 'Lưu giao dịch'}</button>
    ${t ? `<button class="btn danger block" style="margin-top:10px" data-act="delTx" data-id="${esc(id)}">Xoá giao dịch</button>` : ''}`;
  openSheet(draw(), () => { keepTxF(); setSheet(draw()); moneyHints(); });
  txForm.draw = () => { keepTxF(); setSheet(draw()); moneyHints(); };
  moneyHints();
  if (!t) setTimeout(() => { const i = $('#t-amt'); if (i && !i.value) i.focus(); }, 250);
}
function keepTxF() {
  if (!txF) return; const g = s => { const e = $(s); return e ? e.value : undefined; };
  ['amtStr', 'note', 'date', 'months', 'feeStr', 'catText'].forEach((k, i) => { const v = g(['#t-amt', '#t-note', '#t-date', '#t-months', '#t-fee', '#t-cattext'][i]); if (v !== undefined) txF[k] = v; });
}
function moneyHints() { document.querySelectorAll('[data-money]').forEach(i => { const h = document.getElementById(i.dataset.money); if (!h) return; const v = parseMoney(i.value); h.textContent = i.value.trim() ? (isNaN(v) ? 'Chưa hiểu số tiền này' : '= ' + vnd(v)) : ''; }); }

/* Ghi thanh toán nhanh */
function payForm(id) { const c = cardById(id), st = cardState(c); txForm(null, { type: 'tt', card: id, amount: st.remain, note: `Trả sao kê ${fmtS(st.stmtDate)}` }); }

/* ================= CẬP NHẬT SỐ DƯ THEO APP NGÂN HÀNG ================= */
let balF = null;
function balForm(cid) {
  const c = cardById(cid), x = balOf(cid); balF = { cid };
  const draw = () => `${shead('Cập nhật số dư')}
    <p class="sub">Mở app ngân hàng → mục "Chi tiêu và hạn mức" (hoặc thông tin thẻ) của <b>${esc(cardLabel(c))}</b>, chép 3 số sang đây.</p>
    <label class="f" for="b-lim">Hạn mức tín dụng</label><input class="in" id="b-lim" inputmode="decimal" data-money="h-blim" value="${esc(moneyIn(c.limit))}"><p class="hint" id="h-blim"></p>
    <label class="f" for="b-debt">Dư nợ hiện tại</label><input class="in" id="b-debt" inputmode="decimal" data-money="h-bdebt" placeholder="26.216.593" value="${esc(x ? moneyIn(x.debt) : '')}"><p class="hint" id="h-bdebt"></p>
    <label class="f" for="b-hold">Số tiền phong toả (giao dịch đang chờ, không bắt buộc)</label><input class="in" id="b-hold" inputmode="decimal" data-money="h-bhold" placeholder="549.174" value="${esc(x && x.hold ? moneyIn(x.hold) : '')}"><p class="hint" id="h-bhold"></p>
    <div class="box" id="b-check"></div>
    <label class="f" for="b-date">Ngày xem số dư</label><input class="in" id="b-date" type="date" value="${esc(today())}">
    <p class="mini">Số dư này đã gồm mọi giao dịch đến hết ngày đã chọn, kể cả trả góp chưa đến kỳ. Giao dịch từ ngày hôm sau trở đi app sẽ tự cộng thêm.</p>
    <button class="btn block" style="margin-top:14px" data-act="balSave">Lưu số dư</button>
    ${x ? `<button class="btn ghost block" style="margin-top:6px" data-act="balDel">Bỏ, quay lại để app tự tính</button>` : ''}`;
  openSheet(draw()); moneyHints(); balCheck();
}
function balCheck() {
  const e = $('#b-check'); if (!e) return;
  const l = parseMoney($('#b-lim').value) || 0, d = parseMoney($('#b-debt').value) || 0, h = parseMoney($('#b-hold').value) || 0, dt = ($('#b-date') && $('#b-date').value) || today();
  const c = cardById(balF.cid), r = appDebtAt(c, dt), app = r.sum + r.future, typed = $('#b-debt').value.trim() !== '';
  e.innerHTML = `<div class="kv"><span>Còn dùng được (tự tính)</span><b>${vnd(l - d - h)}</b></div><p class="mini" style="margin:2px 0 8px">So với "Số tiền khả dụng" trong app ngân hàng, khớp là đúng.</p>
    ${typed ? recHTML({ app, bank: d + h, diff: d + h - app, date: dt, noAnchor: !r.anchor }, balF.cid, 'Ngân hàng (dư nợ + phong toả)').replace(/<div class="btns"[\s\S]*?<\/div>/, '') : ''}`;
}

/* ================= NHẬP SAO KÊ TỪ NGÂN HÀNG ================= */
let stF = null;
function stmtForm(cid, sid, pre) {
  const c = cardById(cid), x = sid ? Object.assign({ id: sid }, S.docs[sid].data) : null, st = cardState(c);
  stF = { cid, sid };
  const close = x ? x.closeDate : pre ? pre.close : st.stmtDate, due = x ? x.dueDate : pre ? pre.due : st.due;
  openSheet(`${shead(x ? 'Sửa sao kê' : 'Nhập sao kê ngân hàng')}
    <p class="sub">Lấy số trên bảng sao kê hoặc app ngân hàng của <b>${esc(cardLabel(c))}</b>. App sẽ dùng đúng số này thay cho số tự tính.</p>
    <div class="two"><div><label class="f" for="s-close">Ngày chốt sao kê</label><input class="in" id="s-close" type="date" value="${esc(close)}"></div>
      <div><label class="f" for="s-due">Hạn thanh toán</label><input class="in" id="s-due" type="date" value="${esc(due)}"></div></div>
    <p class="hint">Ngày chốt là ngày cuối của "Kỳ sao kê", ví dụ kỳ 26/10 – 25/11 thì chốt 25/11.</p>
    <label class="f" for="s-bal">Số tiền phải trả kỳ này</label><input class="in" id="s-bal" inputmode="decimal" data-money="h-sbal" placeholder="26.348.181" value="${esc(x ? moneyIn(x.balance) : '')}"><p class="hint" id="h-sbal"></p>
    <p class="mini" style="margin:2px 4px 0">Thẻ có trả góp: lấy ô <b>"Số dư cuối kỳ (nếu có khoản trả góp)"</b>. Không có trả góp: lấy ô "Số dư cuối kỳ".</p>
    <label class="f" for="s-tot">Tổng dư nợ cuối kỳ, gồm cả trả góp (không bắt buộc)</label><input class="in" id="s-tot" inputmode="decimal" data-money="h-stot" placeholder="30.323.181" value="${esc(x && x.total ? moneyIn(x.total) : '')}"><p class="hint" id="h-stot"></p>
    <label class="f" for="s-min">Thanh toán tối thiểu (không bắt buộc)</label><input class="in" id="s-min" inputmode="decimal" data-money="h-smin" placeholder="2.576.160" value="${esc(x && x.minDue ? moneyIn(x.minDue) : '')}"><p class="hint" id="h-smin"></p>
    <label class="switch"><span>Lấy ngày chốt & hạn trả này làm lịch của thẻ</span><input type="checkbox" id="s-sync" checked></label>
    <p class="mini">Giao dịch từ ngày chốt trở về trước đã nằm trong dư nợ này nên không bị cộng lại. Khoản đã trả sau ngày chốt thì ghi "Thanh toán" như bình thường.</p>
    <button class="btn block" style="margin-top:14px" data-act="stmtSave">Lưu sao kê</button>
    ${x ? `<button class="btn danger block" style="margin-top:10px" data-act="stmtDel">Xoá sao kê này</button>` : ''}`);
  moneyHints();
}

/* ================= DÁN DANH SÁCH ================= */
function parseDate(s) {
  const m = String(s).trim().match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/); if (!m) { const iso = String(s).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/); return iso ? s.trim() : null; }
  const d = +m[1], mo = +m[2]; let y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000;
  if (!m[3]) { const now = new Date(); if (mo > now.getMonth() + 1) y -= 1; }
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; return `${y}-${pad(mo)}-${pad(d)}`;
}
function parseType(s) {
  const t = String(s || '').toLowerCase(); let type = 'chi';
  if (/hoàn|hoan|cash ?back|refund/.test(t)) type = 'hoan'; else if (/^tt|thanh toán|thanh toan|trả nợ|tra no|payment|^trả$|^tra$/.test(t)) type = 'tt'; else if (/phí|phi|lãi|lai|fee|interest/.test(t)) type = 'phi';
  const g = t.match(/góp\s*(\d+)|gop\s*(\d+)/); return { type, months: g ? +(g[1] || g[2]) : 0 };
}
function parseCat(s) { const t = String(s || '').toLowerCase().trim(); if (!t) return 'khac'; const c = CATS.find(x => x.n.toLowerCase() === t || x.id === t || x.n.toLowerCase().startsWith(t)); return c ? c.id : 'khac'; }
function parseLines(text) {
  const ok = [], bad = [];
  text.split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(line => {
    if (/^ngày\s*[|;]/i.test(line)) return;
    const p = line.split(/\s*[|;\t]\s*/);
    const date = parseDate(p[0] || ''), amt = parseMoney(p[1] || '');
    if (!date || !(amt > 0)) return bad.push(line);
    const ty = parseType(p[3]); const neg = /^\s*-/.test(p[1] || '');
    let type = ty.type; if (!p[3] && neg) type = 'hoan';
    ok.push({ date, amount: amt, note: (p[2] || '').trim(), type, cat: type === 'chi' ? parseCat(p[4]) : '', months: ty.months });
  });
  return { ok, bad };
}
let pasteCard = null;
function pasteSheet() {
  const cs = cards(); if (!cs.length) { toast('Thêm thẻ trước nhé'); return cardForm(); }
  pasteCard = pasteCard && cardById(pasteCard) ? pasteCard : (UI.card !== 'all' && cardById(UI.card) ? UI.card : cs[0].id);
  const draw = () => `${shead('Dán danh sách giao dịch')}
    <p class="sub">Gửi ảnh sao kê cho Claude, Claude trả về danh sách. Copy rồi dán vào đây. Mỗi dòng một giao dịch:</p>
    <div class="box" style="font-size:15px"><b>ngày | số tiền | nội dung | loại | danh mục</b><br>28/11/2026 | 150.000 | Grab | chi | Đi lại<br>30/11/2026 | 5.000.000 | Trả nợ | tt<br>01/12/2026 | 12.000.000 | iPhone | chi góp 6 | Mua sắm</div>
    <p class="mini">Loại: chi, tt (thanh toán), hoàn, phí. Bỏ trống = chi.</p>
    <label class="f">Vào thẻ</label>
    <div class="chips">${cs.map(c => `<button type="button" class="chip ${pasteCard === c.id ? 'on' : ''}" data-act="pcard" data-id="${esc(c.id)}">${mas(c.mascot)}${esc(cardLabel(c))}</button>`).join('')}</div>
    <textarea class="in" id="p-text" placeholder="Dán vào đây…" style="margin-top:8px">${esc(pasteSheet.text || '')}</textarea>
    <p class="hint" id="p-hint"></p>
    <button class="btn block" style="margin-top:12px" data-act="pasteSave">Nhập vào thẻ</button>`;
  openSheet(draw(), () => { const e = $('#p-text'); if (e) pasteSheet.text = e.value; setSheet(draw()); pasteHint(); });
  pasteHint();
}
function pasteHint() { const e = $('#p-text'), h = $('#p-hint'); if (!e || !h) return; const r = parseLines(e.value); h.textContent = e.value.trim() ? `Đọc được ${r.ok.length} giao dịch${r.bad.length ? `, ${r.bad.length} dòng chưa hiểu` : ''}.` : ''; }
const sameTx = (a, b) => a.card === b.card && a.date === b.date && +a.amount === +b.amount && a.type === b.type && String(a.note || '').trim().toLowerCase() === String(b.note || '').trim().toLowerCase();
function importRows(rows, cardId) {
  const ex = txs(); let n = 0, dup = 0;
  rows.forEach(r => {
    const t = { card: cardId, date: r.date, amount: r.amount, type: r.type, note: r.note, cat: r.cat || (r.type === 'chi' ? 'khac' : ''), at: Date.now() + n };
    if (r.months > 1 && r.type === 'chi') t.inst = { months: r.months, fee: +r.fee || 0 };
    if (ex.some(x => sameTx(x, t))) { dup++; return; }
    put('t:' + uid(), 'tx', t); ex.push(t); n++;
  });
  return { n, dup };
}

/* ================= ƯU ĐÃI CỦA THẺ ================= */
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
const BK = { hoan: { n: 'Hoàn tiền', e: '💰' }, giam: { n: 'Giảm giá', e: '🏷️' }, diem: { n: 'Tích điểm', e: '⭐' }, tragop: { n: 'Trả góp 0%', e: '📆' }, khac: { n: 'Đặc quyền', e: '✨' } };
/* Từ khoá thường gặp → danh mục, để hiểu câu "mua đồ Shopee", "đi Grab", "ăn Highlands"… (viết không dấu) */
function detectCats(q) {
  const qn = ' ' + norm(q) + ' ', found = new Set();
  Object.entries({ online: ['shopee', 'lazada', 'tiki', 'tiktok', 'sendo', 'amazon', 'taobao', 'online'], an: ['an', 'uong', 'nha hang', 'cafe', 'ca phe', 'highlands', 'starbucks', 'phuc long', 'katinat', 'tra sua', 'kfc', 'lotteria', 'jollibee', 'pizza', 'grabfood', 'shopeefood', 'baemin', 'buffet', 'lau'],
      dilai: ['grab', 'be', 'xanh sm', 'taxi', 'gojek', 'xang', 'petrolimex', 'gui xe'], sieuthi: ['sieu thi', 'winmart', 'coopmart', 'co.opmart', 'aeon', 'lotte mart', 'bach hoa xanh', 'familymart', 'go!', 'big c', '7-eleven', 'circle k', 'gs25', 'fujimart', 'mm mega', 'emart', 'cua hang tien loi', 'di cho'],
      thoitrang: ['thoi trang', 'quan ao', 'giay', 'tui xach', 'phu kien', 'uniqlo', 'zara', 'h&m', 'my pham', 'guardian', 'hasaki', 'sephora'],
      mua: ['dien may', 'the gioi di dong', 'cellphones', 'mua sam', 'do dung', 'noi that', 'ikea'],
      hoadon: ['hoa don', 'tien dien', 'tien nuoc', 'internet', 'wifi', 'cuoc', 'viettel', 'vnpt', 'mobifone', 'bao hiem'], giaitri: ['cgv', 'lotte cinema', 'galaxy', 'xem phim', 'netflix', 'spotify', 'youtube', 'game', 'steam', 'karaoke'],
      suckhoe: ['benh vien', 'phong kham', 'thuoc', 'pharmacity', 'long chau', 'nha khoa', 'spa', 'gym'], dulich: ['ve may bay', 'vietjet', 'vietnam airlines', 'bamboo', 'khach san', 'resort', 'agoda', 'booking', 'traveloka', 'klook', 'du lich', 'tour'],
      nuocngoai: ['nuoc ngoai', 'quoc te', 'usd', 'ngoai te', 'nhat', 'han quoc', 'thai lan', 'singapore', 'chau au', 'trung quoc', 'du hoc'], hoc: ['hoc phi', 'khoa hoc', 'sach', 'fahasa', 'ielts'] }).forEach(([c, phrases]) => {
    if (phrases.some(p => qn.includes(' ' + p + ' ') || (p.length > 4 && qn.includes(p)))) found.add(c);
  });
  return [...found];
}
const kwList = b => String(b.kw || '').split(/[,;\n]/).map(norm).filter(Boolean);
const benValid = b => !b.to || b.to >= today();
/* Ưu đãi có áp dụng cho món định mua không: 'all' (mọi chi tiêu) | 'kw' (đúng nơi) | 'cat' (đúng danh mục) | null */
/* Độ khớp: 'kw' (đúng tên nơi mua) > 'cat' (đúng nhóm) > 'parent' (nhóm cha, vd "Mua sắm" chung) > 'all' (mọi chi tiêu) */
const HOW_RANK = { kw: 4, cat: 3, parent: 2, all: 1 };
const ALLKW = ['tat ca', '*', 'moi chi tieu'];
function benMatch(b, qn, cats) {
  const kall = kwList(b), kws = kall.filter(k => !ALLKW.includes(k)), bc = b.cats || [], isAll = kall.some(k => ALLKW.includes(k)) || (!kws.length && !bc.length);
  if (kws.some(k => qn.includes(k))) return 'kw';
  if (bc.some(x => cats.includes(x))) return 'cat';
  if (bc.some(x => cats.some(c => CAT_PARENT[c] === x))) return 'parent';
  return isAll ? 'all' : null;
}
/* Ưu đãi đã nhận trong kỳ của cả thẻ: mỗi giao dịch chỉ tính theo 1 ưu đãi khớp nhất */
/* Ước tính ưu đãi đã nhận trong kỳ hiện tại, theo từng dòng ưu đãi có giới hạn (mỗi giao dịch tính theo 1 ưu đãi khớp nhất) */
function cycleBenefits(c, all) {
  const T = today(), cur = stmtIdx(c, T), bs = (c.benefits || []).filter(b => benValid(b) && ['hoan', 'giam', 'diem'].includes(b.kind));
  const raw = {}, spend = {}; bs.forEach(b => { raw[b.id] = 0; spend[b.id] = 0; });
  let cycleSpend = 0;
  (all || txs()).filter(t => t.card === c.id && (t.type === 'chi' || t.type === 'phi') && stmtIdx(c, t.date) === cur).forEach(t => {
    cycleSpend += +t.amount || 0; if (t.type !== 'chi') return;
    const qn = norm(t.note + (t.mcc ? ' mcc ' + t.mcc : '')); let best = null;
    bs.forEach(b => { const h = benMatch(b, qn, [t.cat]); if (!h || (+b.min && +t.amount < +b.min)) return; const v = benRaw(b, +t.amount || 0), r = HOW_RANK[h]; if (!best || r > best.r || (r === best.r && v > best.v)) best = { r, v, b }; });
    if (best) { raw[best.b.id] += best.v; spend[best.b.id] += +t.amount || 0; }
  });
  const rows = bs.map(b => { const e = +b.cap ? Math.min(raw[b.id], +b.cap) : raw[b.id]; return { b, spend: spend[b.id], earned: e, lost: raw[b.id] - e, cap: +b.cap || 0, cmin: +b.cycleMin || 0 }; }).filter(r => r.cap || r.earned > 0);
  let total = rows.reduce((s, r) => s + r.earned, 0); const shared = +c.sharedCap || 0; if (shared) total = Math.min(total, shared);
  const [from, to] = cycleRange(c, cur);
  return { rows, total, shared, cycleSpend, from, to };
}
const benOpen = new Set(); // khung ưu đãi đang mở (theo thẻ)
function benBoxHTML(c, withLink) {
  const x = cycleBenefits(c); if (!x.rows.length) return '';
  const bar = (v, max) => `<div class="bar" style="height:8px"><i style="width:${max ? Math.min(100, v / max * 100) : 0}%;background:${v >= max && max ? 'var(--warn)' : 'var(--ok)'}"></i></div>`;
  const rows = x.rows.slice().sort((a, b) => (b.spend > 0) - (a.spend > 0) || b.earned - a.earned);
  return `<details class="box benbox" data-cid="${esc(c.id)}" ${benOpen.has(c.id) ? 'open' : ''}>
    <summary><div class="bsum"><span class="grow"><b>🎁 Ưu đãi ước tính kỳ này</b><span class="mini" style="display:block;margin:0">Kỳ ${fmtS(x.from)} – ${fmtS(x.to)} · ${x.rows.length} dòng ưu đãi</span></span>
      <b class="btot">${vnd(x.total)}${x.shared ? ' / ' + vndS(x.shared) : ''}</b><span class="chev" aria-hidden="true">›</span></div>
      ${x.shared ? bar(x.total, x.shared) : ''}</summary>
    <div class="bbody">
    ${rows.map(r => { const ok = !r.cmin || x.cycleSpend >= r.cmin; return `<div class="brow">
      <div class="kv"><span>${BK[r.b.kind].e} ${esc(r.b.title || BK[r.b.kind].n)}</span><b>${vnd(r.earned)}${r.cap ? ' / ' + vndS(r.cap) : ''}</b></div>
      ${r.cap ? bar(r.earned, r.cap) : ''}
      <p class="mini" style="margin:2px 0 0">Đã chi ${vnd(r.spend)}${(() => { if (!r.cap && !x.shared) return ''; const sl = x.shared ? Math.max(0, x.shared - x.total) : Infinity, left = Math.min(r.cap ? r.cap - r.earned : Infinity, sl); if (left <= 0) return ' · còn 0đ, đã chạm trần' + (sl <= 0 ? ' chung cả thẻ' : ''); return ' · còn được hoàn thêm ' + vnd(left) + (left === sl && sl < (r.cap ? r.cap - r.earned : Infinity) ? ' (theo trần chung)' : '') + (+r.b.rate && r.spend > 0 ? ' (≈ chi thêm ' + vndS(left / (r.b.rate / 100)) + ')' : ''); })()}${r.lost > 0 ? ` · vượt trần ${vnd(r.lost)} không được hoàn` : ''}</p>
      ${ok ? '' : `<p class="mini" style="margin:2px 0 0;color:var(--bad)">⚠️ Cần tổng chi cả kỳ từ ${vndS(r.cmin)} (đang ${vndS(x.cycleSpend)}, thiếu ${vndS(r.cmin - x.cycleSpend)}) mới được hoàn</p>`}</div>`; }).join('')}
    <p class="mini" style="margin:8px 0 0">Tính từ giao dịch đã ghi trong app, mỗi giao dịch chỉ tính theo 1 ưu đãi khớp nhất.</p>
    ${withLink ? `<button class="btn sec sm block" style="margin-top:10px" data-act="benefits" data-id="${esc(c.id)}">Xem / sửa ưu đãi của thẻ</button>` : ''}
    </div></details>`;
}
function cardEarned(c, cur, all) {
  const bs = (c.benefits || []).filter(b => benValid(b) && ['hoan', 'giam', 'diem'].includes(b.kind));
  return (all || txs()).filter(t => t.card === c.id && t.type === 'chi' && stmtIdx(c, t.date) === cur).reduce((s, t) => {
    const qn = norm(t.note + (t.mcc ? ' mcc ' + t.mcc : '')); let best = null;
    bs.forEach(b => { const h = benMatch(b, qn, [t.cat]); if (!h || (+b.min && +t.amount < +b.min)) return; const v = benRaw(b, +t.amount || 0), r = HOW_RANK[h]; if (!best || r > best.r || (r === best.r && v > best.v)) best = { r, v }; });
    return s + (best ? best.v : 0);
  }, 0);
}
const benRaw = (b, amt) => (b.kind === 'hoan' || b.kind === 'diem' || b.kind === 'giam') ? (+b.rate ? amt * b.rate / 100 : (+b.fixed || 0)) : 0;
function benEarned(c, b, cur, all) { // đã "ăn" ưu đãi này bao nhiêu trong kỳ hiện tại (ước tính từ giao dịch đã ghi)
  return (all || txs()).filter(t => t.card === c.id && t.type === 'chi' && stmtIdx(c, t.date) === cur && !(+b.min && +t.amount < +b.min) && benMatch(b, norm(t.note + (t.mcc ? ' mcc ' + t.mcc : '')), [t.cat]))
    .reduce((s, t) => s + benRaw(b, +t.amount || 0), 0);
}
const benLevel = b => (+b.rate ? `${String(b.rate).replace('.', ',')}%` : +b.fixed ? vnd(b.fixed) : '');
function benText(b) {
  const where = [kwList(b).length ? String(b.kw).split(/[,;]/).map(x => x.trim()).filter(Boolean).join(', ') : '', (b.cats || []).map(x => CAT[x] ? CAT[x].n : '').filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Mọi chi tiêu';
  return [where, +b.cap ? `tối đa ${vnd(b.cap)}/kỳ` : '', +b.min ? `từ ${vnd(b.min)}/giao dịch` : '', +b.cycleMin ? `khi tổng chi kỳ từ ${vndS(b.cycleMin)}` : '', b.to ? `đến ${fmt(b.to)}` : ''].filter(Boolean).join(' · ');
}

function benefitSheet(cid, intro) {
  navAs('ben:' + cid, () => benefitSheet(cid));
  const draw = () => {
    const c = cardById(cid); if (!c) return closeSheet();
    const bs = (c.benefits || []).slice().sort((a, b) => benValid(b) - benValid(a)), m = M(c.mascot);
    return `${shead(intro ? 'Đã thêm thẻ 🎉' : 'Ưu đãi thẻ')}
      ${intro ? `<div class="box" style="margin:0 0 12px;background:var(--pinkL)"><b>Bước tiếp: nhập ưu đãi của thẻ</b><p class="sub">Có ưu đãi thì nút 🔍 "Nên quẹt thẻ nào?" mới gợi ý đúng. Gửi Claude tên thẻ để tra ưu đãi rồi bấm "Dán danh sách", hoặc thêm tay. Có thể làm sau trong trang thẻ.</p></div>` : ''}
      <div class="card hello full" style="background:${m.card}">${mas(m.id)}<div style="flex:1;min-width:0"><h3>${esc(cardLabel(c))}</h3><p>${esc(c.bank || '')}${c.annualFee ? ' · phí thường niên ' + vnd(c.annualFee) : ''}${c.sharedCap ? ' · trần chung ' + vndS(c.sharedCap) + '/kỳ' : ''}</p></div></div>
      ${benBoxHTML(c)}
      ${bs.length ? bs.map(b => `<button type="button" class="ben ${benValid(b) ? '' : 'old'}" data-act="editBen" data-card="${esc(cid)}" data-id="${esc(b.id)}">
        <span class="be">${BK[b.kind] ? BK[b.kind].e : '✨'}</span><span class="grow"><b>${esc(b.title || BK[b.kind].n)}</b>${benLevel(b) ? ` <span class="pill" style="font-size:15px">${benLevel(b)}</span>` : ''}<br><span class="t2">${esc(benText(b))}</span>${b.note ? `<br><span class="t2">${esc(b.note)}</span>` : ''}${benValid(b) ? '' : '<br><span class="pill bad" style="font-size:14px">Đã hết hạn</span>'}</span></button>`).join('')
        : `<div class="empty"><p>Chưa có ưu đãi nào. Thêm tay, hoặc nhờ Claude tra ưu đãi của thẻ rồi dán vào.</p></div>`}
      <div class="btns"><button class="btn" data-act="addBen" data-card="${esc(cid)}">Thêm ưu đãi</button><button class="btn sec" data-act="pasteBen" data-card="${esc(cid)}">Dán danh sách</button></div>
      <div class="box"><h3>Thông tin chung</h3>
        <label class="f" for="b-scap">Trần ưu đãi chung cả thẻ, mỗi kỳ (không bắt buộc)</label><input class="in" id="b-scap" inputmode="decimal" data-money="h-bscap" placeholder="1tr" value="${esc(moneyIn(c.sharedCap))}"><p class="hint" id="h-bscap"></p>
        <p class="mini" style="margin:0 4px 6px">Dùng khi ngân hàng giới hạn tổng tiền hoàn/điểm của cả thẻ, ví dụ Techcombank Spark tối đa 500k–1tr điểm/tháng cho mọi lĩnh vực cộng lại.</p>
        <label class="f" for="b-fee">Phí thường niên</label><input class="in" id="b-fee" inputmode="decimal" data-money="h-bfee" value="${esc(moneyIn(c.annualFee))}" placeholder="0"><p class="hint" id="h-bfee"></p>
        <label class="f" for="b-note">Ghi chú (điều kiện miễn phí, phòng chờ sân bay…)</label><textarea class="in" id="b-note" style="min-height:90px">${esc(c.perkNote || '')}</textarea>
        <button class="btn sec block" style="margin-top:10px" data-act="saveBenInfo" data-card="${esc(cid)}">Lưu thông tin</button></div>`;
  };
  openSheet(draw(), () => setSheet(draw())); moneyHints();
}
let benF = null;
function benForm(cid, bid) {
  const c = cardById(cid), b = bid ? (c.benefits || []).find(x => x.id === bid) : null;
  benF = { cid, bid, kind: b ? b.kind : 'hoan', cats: b ? (b.cats || []).slice() : [] };
  const draw = () => `${shead(b ? 'Sửa ưu đãi' : 'Thêm ưu đãi')}
    <div class="seg" style="grid-template-columns:repeat(5,1fr)">${Object.keys(BK).map(k => `<button type="button" class="${benF.kind === k ? 'on' : ''}" data-act="bkind" data-k="${k}">${BK[k].e}<br>${BK[k].n.replace(' 0%', '')}</button>`).join('')}</div>
    <label class="f" for="bf-title">Tên ưu đãi</label><input class="in" id="bf-title" placeholder="Hoàn tiền mua sắm online" value="${esc(benF.title != null ? benF.title : b ? b.title : '')}">
    ${['hoan', 'giam', 'diem'].includes(benF.kind) ? `<label class="f" for="bf-level">Mức ${benF.kind === 'diem' ? '(quy ra % giá trị)' : ''}</label><input class="in" id="bf-level" placeholder="10% hoặc 50k" value="${esc(benF.level != null ? benF.level : b ? (b.rate ? b.rate + '%' : b.fixed ? moneyIn(b.fixed) : '') : '')}">` : ''}
    <label class="f" for="bf-kw">Áp dụng ở đâu (từ khoá, cách nhau dấu phẩy)</label><input class="in" id="bf-kw" placeholder="shopee, lazada, tiki" value="${esc(benF.kw != null ? benF.kw : b ? b.kw : '')}">
    <p class="hint">Để trống từ khoá và danh mục = áp dụng cho mọi chi tiêu.</p>
    <label class="f">Hoặc theo danh mục</label><div class="catg">${CATS.map(x => `<button type="button" class="${benF.cats.includes(x.id) ? 'on' : ''}" data-act="bcat" data-c="${x.id}">${x.e} ${x.n}</button>`).join('')}</div>
    ${['hoan', 'giam', 'diem'].includes(benF.kind) ? `<div class="two"><div><label class="f" for="bf-cap">Tối đa mỗi kỳ</label><input class="in" id="bf-cap" data-money="" inputmode="decimal" placeholder="300k" value="${esc(benF.cap != null ? benF.cap : b && b.cap ? moneyIn(b.cap) : '')}"></div>
      <div><label class="f" for="bf-min">Tối thiểu/giao dịch</label><input class="in" id="bf-min" data-money="" inputmode="decimal" placeholder="0" value="${esc(benF.min != null ? benF.min : b && b.min ? moneyIn(b.min) : '')}"></div></div>
      <label class="f" for="bf-cmin">Tổng chi tối thiểu cả kỳ sao kê</label><input class="in" id="bf-cmin" data-money="" inputmode="decimal" placeholder="Ví dụ 4tr" value="${esc(benF.cmin != null ? benF.cmin : b && b.cycleMin ? moneyIn(b.cycleMin) : '')}">` : ''}
    <label class="f" for="bf-to">Hạn ưu đãi (bỏ trống nếu không hạn)</label><input class="in" id="bf-to" type="date" value="${esc(benF.to != null ? benF.to : b ? b.to || '' : '')}">
    <label class="f" for="bf-note">Ghi chú</label><input class="in" id="bf-note" placeholder="Thứ 6 hằng tuần, nhập mã…" value="${esc(benF.note != null ? benF.note : b ? b.note || '' : '')}">
    <button class="btn block" style="margin-top:16px" data-act="saveBen">${b ? 'Lưu ưu đãi' : 'Thêm ưu đãi'}</button>
    ${b ? `<button class="btn danger block" style="margin-top:10px" data-act="delBen">Xoá ưu đãi</button>` : ''}
    <button class="btn ghost block" style="margin-top:6px" data-act="backBen">← Quay lại danh sách ưu đãi</button>`;
  const keep = () => { [['title', '#bf-title'], ['level', '#bf-level'], ['kw', '#bf-kw'], ['cap', '#bf-cap'], ['min', '#bf-min'], ['cmin', '#bf-cmin'], ['to', '#bf-to'], ['note', '#bf-note']].forEach(([k, q]) => { const e = $(q); if (e) benF[k] = e.value; }); };
  benForm.redraw = () => { keep(); setSheet(draw()); };
  benForm.keep = keep;
  openSheet(draw());
}
function parseLevel(s) { const t = String(s || '').trim(); if (!t) return {}; if (/%/.test(t)) return { rate: parseFloat(t.replace(',', '.')) || 0 }; const v = parseMoney(t); return isNaN(v) ? {} : { fixed: v }; }
function parseBenLines(text) {
  const ok = [], bad = [];
  text.split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(line => {
    if (/^tên\s*(ưu đãi)?\s*[|;]/i.test(line)) return;
    if (/^tran chung/.test(norm(line))) { const v = parseMoney(line.split(/\s*[|;\t]\s*/)[1]); if (v > 0) parseBenLines.sharedCap = v; return; }
    const p = line.split(/\s*[|;\t]\s*/); if (p.length < 3 || !p[0]) return bad.push(line);
    const kn = norm(p[2]); const kind = /hoan|cash/.test(kn) ? 'hoan' : /giam|discount|voucher/.test(kn) ? 'giam' : /diem|point|dam/.test(kn) ? 'diem' : /gop/.test(kn) ? 'tragop' : 'khac';
    const where = String(p[1] || '').split(/,/).map(x => x.trim()).filter(Boolean), cats = [], kw = [];
    where.forEach(w => { const c = CATS.find(x => norm(x.n) === norm(w) || x.id === norm(w)); if (c) cats.push(c.id); else kw.push(w); });
    const isCycle = /ky/.test(norm(p[5] || '')), cap = parseMoney(p[4]), min = parseMoney(String(p[5] || '').replace(/^\s*(kỳ|ky|cả kỳ|ca ky)\s*/i, '')), to = parseDate(p[6] || '');
    ok.push(Object.assign({ id: 'b' + uid(), title: p[0], kw: kw.join(', '), cats, kind, cap: cap > 0 ? cap : 0, min: !isCycle && min > 0 ? min : 0, cycleMin: isCycle && min > 0 ? min : 0, to: to || '', note: p.slice(7).join(' | ') || '' }, parseLevel(p[3])));
  });
  return { ok, bad };
}
function pasteBenSheet(cid) {
  const c = cardById(cid);
  openSheet(`${shead('Dán danh sách ưu đãi')}
    <p class="sub">Vào thẻ <b>${esc(cardLabel(c))}</b>. Mỗi dòng một ưu đãi:</p>
    <div class="box" style="font-size:15px"><b>tên | áp dụng ở | loại | mức | tối đa/kỳ | chi tối thiểu | hạn đến | ghi chú</b><br>Hoàn tiền online | shopee, lazada, tiki | hoàn | 10% | 300k | 0 | 31/12/2026<br>Hoàn mọi chi tiêu | tất cả | hoàn | 0,3% | | |<br>Trả góp 0% | Mua sắm | trả góp | | | 3tr | | kỳ hạn 6 tháng</div>
    <p class="mini">Loại: hoàn, giảm, điểm, trả góp, khác. "Áp dụng ở" ghi tên cửa hàng hoặc tên danh mục (Ăn uống, Du lịch…). Điều kiện tổng chi cả kỳ ghi "kỳ 4tr" ở cột chi tối thiểu.</p>
    <textarea class="in" id="pb-text" placeholder="Dán vào đây…" style="margin-top:8px"></textarea><p class="hint" id="pb-hint"></p>
    <label class="switch"><span>Xoá ưu đãi cũ của thẻ này trước khi dán</span><input type="checkbox" id="pb-replace"></label>
    <button class="btn block" style="margin-top:12px" data-act="pasteBenSave" data-card="${esc(cid)}">Lưu ưu đãi</button>`);
}

/* ================= NÊN QUẸT THẺ NÀO? ================= */
let adv = { q: '', amt: '', cats: [] };
function advise(q, amount, extraCats) {
  const T = today(), all = txs(), qn = norm(q), cats = [...new Set([...detectCats(q), ...(extraCats || [])])];
  const res = cards().map(c => {
    const st = cardState(c, all), cur = stmtIdx(c, T), due = dueKey(c, cur), free = diffDays(T, due), notes = [], warns = [], perks = [];
    let best = null;
    const shared = +c.sharedCap ? Math.max(0, +c.sharedCap - cardEarned(c, cur, all)) : Infinity;
    (c.benefits || []).filter(benValid).forEach(b => {
      const how = benMatch(b, qn, cats); if (!how) return;
      if (b.kind === 'tragop' || b.kind === 'khac') { if (how !== 'all') perks.push(b); return; }
      let value = 0, rate = +b.rate || 0, capLeft = Infinity, short = false, cyc = +b.cycleMin && st.cycleSpend + (amount > 0 ? amount : 0) < +b.cycleMin;
      if (+b.cap) capLeft = Math.max(0, +b.cap - benEarned(c, b, cur, all));
      capLeft = Math.min(capLeft, shared);
      if (amount > 0) { if (+b.min && amount < +b.min) short = true; else value = Math.min(benRaw(b, amount), capLeft); }
      let sc = amount > 0 ? value + (how === 'all' ? 0 : 0.5) : (capLeft > 0 ? (rate || (+b.fixed ? 1 : 0)) : 0) + (how === 'all' ? 0 : 0.01);
      if (cyc) sc *= 0.5;
      const rk = HOW_RANK[how];
      if (!best || rk > best.rk || (rk === best.rk && sc > best.sc)) best = { b, how, value, capLeft, short, sc, cyc, rk };
    });
    if (best) {
      const b = best.b, lv = benLevel(b);
      notes.push(`${BK[b.kind].e} ${b.title || BK[b.kind].n}${lv ? ' ' + lv : ''}${best.how === 'all' ? ' (mọi chi tiêu)' : ''}`);
      if (best.capLeft !== Infinity) notes.push(best.capLeft > 0 ? `Còn khoảng ${vnd(best.capLeft)} ưu đãi trong kỳ này${shared !== Infinity && best.capLeft === shared ? ' (trần chung cả thẻ)' : ''}` : 'Đã hết hạn mức ưu đãi kỳ này');
      if (best.how === 'parent') notes.push('Khớp chung nhóm Mua sắm, kiểm tra lại điều kiện ưu đãi');
      if (best.short) warns.push(`Cần chi từ ${vnd(b.min)} mới được ưu đãi`);
      if (best.cyc) warns.push(`Cần tổng chi kỳ này từ ${vndS(b.cycleMin)} mới được hoàn (đang ${vndS(st.cycleSpend)})`);
      if (b.note) notes.push(b.note);
    } else if (!(c.benefits || []).length) warns.push('Chưa nhập ưu đãi cho thẻ này');
    else notes.push('Không có ưu đãi khớp với món này');
    perks.forEach(b => notes.push(`${BK[b.kind].e} ${b.title || BK[b.kind].n}${b.note ? ': ' + b.note : ''}`));
    notes.push(`🗓️ Miễn lãi tới ${fmt(due)} (${free} ngày)`);
    if (amount > 0 && st.avail < amount) warns.push(`Không đủ hạn mức (còn ${vnd(st.avail)})`);
    if (st.level === 'bad') warns.push(`Thẻ đang ${st.text.toLowerCase()}, nên trả trước`);
    const value = best && amount > 0 ? best.value : 0, rate = best ? (+best.b.rate || 0) : 0;
    let score = amount > 0 ? value * 1000 + free : (best && best.capLeft > 0 ? (rate || 0.5) * 1e5 : 0) + free;
    if (perks.length) score += 0.5;
    if (amount > 0 && st.avail < amount) score -= 1e15;
    if (st.level === 'bad') score -= 1e9;
    return { c, st, value, rate, best, free, notes, warns, score };
  }).sort((a, b) => b.score - a.score);
  return { res, cats };
}
function advisorSheet(preset) {
  if (preset != null) adv.q = preset;
  if (!cards().length) { toast('Thêm thẻ trước nhé'); return cardForm(); }
  const QUICK = ['Shopee', 'Grab', 'Siêu thị', 'Ăn uống', 'Vé máy bay', 'Khách sạn', 'Hoá đơn điện', 'Mua ở nước ngoài'];
  const results = () => {
    const amount = parseMoney(adv.amt), { res, cats } = advise(adv.q, amount > 0 ? amount : 0, adv.cats);
    if (!adv.q.trim() && !adv.cats.length && !(amount > 0)) return `<p class="sub" style="margin:14px 6px">Gõ món định mua, nơi mua hoặc chọn nhanh bên trên, em xếp hạng các thẻ cho công chúa.</p>`;
    return `${cats.length ? `<p class="mini" style="margin:10px 6px 4px">Em hiểu là: ${cats.map(x => CAT[x] ? CAT[x].e + ' ' + CAT[x].n : '').join(', ')}</p>` : ''}
      ${res.map((r, i) => { const m = M(r.c.mascot); return `<div class="advc ${i === 0 && r.score > -1e8 ? 'best' : ''}" style="background:${m.card}">
        <div class="advh">${mas(m.id)}<div class="grow"><div class="t1">${i === 0 && r.score > -1e8 ? '<span class="pill ok" style="font-size:14px">Nên dùng</span><br>' : ''}${esc(cardLabel(r.c))}</div>
        <div class="advv">${amount > 0 ? (r.value > 0 ? `≈ ${vnd(r.value)}` : '0đ ưu đãi') : r.best && r.best.capLeft > 0 && r.rate ? `${String(r.rate).replace('.', ',')}%` : r.best && r.best.capLeft > 0 && benLevel(r.best.b) ? benLevel(r.best.b) : '—'}</div></div></div>
        <ul class="advl">${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}${r.warns.map(n => `<li class="w">⚠️ ${esc(n)}</li>`).join('')}</ul></div>`; }).join('')}
      <p class="mini" style="margin:8px 6px">Số tiền ưu đãi là ước tính theo ưu đãi đã nhập và giao dịch đã ghi trong kỳ. Ưu đãi ngân hàng hay đổi, nhớ cập nhật trong trang Ưu đãi của từng thẻ.</p>`;
  };
  const draw = () => `${shead('Nên quẹt thẻ nào?')}
    <label class="f" for="a-q">Định mua gì, ở đâu?</label>
    <input class="in" id="a-q" placeholder="Mua đồ trên Shopee" value="${esc(adv.q)}" autocomplete="off">
    <div class="chips" style="margin-top:8px">${QUICK.map(q => `<button type="button" class="chip txt" data-act="advQ" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <label class="f" for="a-amt">Số tiền (không bắt buộc)</label>
    <input class="in" id="a-amt" inputmode="decimal" data-money="h-aamt" placeholder="2tr" value="${esc(adv.amt)}"><p class="hint" id="h-aamt"></p>
    <div id="advRes">${results()}</div>`;
  openSheet(draw(), () => { const r = $('#advRes'); if (r) r.innerHTML = results(); });
  advisorSheet.update = () => { const r = $('#advRes'); if (r) r.innerHTML = results(); };
  moneyHints();
}

/* ================= NHẬP TỪ ẢNH CHỤP MÀN HÌNH ================= */
let ocr = { card: null, rows: null, busy: false, msg: '' };
const guessCat = r => { if (r.type !== 'chi') return ''; if (r.cat) return r.cat; const c = detectCats(r.note); return c.includes('online') ? 'online' : c[0] || 'khac'; };
function ocrSheet() {
  const cs = cards(); if (!cs.length) { toast('Thêm thẻ trước nhé'); return cardForm(); }
  if (!ocr.card || !cardById(ocr.card)) ocr.card = UI.card !== 'all' && cardById(UI.card) ? UI.card : cs[0].id;
  const draw = () => {
    const ex = txs().filter(t => t.card === ocr.card), rows = ocr.rows || [];
    rows.forEach(r => { r.dup = ex.some(x => sameTx(x, Object.assign({ card: ocr.card }, r))); if (r.on == null) r.on = !r.dup; });
    const n = rows.filter(r => r.on).length;
    return `${shead('Nhập từ ảnh chụp')}
    <p class="sub">Chụp màn hình lịch sử giao dịch thẻ trong app ngân hàng rồi chọn ảnh ở đây. Ảnh được đọc ngay trên điện thoại, không gửi đi đâu.</p>
    <label class="f">Vào thẻ</label>
    <div class="chips">${cs.map(c => `<button type="button" class="chip ${ocr.card === c.id ? 'on' : ''}" data-act="ocrCard" data-id="${esc(c.id)}">${mas(c.mascot)}${esc(cardLabel(c))}</button>`).join('')}</div>
    <label class="btn block" style="margin-top:8px;cursor:pointer">📷 ${rows.length ? 'Chọn thêm ảnh' : 'Chọn ảnh chụp màn hình'}<input type="file" accept="image/*" multiple id="ocr-file" hidden></label>
    <p class="hint" id="ocr-msg">${esc(ocr.msg)}</p>
    ${rows.length ? `<div class="sec-h" style="margin-top:12px"><h3>Đọc được ${rows.length} giao dịch</h3><button class="btn sm ghost" data-act="ocrClear">Xoá hết</button></div>
      <p class="mini" style="margin:0 4px 6px">Kiểm tra lại, sửa nếu sai, bỏ tick dòng không muốn nhập.</p>
      ${rows.map((r, i) => `<div class="ocrrow ${r.on ? '' : 'off'}">
        <div class="ocrtop"><input type="checkbox" ${r.on ? 'checked' : ''} data-act="ocrTick" data-i="${i}" aria-label="Chọn dòng này">
          <input class="in" data-o="note" data-i="${i}" value="${esc(r.note)}">
          <select class="in" data-o="type" data-i="${i}">${Object.keys(TYPES).map(k => `<option value="${k}" ${r.type === k ? 'selected' : ''}>${TYPES[k]}</option>`).join('')}</select></div>
        <div class="ocrbot"><input class="in" type="date" data-o="date" data-i="${i}" value="${esc(r.date)}"><input class="in" inputmode="decimal" data-money="" data-o="amount" data-i="${i}" value="${esc(moneyIn(r.amount))}"></div>
        <div class="mini" style="margin:4px 2px 0">${r.type === 'chi' ? `${(CAT[r.cat] || CAT.khac).e} ${(CAT[r.cat] || CAT.khac).n}` : TYPE_EMOJI[r.type] + ' ' + TYPES[r.type]}${r.mcc ? ' · MCC ' + esc(r.mcc) : ''}${r.dup ? ' · <b style="color:var(--warn)">đã có trong app</b>' : ''}${r.guessDate ? ' · <b style="color:var(--warn)">kiểm tra lại ngày</b>' : ''}</div></div>`).join('')}
      <button class="btn block" style="margin-top:12px" data-act="ocrSave" ${n ? '' : 'disabled'}>Nhập ${n} giao dịch vào ${esc(cardLabel(cardById(ocr.card)))}</button>` : ''}`;
  };
  openSheet(draw(), () => setSheet(draw()));
  ocrSheet.draw = () => setSheet(draw());
}
async function ocrRun(files) {
  if (!files || !files.length || ocr.busy) return;
  if (!window.THEXINH_OCR) return toast('Thiếu file ocr.js');
  ocr.busy = true; const msg = t => { ocr.msg = t; const e = $('#ocr-msg'); if (e) e.textContent = t; };
  msg('Đang chuẩn bị bộ đọc chữ… (lần đầu cần mạng, khoảng 3MB)');
  try {
    const rows = await window.THEXINH_OCR.readScreenshots([...files], p => {
      if (p.stage === 'load' && /load|init/i.test(p.status || '')) msg(`Đang tải bộ đọc chữ… ${Math.round((p.p || 0) * 100)}%`);
      if (p.stage === 'read') msg(`Đang đọc ảnh ${p.i + 1}/${p.n}…`);
    });
    rows.forEach(r => { r.cat = guessCat(r); });
    ocr.rows = (ocr.rows || []).concat(rows);
    msg(rows.length ? `Xong! Đọc được ${rows.length} giao dịch.` : 'Chưa đọc được giao dịch nào. Thử ảnh rõ hơn, chụp đúng màn hình lịch sử giao dịch nhé.');
  } catch (e) { msg('Lỗi: ' + ((e && e.message) || e)); }
  ocr.busy = false; if (ocrSheet.draw) ocrSheet.draw();
}

/* ================= NHẮC TRÊN LỊCH (.ics) ================= */
function icsFor(c) {
  const st = cardState(c), due = st.remain > 0 && st.left >= 0 ? st.due : st.nextDue, d = due.replace(/-/g, ''), r = c.remind != null && c.remind !== '' ? +c.remind : settings().remind;
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const alarm = trig => `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Sắp đến hạn trả thẻ\r\nTRIGGER:${trig}\r\nEND:VALARM\r\n`;
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//The Xinh//VI\r\nCALSCALE:GREGORIAN\r\nBEGIN:VEVENT\r\nUID:${c.id.replace(/[^a-z0-9]/gi, '')}-due@thexinh\r\nDTSTAMP:${now}\r\nDTSTART:${d}T090000\r\nDURATION:PT30M\r\nRRULE:FREQ=MONTHLY;BYMONTHDAY=${+c.dueDay}\r\nSUMMARY:Trả thẻ ${cardLabel(c)}\r\nDESCRIPTION:Mở app Quản lý thẻ để xem số tiền cần trả.\r\n${r > 0 ? alarm(`-P${r}D`) : ''}${alarm('-P1D')}END:VEVENT\r\nEND:VCALENDAR\r\n`;
}

/* ================= CÀI ĐẶT & TÀI KHOẢN ================= */
function settingsSheet() {
  navAs('settings', settingsSheet);
  const st = settings();
  const draw = () => `${shead('Cài đặt')}
    <div class="box" style="margin-top:4px">
      <h3>Tài khoản & đồng bộ</h3>
      ${!sb ? '<p class="sub">Không tải được phần đồng bộ, app đang lưu trên máy này.</p>' : !session ? `<p class="sub" style="margin:4px 0 10px">Đăng nhập bằng email để dữ liệu được sao lưu và dùng trên nhiều máy.</p><button class="btn block" data-act="login">Đăng nhập bằng email</button>` : `
        <p class="sub">Đang đăng nhập: <b>${esc(session.user.email)}</b></p>
        ${S.groupId ? `<p class="sub">Ví: <b>${esc(S.groupName || 'Ví thẻ của tôi')}</b> · mã mời <b style="letter-spacing:2px">${esc(S.invite || '…')}</b></p>` : ''}
        <div class="btns"><button class="btn sm sec" data-act="syncNow">Đồng bộ ngay</button><button class="btn sm sec" data-act="members">Dùng chung</button><button class="btn sm ghost" data-act="logout">Đăng xuất</button></div>
        ${!isStandalone ? `<button class="btn soft block" style="margin-top:10px" data-act="handoff">Chuyển đăng nhập sang app Quản lý thẻ</button>` : ''}
        ${syncErr ? `<p class="mini" style="color:var(--bad)">Lỗi gần nhất: ${esc(syncErr)}</p>` : ''}`}
    </div>
    ${session && S.groupId ? `<div class="box"><h3>🔒 Khoá dữ liệu bằng mật mã</h3><p class="sub" style="margin:4px 0 8px">${CRYPT.locked ? 'Ví đang khoá, cần nhập mật mã.' : CRYPT.meta ? 'Đang bật: dữ liệu trên mạng đã được mã hoá.' : CRYPT.checked ? 'Đang tắt: người quản trị Supabase đọc được dữ liệu.' : 'Đang kiểm tra…'}</p>
      <button class="btn sec block" data-act="${CRYPT.locked ? 'unlockOpen' : 'cryptoOpen'}">${CRYPT.locked ? 'Nhập mật mã' : CRYPT.meta ? 'Quản lý khoá' : 'Bật khoá'}</button></div>` : ''}
    ${session && S.groupId ? `<div class="box"><h3>📊 Google Sheet</h3><p class="sub" style="margin:4px 0 8px">File Google Sheet tự lấy giao dịch từ app mỗi ngày, mỗi kỳ sao kê một sheet.</p>
      <button class="btn sec block" data-act="gsheet">Cài đặt Google Sheet</button></div>` : ''}
    <div class="box"><h3>Nhắc hạn</h3><label class="f" for="s-remind" style="margin-top:6px">Mặc định nhắc trước (ngày)</label>
      <div class="two"><input class="in" id="s-remind" type="number" inputmode="numeric" min="0" max="20" value="${esc(st.remind)}"><button class="btn sec" data-act="saveRemind">Lưu</button></div>
      <p class="mini">Thẻ sắp đến hạn hiện cảnh báo trên Tổng quan. Muốn điện thoại tự báo: mở thẻ → “Nhắc hạn trên lịch điện thoại”.</p></div>
    <div class="box"><h3>Kho linh vật</h3><p class="sub" style="margin-bottom:8px">Chọn linh vật đại diện app (góc trên).</p><div class="grid5">${MS.list.map(m => `<button type="button" class="mpick ${m.id === settings().mascot ? 'on' : ''}" data-act="appM" data-m="${m.id}"><span class="ms" style="background:${m.bg}">${MS.svgOf(m.id)}</span>${esc(m.name)}</button>`).join('')}</div></div>
    <div class="box"><h3>Sao lưu dữ liệu</h3>
      <div class="btns"><button class="btn sec" data-act="export">Xuất file JSON</button><label class="btn sec" style="cursor:pointer">Nhập file JSON<input type="file" accept="application/json,.json" id="f-import" hidden></label></div>
      <button class="btn sec block" style="margin-top:10px" data-act="paste">${ico('i-paste')} Dán danh sách giao dịch</button></div>
    <div class="box"><h3>Cài app lên màn hình chính</h3>
      <p class="mini"><b>iPhone (Safari):</b> bấm nút Chia sẻ ⬆️ → “Thêm vào MH chính”.<br><b>Android (Chrome):</b> bấm ⋮ → “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.</p></div>
    <p class="mini" style="text-align:center">Quản lý thẻ · phiên bản ${esc(CFG.version || '1.0.0')}</p>`;
  openSheet(draw(), () => setSheet(draw()));
}
/* ================= GOOGLE SHEET: chìa khoá chỉ-xem ================= */
let gsTok = null;
async function gsheetSheet(fresh) {
  if (!session || !S.groupId) return toast('Đăng nhập trước nhé');
  const draw = (st) => `${shead('Google Sheet')}
    <p class="sub">Sheet dùng một <b>chìa khoá chỉ-xem</b> để tự lấy thẻ, giao dịch, sao kê của ví này theo giờ cố định. Chìa không sửa hay xoá được gì.</p>
    <div class="box"><h3>Ai chi</h3><p class="mini" style="margin:2px 0 8px">Tên những người/quỹ muốn tách riêng, cách nhau dấu phẩy. Khi thêm chi tiêu, chọn ở ô "Ai chi" (mặc định "Chung"). Mục "🍲 Hũ tiền ăn" luôn có sẵn.</p>
      <div class="two"><input class="in" id="g-who" placeholder="TA, Long, Quỹ khối" value="${esc(whoList().join(', '))}"><button class="btn sec" data-act="gWho">Lưu</button></div></div>
    <div class="box"><h3>Chìa khoá</h3>
      ${CRYPT.meta ? `<p class="sub" style="color:var(--bad)">Ví đang bật khoá mật mã nên Google Sheet không đọc được. Tắt khoá mật mã nếu muốn dùng Sheet.</p>` :
        st === null ? '<p class="sub">Đang tải…</p>' : st.err ? `<p class="sub" style="color:var(--bad)">${esc(st.err)}</p>` :
        `${gsTok ? `<p class="sub"><b>Chìa mới</b> (chỉ hiện 1 lần, copy ngay):</p><div class="box" style="word-break:break-all;font-size:13px;margin:6px 0"><b>${esc(gsTok)}</b></div>
          <button class="btn block" data-act="gCopy">Copy chìa khoá</button>` : ''}
        <p class="sub" style="margin-top:8px">${st.row ? `Đã tạo ${fmt(dkey(new Date(st.row.created_at)))}${st.row.last_used_at ? ` · Sheet lấy lần gần nhất ${fmt(dkey(new Date(st.row.last_used_at)))} ${new Date(st.row.last_used_at).toTimeString().slice(0, 5)}` : ' · Sheet chưa lấy lần nào'}` : 'Chưa có chìa khoá.'}</p>
        <div class="btns"><button class="btn sec" data-act="gNew">${st.row ? 'Tạo chìa mới' : 'Tạo chìa khoá'}</button>${st.row ? '<button class="btn ghost" data-act="gRevoke">Thu hồi</button>' : ''}</div>
        <p class="mini">Tạo chìa mới thì chìa cũ ngừng dùng được. Ai có chìa này đọc được giao dịch của ví, nên chỉ dán vào file Sheet của mình.</p>`}</div>`;
  if (!fresh) gsTok = null;
  openSheet(draw(null));
  let st;
  try { const { data, error } = await sb.from('thexinh_export_tokens').select('created_at,last_used_at').eq('group_id', S.groupId).maybeSingle(); if (error) throw error; st = { row: data }; }
  catch (e) { st = { err: /does not exist|schema cache/i.test(e.message || '') ? 'Chưa chạy đoạn SQL supabase-sheet.sql trên Supabase.' : 'Chưa tải được: ' + viErr(e) }; }
  setSheet(draw(st));
}
let loginEmail = '';
function loginSheet(step) {
  if (step === 'code') openSheet(`${shead('Mở email để đăng nhập')}
    ${loginEmail ? `<p class="sub">Em đã gửi email tới <b>${esc(loginEmail)}</b>.</p>` : ''}
    <ol class="steps"><li>Mở email <b>mới nhất</b> “Your sign-in link”.</li><li><b>Bấm vào</b> chữ <b>Sign in</b>. Trang web sẽ hiện một <b>mã</b>, bấm <b>Copy mã</b>.</li><li>Quay lại app này, dán mã vào ô dưới rồi bấm Xác nhận.</li></ol>
    <input class="in" id="f-code" autocomplete="one-time-code" placeholder="Dán mã vào đây">
    <button class="btn block" style="margin-top:12px" data-act="verifyCode">Xác nhận</button>
    <button class="btn ghost block" data-act="login">Gửi lại / đổi email</button>`);
  else openSheet(`${shead('Đăng nhập')}
    <p class="sub">Không cần mật khẩu. Nhập email, em gửi link đăng nhập vào hộp thư.</p>
    <input class="in" id="f-email" type="email" inputmode="email" autocomplete="email" placeholder="ten@gmail.com" value="${esc(loginEmail)}" style="margin-top:12px">
    <button class="btn block" style="margin-top:12px" data-act="sendCode">Gửi email đăng nhập</button>
    <button class="btn ghost block" style="margin-top:8px" data-act="haveCode">Đã có mã từ email? Dán vào đây</button>`);
}
async function membersSheet() {
  if (!S.groupId) return toast('Đăng nhập trước nhé');
  openSheet(`${shead('Dùng chung ví')}<p class="sub">Đang tải…</p>`);
  let mem = [], inv = [];
  try {
    const r1 = await sb.from('thexinh_members').select('email,role').eq('group_id', S.groupId); mem = r1.data || [];
    const r2 = await sb.from('thexinh_invites').select('email').eq('group_id', S.groupId); inv = r2.data || [];
  } catch (e) {}
  setSheet(`${shead('Dùng chung ví')}
    <p class="sub">Người được mời sẽ thấy toàn bộ thẻ và giao dịch trong ví này.</p>
    <div class="box"><ul class="rows">${mem.map(m => `<li class="row"><span class="dot" style="background:var(--pinkL)">${MS.svgOf(m.role === 'owner' ? 'heo' : 'meo')}</span><span class="grow t1">${esc(m.email || 'Thành viên')}</span>${m.role === 'owner' ? '<span class="pill">Chủ ví</span>' : ''}</li>`).join('')}${inv.map(m => `<li class="row"><span class="dot">✉️</span><span class="grow">${esc(m.email)}</span><span class="pill warn">Đã mời</span></li>`).join('')}</ul></div>
    <label class="f" for="f-inv">Mời bằng email</label>
    <div class="two"><input class="in" id="f-inv" type="email" placeholder="email@gmail.com"><button class="btn" data-act="invite">Mời</button></div>
    <p class="mini">Họ chỉ cần mở app và đăng nhập bằng đúng email này. Hoặc gửi mã mời <b>${esc(S.invite || '')}</b>.</p>
    <div class="btns"><button class="btn sec sm" data-act="copyInvite">Copy lời mời</button></div>
    <div class="hr"></div><h3>Có mã mời của người khác?</h3>
    <div class="two" style="margin-top:8px"><input class="in" id="f-gcode" placeholder="A1B2C3D4E5" style="text-transform:uppercase"><button class="btn sec" data-act="joinGroup">Vào ví</button></div>
    <p class="mini">Vào ví khác thì dữ liệu ví hiện tại trên máy này sẽ được thay bằng ví mới.</p>`);
}

/* ================= SỰ KIỆN ================= */
let delArmed = 0;
const armed = msg => { if (Date.now() - delArmed < 4000) { delArmed = 0; return true; } delArmed = Date.now(); toast(msg); return false; };
const A = {
  close: closeSheet,
  settings: settingsSheet,
  addCard: () => cardForm(),
  editCard: d => cardForm(d.id),
  card: d => cardSheet(d.id),
  bankOpen: () => { const p = $('#bankpanel'); p.hidden = !p.hidden; if (!p.hidden) { $('#bank-q').value = ''; $('#banklist').innerHTML = bankList(''); setTimeout(() => $('#bank-q').focus(), 50); } },
  pickBank: d => {
    cardF.bankId = d.id; const b = BANKID[d.id], inp = $('#c-bank');
    if (b) { inp.type = 'hidden'; inp.value = b.n; } else { inp.type = 'text'; inp.placeholder = 'Tên ngân hàng / công ty tài chính'; inp.style.marginTop = '8px'; if (BANKID[inp.value] || BANKS.some(x => x.n === inp.value)) inp.value = ''; setTimeout(() => inp.focus(), 50); }
    $('#bankbtn').innerHTML = bankBtn(); $('#bankpanel').hidden = true;
  },
  pickM: d => { cardF.mascot = d.m; $('#mgrid').innerHTML = mpicker(d.m); },
  saveCard: () => {
    const g = s => $(s).value.trim();
    const last4 = g('#c-last4'), limit = parseMoney(g('#c-limit')), stmtDay = +g('#c-stmt'), dueDay = +g('#c-due'), remind = g('#c-remind');
    if (!g('#c-name') && !g('#c-bank')) return toast('Nhập tên thẻ hoặc ngân hàng nhé');
    if (last4 && !/^\d{4}$/.test(last4)) return toast('Chỉ nhập đúng 4 số cuối');
    if (!(limit > 0)) return toast('Nhập hạn mức thẻ nhé');
    if (!(stmtDay >= 1 && stmtDay <= 31) || !(dueDay >= 1 && dueDay <= 31)) return toast('Ngày sao kê và hạn trả là số từ 1 đến 31');
    const old = cardF.id ? cardById(cardF.id) : null;
    const data = { name: g('#c-name'), bank: g('#c-bank'), last4, limit, stmtDay, dueDay, remind: remind === '' ? null : Math.max(0, +remind || 0), mascot: cardF.mascot, order: old ? old.order : Date.now() };
    data.bankId = BANKID[cardF.bankId] ? cardF.bankId : '';
    const nid = cardF.id || 'c:' + uid();
    put(nid, 'card', Object.assign({}, old ? S.docs[cardF.id].data : {}, data)); closeSheet(); rerender();
    if (old) toast('Đã lưu thẻ'); else benefitSheet(nid, true);
  },
  delCard: d => {
    const n = txs().filter(t => t.card === d.id).length;
    if (!armed(n ? `Thẻ có ${n} giao dịch sẽ bị xoá cùng. Bấm lần nữa để xoá` : 'Bấm lần nữa để xoá thẻ')) return;
    const c = S.docs[d.id], tx = txs().filter(t => t.card === d.id).map(t => [t.id, S.docs[t.id].data]);
    const sts = stmtsOf(d.id).map(x => [x.id, S.docs[x.id].data]), bals = docsOf('bal').filter(x => x.data.card === d.id).map(x => [x.id, x.data]);
    bals.forEach(([id]) => remove(id));
    remove(d.id); tx.forEach(([id]) => remove(id)); sts.forEach(([id]) => remove(id)); closeSheet(); rerender();
    toast('Đã xoá thẻ', () => { put(d.id, 'card', c.data); tx.forEach(([id, dt]) => put(id, 'tx', dt)); sts.forEach(([id, dt]) => put(id, 'stmt', dt)); rerender(); });
  },
  addTx: d => txForm(null, d && d.card ? { card: d.card } : null),
  editTx: d => txForm(d.id),
  pay: d => payForm(d.id),
  stmtNew: d => stmtForm(d.id, null, d.close ? { close: d.close, due: d.due } : null),
  balNew: d => balForm(d.id),
  balSave: () => {
    const lim = parseMoney($('#b-lim').value), debt = parseMoney($('#b-debt').value), hold = parseMoney($('#b-hold').value), date = $('#b-date').value || today();
    if (isNaN(debt) || debt < 0) return toast('Nhập dư nợ hiện tại nhé');
    if (!(lim > 0)) return toast('Nhập hạn mức nhé');
    const c = cardById(balF.cid); if (+c.limit !== lim) put(balF.cid, 'card', Object.assign({}, S.docs[balF.cid].data, { limit: lim }));
    const old = balOf(balF.cid);
    put(old ? old.id : 'b:' + uid(), 'bal', { card: balF.cid, debt, hold: hold > 0 ? hold : 0, date, at: Date.now() });
    rerender(); cardSheet(balF.cid);
    const ck = snCheck(cardById(balF.cid), balOf(balF.cid)); toast(ck && Math.abs(ck.diff) >= 1 ? `Đã lưu. Lệch ${vnd(Math.abs(ck.diff))} so với app, xem ô đối soát` : 'Đã lưu, khớp với app ✓');
  },
  balDel: () => { const x = balOf(balF.cid); if (x) remove(x.id); rerender(); cardSheet(balF.cid); toast('Đã chuyển về để app tự tính'); },
  stmtEdit: d => { const x = S.docs[d.id]; if (x) stmtForm(x.data.card, d.id); },
  stmtSave: () => {
    const close = $('#s-close').value, due = $('#s-due').value, bal = parseMoney($('#s-bal').value), min = parseMoney($('#s-min').value);
    if (!close || !due) return toast('Nhập ngày chốt và hạn thanh toán nhé');
    if (due <= close) return toast('Hạn thanh toán phải sau ngày chốt sao kê');
    if (isNaN(bal) || bal < 0) return toast('Nhập dư nợ cuối kỳ nhé (số dương)');
    const c = cardById(stF.cid);
    const tot = parseMoney($('#s-tot').value);
    if (tot > 0 && tot < bal) return toast('Tổng dư nợ phải lớn hơn hoặc bằng số phải trả kỳ này');
    put(stF.sid || 's:' + uid(), 'stmt', { card: stF.cid, closeDate: close, dueDate: due, balance: bal, total: tot > 0 ? tot : 0, minDue: min > 0 ? min : 0 });
    if ($('#s-sync').checked) { const sd = pkey(close).getDate(), dd = pkey(due).getDate(); if (+c.stmtDay !== sd || +c.dueDay !== dd) put(stF.cid, 'card', Object.assign({}, S.docs[stF.cid].data, { stmtDay: sd, dueDay: dd })); }
    rerender(); cardSheet(stF.cid);
    const instLeft = tot > bal ? tot - bal : 0, have = cardState(cardById(stF.cid)).L.filter(p => p.inst && p.date > close).reduce((s, p) => s + p.principal, 0);
    toast(instLeft && Math.abs(instLeft - have) > 1000 ? `Đã lưu. Còn ${vnd(instLeft)} trả góp chưa đến kỳ: thêm khoản trả góp vào app để tính đúng các tháng sau` : 'Đã lưu sao kê');
  },
  stmtDel: () => { if (!armed('Bấm lần nữa để xoá sao kê này')) return; const prev = S.docs[stF.sid].data; remove(stF.sid); rerender(); cardSheet(stF.cid); toast('Đã xoá sao kê', () => { put(stF.sid, 'stmt', prev); rerender(); }); },
  ttype: d => { txF.type = d.t; txForm.draw(); },
  tcard: d => { txF.card = d.id; txForm.draw(); },
  tcat: d => { txF.cat = d.c; txForm.draw(); },
  twho: d => { txF.who = d.w || ''; txForm.draw(); },
  tinst: () => { txF.inst = $('#t-inst').checked; txForm.draw(); },
  zeros: () => { const i = $('#t-amt'); i.value = moneyIn(String(parseMoney(i.value || '0') || '') + '000'); moneyHints(); },
  clearAmt: () => { const i = $('#t-amt'); i.value = ''; moneyHints(); i.focus(); },
  saveTx: () => {
    keepTxF(); const amount = parseMoney(txF.amtStr);
    if (!(amount > 0)) return toast('Nhập số tiền nhé');
    if (!cardById(txF.card)) return toast('Chọn thẻ nhé');
    const old = txF.id ? S.docs[txF.id].data : null;
    const t = { card: txF.card, date: txF.date || today(), amount, type: txF.type, note: (txF.note || '').trim(), cat: txF.type === 'chi' ? txF.cat : '', at: old ? old.at : Date.now() };
    if (txF.type === 'chi' && txF.cat === 'khac' && (txF.catText || '').trim()) t.catText = txF.catText.trim().slice(0, 40);
    if (txF.type === 'chi' && txF.who && whoOptions().includes(txF.who)) t.who = txF.who;
    if (txF.type === 'chi' && txF.inst) { const fee = parseMoney(txF.feeStr || '0'); t.inst = { months: +txF.months || 6, fee: isNaN(fee) ? 0 : fee }; }
    put(txF.id || 't:' + uid(), 'tx', t);
    closeSheet(); rerender(); toast(txF.id ? 'Đã lưu' : `Đã ghi ${TYPES[t.type].toLowerCase()} ${vnd(amount)}`);
  },
  delTx: d => { const prev = S.docs[d.id].data; remove(d.id); closeSheet(); rerender(); toast('Đã xoá giao dịch', () => { put(d.id, 'tx', prev); rerender(); }); },
  cardTx: d => cardTxSheet(d.id),
  ctxK: d => { ctxK[d.id] = (ctxK[d.id] || 0) + +d.d; cardTxSheet(d.id); },
  adjust: d => {
    const diff = +d.diff, c = cardById(d.id); if (!c || !diff) return;
    const tid = 't:' + uid();
    put(tid, 'tx', { card: d.id, date: d.date, amount: Math.abs(diff), type: diff > 0 ? 'phi' : 'hoan', note: 'Chênh lệch đối soát ngân hàng', cat: '', at: Date.now() });
    rerender(); toast(`Đã ghi ${vnd(Math.abs(diff))} chênh lệch`, () => { remove(tid); rerender(); });
  },
  month: d => { UI.month += +d.d; saveUI(); rerender(); },
  fcard: d => { UI.card = d.id; saveUI(); rerender(); },
  paste: pasteSheet,
  ocr: () => ocrSheet(),
  ocrCard: d => { ocr.card = d.id; ocr.rows && ocr.rows.forEach(r => { r.on = null; }); ocrSheet.draw(); },
  ocrClear: () => { ocr.rows = null; ocr.msg = ''; ocrSheet.draw(); },
  ocrTick: (d, el) => { ocr.rows[+d.i].on = el.checked; ocrSheet.draw(); },
  ocrSave: () => {
    const sel = (ocr.rows || []).filter(r => r.on && r.amount > 0 && r.date); if (!sel.length) return;
    sel.forEach((r, k) => { const t = { card: ocr.card, date: r.date, amount: r.amount, type: r.type, note: r.note, cat: r.type === 'chi' ? (r.cat || 'khac') : '', at: Date.now() + k }; if (r.mcc) t.mcc = r.mcc; put('t:' + uid(), 'tx', t); });
    const c = cardById(ocr.card); ocr.rows = null; ocr.msg = ''; closeSheet();
    UI.tab = 'tx'; UI.card = c.id; UI.month = ymOf(sel[0].date); saveUI(); render(); toast(`Đã nhập ${sel.length} giao dịch vào ${cardLabel(c)}`);
  },
  pcard: d => { pasteCard = d.id; sheetRefresh(); },
  pasteSave: () => {
    const text = $('#p-text').value, r = parseLines(text);
    if (!r.ok.length) return toast('Chưa đọc được dòng nào, xem lại mẫu nhé');
    const res = importRows(r.ok, pasteCard); pasteSheet.text = ''; closeSheet();
    const c = cardById(pasteCard); UI.tab = 'tx'; UI.card = pasteCard; if (r.ok[0]) UI.month = ymOf(r.ok[0].date); saveUI(); render();
    toast(`Đã nhập ${res.n} giao dịch vào ${cardLabel(c)}${res.dup ? `, bỏ qua ${res.dup} trùng` : ''}${r.bad.length ? `, ${r.bad.length} dòng lỗi` : ''}`);
  },
  ics: d => {
    const c = cardById(d.id), txt = icsFor(c), name = `nhac-tra-the-${(c.last4 || 'the')}.ics`;
    if (isIOS) { location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(txt); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('Mở file vừa tải để thêm vào Lịch');
  },
  saveRemind: () => { setSettings({ remind: Math.max(0, +$('#s-remind').value || 0) }); toast('Đã lưu'); rerender(); },
  appM: d => { setSettings({ mascot: d.m }); render(); },
  export: () => { const blob = new Blob([JSON.stringify({ app: 'thexinh', version: 1, exportedAt: new Date().toISOString(), docs: S.docs }, null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `the-xinh-${today()}.json`; document.body.appendChild(a); a.click(); a.remove(); toast('Đã xuất file sao lưu'); },
  login: () => loginSheet(),
  sendCode: async () => {
    const email = $('#f-email').value.trim(); if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Email chưa đúng');
    loginEmail = email; const btn = document.querySelector('[data-act="sendCode"]'); btn.disabled = true; btn.textContent = 'Đang gửi…';
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
    if (error) { btn.disabled = false; btn.textContent = 'Gửi email đăng nhập'; return toast(viErr(error)); }
    loginSheet('code');
  },
  verifyCode: async () => {
    const raw = $('#f-code').value.trim(); if (!raw) return;
    let txt = raw; for (let k = 0; k < 4; k++) { try { const d = decodeURIComponent(txt); if (d === txt) break; txt = d; } catch (e) { break; } }
    let res;
    const m = txt.match(/[?&#]token=([^&#\s]+)/), rt = txt.match(/refresh_token=([^&#\s]+)/);
    if (rt) res = await sb.auth.refreshSession({ refresh_token: rt[1] });
    else if (m) { const t = (txt.match(/[?&#]type=([a-z_]+)/) || [])[1]; res = await sb.auth.verifyOtp({ token_hash: m[1], type: ['magiclink', 'signup', 'invite', 'email'].includes(t) ? t : 'email' }); }
    else if (/^\d{6,10}$/.test(raw.replace(/\s/g, ''))) res = await sb.auth.verifyOtp({ email: loginEmail, token: raw.replace(/\s/g, ''), type: 'email' });
    else res = await sb.auth.refreshSession({ refresh_token: raw.replace(/\s/g, '') });
    if (res.error) return toast(/refresh|token/i.test(res.error.message || '') ? 'Mã không đúng hoặc đã dùng rồi. Gửi lại link mới nhé.' : viErr(res.error));
    session = res.data.session || session; closeSheet(); toast('Đăng nhập thành công!'); afterLogin();
  },
  haveCode: () => loginSheet('code'),
  handoff: async () => {
    const { data } = await sb.auth.getSession(); const rt = data.session && data.session.refresh_token;
    if (!rt) return toast('Trang này chưa đăng nhập');
    try { sb.auth.stopAutoRefresh(); } catch (e) {}
    try { Object.keys(localStorage).filter(k => /thexinh-auth/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    session = null; S.groupId = null; S.groupName = null; S.invite = null; S.lastPull = null; save(); setSync();
    pendingTransfer = { rt }; transferSheet();
  },
  copyTransfer: async () => { const v = $('#f-transfer').value; try { await navigator.clipboard.writeText(v); toast('Đã copy mã, mở app Quản lý thẻ để dán nhé'); } catch (e) { const i = $('#f-transfer'); i.focus(); i.select(); toast('Giữ tay vào mã để copy'); } },
  logout: async () => {
    if (S.queue.length) { await sync(); if (S.queue.length && !armed(`Còn ${S.queue.length} thay đổi chưa lên mạng, đăng xuất sẽ mất. Bấm lần nữa để vẫn đăng xuất`)) return; }
    await sb.auth.signOut(); session = null; forgetKeys(); S = blankState(); save(); closeSheet(); render();
    toast('Đã đăng xuất và xoá dữ liệu trên máy này. Đăng nhập lại là có lại từ mạng.');
  },
  joinGroup: async () => { const code = $('#f-gcode').value.trim(); if (!code) return; if (!armed('Dữ liệu ví hiện tại trên máy sẽ được thay. Bấm lần nữa để vào ví')) return; const { data, error } = await sb.rpc('thexinh_join_group', { p_code: code }); if (error) return toast(viErr(error)); closeSheet(); useGroup(data, false); toast('Đã vào ' + data.name); },
  copyInvite: async () => { const t = `Vào app Quản lý thẻ: ${location.origin + location.pathname}\nĐăng nhập bằng email rồi vào Cài đặt → Dùng chung → nhập mã mời: ${S.invite}`; try { await navigator.clipboard.writeText(t); toast('Đã copy lời mời'); } catch (e) { toast('Mã mời: ' + S.invite); } },
  members: membersSheet,
  gsheet: () => gsheetSheet(),
  gWho: () => { const list = [...new Set($('#g-who').value.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))].slice(0, 8); setSettings({ who: list }); toast(list.length ? 'Đã lưu: ' + list.join(', ') : 'Đã tắt "Ai chi"'); gsheetSheet(true); },
  gNew: async () => {
    if (CRYPT.meta) return toast('Ví đang khoá mật mã');
    if (document.querySelector('[data-act="gRevoke"]') && !armed('Chìa cũ sẽ ngừng dùng được. Bấm lần nữa để tạo chìa mới')) return;
    const { data, error } = await sb.rpc('thexinh_create_export_token', { p_group: S.groupId });
    if (error) return toast(viErr(error));
    gsTok = data; gsheetSheet(true);
  },
  gCopy: async () => { try { await navigator.clipboard.writeText(gsTok); toast('Đã copy chìa khoá'); } catch (e) { toast('Bấm giữ vào chìa để copy'); } },
  gRevoke: async () => { if (!armed('Sheet sẽ không lấy được dữ liệu nữa. Bấm lần nữa để thu hồi')) return; const { error } = await sb.from('thexinh_export_tokens').delete().eq('group_id', S.groupId); if (error) return toast(viErr(error)); gsTok = null; toast('Đã thu hồi chìa khoá'); gsheetSheet(); },
  invite: async () => { const e = $('#f-inv').value.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(e)) return toast('Email chưa đúng'); const { error } = await sb.from('thexinh_invites').upsert({ group_id: S.groupId, email: e }); if (error) return toast(viErr(error)); toast('Đã mời ' + e); membersSheet(); },
  syncNow: () => { sync(); toast('Đang đồng bộ…'); },
  unlockOpen: () => unlockSheet(),
  cryptoOpen: () => cryptoSheet(),
  unlock: async () => {
    const pass = $('#f-pass').value; if (!pass || !CRYPT.meta) return;
    const btn = document.querySelector('[data-act="unlock"]'); btn.disabled = true; btn.textContent = 'Đang mở…';
    const k = await deriveKey(pass, CRYPT.meta.salt, CRYPT.meta.iter);
    if (!(await keyOk(k, CRYPT.meta))) { btn.disabled = false; btn.textContent = 'Mở ví'; return toast('Mật mã chưa đúng'); }
    CRYPT.key = k; CRYPT.locked = false; if ($('#f-remember').checked) await saveKey(k);
    S.lastPull = null; save(); closeSheet(); toast('Đã mở ví 🔓'); sync();
  },
  cryptoOn: async () => {
    const p1 = $('#f-np1').value, p2 = $('#f-np2').value;
    if (p1.length < 8) return toast('Mật mã cần ít nhất 8 ký tự');
    if (p1 !== p2) return toast('Hai lần nhập chưa giống nhau');
    if (!$('#f-agree').checked) return toast('Tick ô "Tôi hiểu…" trước nhé');
    if (!navigator.onLine) return toast('Cần có mạng để bật khoá');
    const btn = document.querySelector('[data-act="cryptoOn"]'); btn.disabled = true; btn.textContent = 'Đang khoá dữ liệu…';
    try {
      await sync(); if (CRYPT.meta) { closeSheet(); return toast('Ví này đã được khoá rồi'); }
      const salt = b64(crypto.getRandomValues(new Uint8Array(16))), iter = 250000, k = await deriveKey(p1, salt, iter);
      const meta = { v: 1, salt, iter, check: await encObj(k, 'thexinh-ok') };
      const { error } = await sb.from('thexinh_docs').upsert({ group_id: S.groupId, id: META_ID, kind: 'crypto', data: meta, deleted: false }, { onConflict: 'group_id,id' }); if (error) throw error;
      CRYPT.key = k; CRYPT.meta = meta; CRYPT.locked = false; await saveKey(k);
      S.queue = Object.keys(S.docs); save(); await sync();
      closeSheet(); toast('Đã bật khoá 🔒 Dữ liệu trên mạng đã được mã hoá');
    } catch (e) { btn.disabled = false; btn.textContent = 'Bật khoá'; toast('Chưa bật được: ' + viErr(e)); }
  },
  cryptoOff: async () => {
    if (!armed('Tắt khoá thì dữ liệu lên mạng ở dạng đọc được. Bấm lần nữa để tắt')) return;
    try {
      if (CRYPT.locked) return toast('Mở ví bằng mật mã trước đã');
      const { error } = await sb.from('thexinh_docs').upsert({ group_id: S.groupId, id: META_ID, kind: 'crypto', data: {}, deleted: true }, { onConflict: 'group_id,id' }); if (error) throw error;
      CRYPT.meta = null; S.queue = Object.keys(S.docs); save(); await sync(); try { localStorage.removeItem(keyLS()); } catch (e) {}
      closeSheet(); toast('Đã tắt khoá');
    } catch (e) { toast('Chưa tắt được: ' + viErr(e)); }
  },
  advisor: () => advisorSheet(),
  advQ: d => { adv.q = d.q; const i = $('#a-q'); if (i) i.value = d.q; advisorSheet.update(); },
  benefits: d => benefitSheet(d.id),
  addBen: d => benForm(d.card),
  editBen: d => benForm(d.card, d.id),
  backBen: () => benefitSheet(benF.cid),
  bkind: d => { benF.kind = d.k; benForm.redraw(); },
  bcat: d => { const i = benF.cats.indexOf(d.c); if (i >= 0) benF.cats.splice(i, 1); else benF.cats.push(d.c); benForm.redraw(); },
  saveBen: () => {
    benForm.keep(); const c = cardById(benF.cid); if (!c) return;
    const lv = parseLevel(benF.level), cap = parseMoney(benF.cap), min = parseMoney(benF.min), cmin = parseMoney(benF.cmin);
    if (['hoan', 'giam', 'diem'].includes(benF.kind) && !lv.rate && !lv.fixed) return toast('Nhập mức ưu đãi, ví dụ 10% hoặc 50k');
    const b = { id: benF.bid || 'b' + uid(), title: (benF.title || '').trim() || BK[benF.kind].n, kind: benF.kind, kw: (benF.kw || '').trim(), cats: benF.cats.slice(), rate: lv.rate || 0, fixed: lv.fixed || 0, cap: cap > 0 ? cap : 0, min: min > 0 ? min : 0, cycleMin: cmin > 0 ? cmin : 0, to: benF.to || '', note: (benF.note || '').trim() };
    const list = (c.benefits || []).filter(x => x.id !== b.id); list.push(b);
    put(benF.cid, 'card', Object.assign({}, S.docs[benF.cid].data, { benefits: list })); rerender(); benefitSheet(benF.cid); toast('Đã lưu ưu đãi');
  },
  delBen: () => { const c = cardById(benF.cid), prev = c.benefits || []; put(benF.cid, 'card', Object.assign({}, S.docs[benF.cid].data, { benefits: prev.filter(x => x.id !== benF.bid) })); rerender(); benefitSheet(benF.cid); toast('Đã xoá ưu đãi', () => { put(benF.cid, 'card', Object.assign({}, S.docs[benF.cid].data, { benefits: prev })); benefitSheet(benF.cid); }); },
  pasteBen: d => pasteBenSheet(d.card),
  pasteBenSave: d => {
    parseBenLines.sharedCap = 0; const r = parseBenLines($('#pb-text').value); if (!r.ok.length && !parseBenLines.sharedCap) return toast('Chưa đọc được dòng nào, xem lại mẫu nhé');
    if (parseBenLines.sharedCap) put(d.card, 'card', Object.assign({}, S.docs[d.card].data, { sharedCap: parseBenLines.sharedCap }));
    const c = cardById(d.card), list = $('#pb-replace').checked ? [] : (c.benefits || []).slice();
    r.ok.forEach(b => { if (!list.some(x => norm(x.title) === norm(b.title) && x.kind === b.kind)) list.push(b); });
    put(d.card, 'card', Object.assign({}, S.docs[d.card].data, { benefits: list })); rerender(); benefitSheet(d.card);
    toast(`Đã lưu ${r.ok.length} ưu đãi${r.bad.length ? `, ${r.bad.length} dòng chưa hiểu` : ''}`);
  },
  saveBenInfo: d => { const fee = parseMoney($('#b-fee').value), sc = parseMoney($('#b-scap').value); put(d.card, 'card', Object.assign({}, S.docs[d.card].data, { sharedCap: sc > 0 ? sc : 0, annualFee: fee > 0 ? fee : 0, perkNote: $('#b-note').value.trim() })); toast('Đã lưu'); rerender(); benefitSheet(d.card); },
};

document.addEventListener('click', e => {
  const veil = e.target.closest('[data-veil]'); if (veil && e.target === veil) return closeSheet();
  const t = e.target.closest('[data-tab]'); if (t) { closeAll(); UI.tab = t.dataset.tab; saveUI(); render(); window.scrollTo(0, 0); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.type === 'checkbox') { const f = A[a.dataset.act]; if (f) f(a.dataset, a); return; }
  const f = A[a.dataset.act]; if (f) { e.preventDefault(); f(a.dataset, a); }
});
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.per) { if (d.open) perOpen.add(d.dataset.per); else perOpen.delete(d.dataset.per); } if (d.classList && d.classList.contains('benbox')) { if (d.open) benOpen.add(d.dataset.cid); else benOpen.delete(d.dataset.cid); } }, true);
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.money != null && e.target.tagName === 'INPUT') liveMoney(e.target, e);
  if (e.target.dataset && e.target.dataset.money) moneyHints();
  if (e.target.id === 'p-text') pasteHint();
  if (['b-lim', 'b-debt', 'b-hold', 'b-date'].includes(e.target.id)) balCheck();
  if (e.target.id === 'bank-q') $('#banklist').innerHTML = bankList(e.target.value);
  if (e.target.id === 'pb-text') { const h = $('#pb-hint'), r = parseBenLines(e.target.value); if (h) h.textContent = e.target.value.trim() ? `Đọc được ${r.ok.length} ưu đãi${r.bad.length ? `, ${r.bad.length} dòng chưa hiểu` : ''}.` : ''; }
  if (e.target.id === 'a-q' || e.target.id === 'a-amt') { adv.q = $('#a-q').value; adv.amt = $('#a-amt').value; clearTimeout(window.__adv); window.__adv = setTimeout(() => advisorSheet.update && advisorSheet.update(), 200); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#layer').innerHTML) closeSheet();
  if (e.key === 'Enter' && e.target.id === 'f-email') A.sendCode();
  if (e.key === 'Enter' && e.target.id === 'f-code') A.verifyCode();
  if (e.key === 'Enter' && e.target.id === 'f-pass') A.unlock();
});
document.addEventListener('change', e => {
  if (e.target.id === 't-who' && txF) { txF.who = e.target.value; return; }
  if (e.target.id === 't-card' && txF) { txF.card = e.target.value; txForm.draw(); return; }
  if (e.target.id === 't-cat' && txF) { const v = e.target.value; if (v.startsWith('x:')) { txF.cat = 'khac'; txF.catText = v.slice(2); } else { txF.cat = v; txF.catText = ''; } txForm.draw(); if (v === 'khac') setTimeout(() => { const i = $('#t-cattext'); if (i) i.focus(); }, 50); return; }
  if (e.target.dataset && e.target.dataset.money != null && e.target.tagName === 'INPUT' && /[a-zà-ỹ]/i.test(e.target.value)) { const n = parseMoney(e.target.value); if (!isNaN(n)) { e.target.value = moneyIn(n); moneyHints(); } }
  if (e.target.id === 'ocr-file') { ocrRun(e.target.files); e.target.value = ''; return; }
  if (e.target.dataset && e.target.dataset.o && ocr.rows) { const r = ocr.rows[+e.target.dataset.i], k = e.target.dataset.o, v = e.target.value; if (k === 'amount') r.amount = parseMoney(v) || 0; else if (k === 'type') { r.type = v; r.cat = guessCat(r); ocrSheet.draw(); } else r[k] = v; return; }
  if (e.target.id !== 'f-import' || !e.target.files[0]) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(fr.result);
      if (j && Array.isArray(j.transactions)) { // danh sách giao dịch Claude tạo từ ảnh sao kê
        let n = 0, dup = 0, miss = 0;
        const cs = cards();
        const groups = {}; j.transactions.forEach(x => { const c = cs.find(c => c.last4 && String(x.card || '').endsWith(c.last4)) || (cs.length === 1 ? cs[0] : null); if (!c) { miss++; return; } (groups[c.id] = groups[c.id] || []).push(x); });
        Object.entries(groups).forEach(([cid, list]) => { const rows = list.map(x => { const ty = parseType(x.type); return { date: parseDate(x.date), amount: typeof x.amount === 'number' ? Math.abs(x.amount) : parseMoney(x.amount), note: x.note || '', type: ty.type, cat: parseCat(x.cat), months: +x.months || ty.months, fee: +x.fee || 0 }; }).filter(r => r.date && r.amount > 0); const r = importRows(rows, cid); n += r.n; dup += r.dup; });
        closeSheet(); render(); return toast(`Đã nhập ${n} giao dịch${dup ? `, bỏ qua ${dup} trùng` : ''}${miss ? `, ${miss} không khớp thẻ nào` : ''}`);
      }
      if (!j || !j.docs) throw 0; let n = 0;
      Object.values(j.docs).forEach(d => { if (!d || !d.id || !d.kind) return; const l = S.docs[d.id]; if (!l || new Date(d.updated_at) > new Date(l.updated_at)) { S.docs[d.id] = { id: String(d.id), kind: String(d.kind), data: d.data || {}, deleted: !!d.deleted, updated_at: d.updated_at || new Date().toISOString() }; if (!S.queue.includes(d.id)) S.queue.push(d.id); n++; } });
      save(); scheduleSync(); closeSheet(); render(); toast(`Đã nhập ${n} mục`);
    } catch (err) { toast('File không đúng định dạng'); }
  };
  fr.readAsText(e.target.files[0]); e.target.value = '';
});
$('#sync').addEventListener('click', settingsSheet);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
window.__thexinh = { get S() { return S; }, get CRYPT() { return CRYPT; }, sync, cardState, ledger, parseMoney, parseLines, stmtIdx, dueKey, stmtKey, cards, txs, put, importRows };
})();
