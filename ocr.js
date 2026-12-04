/* Thẻ Xinh – ĐỌC GIAO DỊCH TỪ ẢNH CHỤP MÀN HÌNH APP NGÂN HÀNG
   Ảnh được đọc NGAY TRÊN ĐIỆN THOẠI bằng Tesseract (chữ tiếng Việt), không gửi ảnh đi đâu.
   Lần đầu cần mạng để tải bộ đọc chữ (~3MB), các lần sau trình duyệt tự nhớ. */
(() => {
const root = typeof window !== 'undefined' ? window : globalThis;
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
const pad = n => String(n).padStart(2, '0');

/* Mã MCC (loại cửa hàng mà ngân hàng ghi kèm giao dịch) → danh mục của app */
const MCC = [
  ['an', [5811, 5812, 5813, 5814, 5462, 5441, 5499]],
  ['online', [5262, 5964, 5965, 5966, 5967, 5968, 5969]],
  ['sieuthi', [5411, 5422, 5451, 5331, 5300]],
  ['thoitrang', [5611, 5621, 5631, 5641, 5651, 5655, 5661, 5681, 5691, 5697, 5698, 5699, 5944, 5948, 5949, 5977, 7230, 7298]],
  ['mua', [5200, 5211, 5251, 5311, 5399, 5712, 5719, 5722, 5732, 5734, 5945, 5947, 5992, 5995, 5999, 5094]],
  ['dilai', [4111, 4112, 4121, 4131, 4784, 4789, 5541, 5542, 5983, 7523, 7512]],
  ['dulich', [4411, 4511, 4582, 4722, 7011, 7012, 7032, 7033]],
  ['hoadon', [4812, 4814, 4816, 4899, 4900, 6300, 5960, 6012, 9311, 9399]],
  ['giaitri', [5815, 5816, 5817, 5818, 7832, 7841, 7922, 7929, 7932, 7933, 7941, 7991, 7992, 7994, 7996, 7997, 7998, 7999]],
  ['suckhoe', [4119, 5047, 5122, 5912, 5975, 5976, 7297, 7298, 8011, 8021, 8031, 8041, 8042, 8043, 8044, 8049, 8050, 8062, 8071, 8082, 8099]],
  ['hoc', [5942, 5943, 7295, 8211, 8220, 8241, 8244, 8249, 8299, 8351]],
];
function catOfMcc(m) {
  m = +m; if (!m) return '';
  if (m >= 3000 && m <= 3350) return 'dulich';   // hãng bay
  if (m >= 3351 && m <= 3500) return 'dilai';    // thuê xe
  if (m >= 3501 && m <= 3999) return 'dulich';   // khách sạn
  const f = MCC.find(([, l]) => l.includes(m)); return f ? f[0] : '';
}

/* Nhãn chung của app ngân hàng, không phải tên cửa hàng */
const GENERIC = ['tien ra', 'tien vao', 'retail', 'credit', 'credit account i2b', 'credit account', 'debit', 'giao dich', 'chi tieu', 'purchase', 'sale', 'thanh toan the', 'ghi no', 'ghi co', 'pos', 'ecom', 'online'];
const isGeneric = t => { const n = norm(t).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); return !n || GENERIC.includes(n) || /^[^a-z]*$/.test(n); };
const AMT = /([+\-−–])\s?((?:\d{1,3}(?:[.,]\d{3})+)|\d{4,})(?:[.,]\d{1,2})?\s*(?:VND|VNĐ|VNÐ|đ|₫|d)?(?![\d])/i;
const DATE = /(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/;
const TIME = /\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
function toDate(m, fy) { let d = +m[1], mo = +m[2], y = +m[3]; if (y < 100) y += 2000; if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12)) return null; return `${y}-${pad(mo)}-${pad(d)}`; }
const cleanName = t => String(t || '').replace(/MCC\s*:?\s*\d{4}/ig, '').replace(TIME, '').replace(DATE, '').replace(/^[^A-Za-zÀ-ỹ0-9]+/, '').replace(/[;:,.\-–\s]+$/, '').replace(/\s{2,}/g, ' ').replace(/TI[ỀEÊ]N\s*(RA|V[ÀA]O)/ig, ' ').replace(/^[^A-Za-zÀ-ỹ0-9]+/, '').replace(/\s{2,}/g, ' ').trim();
const PAYKW = /receive money|payment|thanh toan|tra no|i2b|repay|nop tien|ibt|chuyen tien den the|tat toan|autopay|tu dong/;

/* lines: [{text}] theo thứ tự từ trên xuống. Trả về [{date, amount, type, note, mcc, cat, guessDate}] */
function parseBankLines(lines, fallbackDate) {
  const L = lines.map(l => String(l.text || l).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = []; let date = null;
  const amtOf = t => { const m = t.match(AMT); return m ? m : null; };
  for (let i = 0; i < L.length; i++) {
    const t = L[i], dm = t.match(DATE), am = amtOf(t);
    if (dm && !am) {
      const twoDates = (t.match(new RegExp(DATE.source, 'g')) || []).length > 1;
      const rest = t.replace(DATE, '').replace(TIME, '').replace(/[^A-Za-zÀ-ỹ]/g, '');
      if (!twoDates && rest.length <= 12) { date = toDate(dm) || date; continue; }
    }
    if (!am) continue;
    const amount = parseInt(am[2].replace(/[.,]/g, ''), 10); if (!(amount > 0)) continue;
    const sign = /[−–-]/.test(am[1]) ? -1 : 1;
    const same = t.replace(am[0], ' ');
    const next = L[i + 1] && !amtOf(L[i + 1]) && !(L[i + 1].match(DATE) && L[i + 1].replace(DATE, '').replace(/[^A-Za-zÀ-ỹ]/g, '').length <= 12) ? L[i + 1] : '';
    const prev = L[i - 1] && !amtOf(L[i - 1]) && !L[i - 1].match(DATE) ? L[i - 1] : '';
    let note = !isGeneric(cleanName(same)) ? cleanName(same) : !isGeneric(cleanName(next)) ? cleanName(next) : !isGeneric(cleanName(prev)) ? cleanName(prev) : '';
    const mm = (same + ' ' + next).match(/MCC\s*:?\s*(\d{4})/i), mcc = mm ? mm[1] : '';
    const inl = (same + ' ' + next).match(DATE); let d = date; if (inl && toDate(inl)) d = toDate(inl);
    let type = 'chi';
    if (sign > 0) type = PAYKW.test(norm(note + ' ' + prev + ' ' + same)) ? 'tt' : 'hoan';
    else if (/phi|lai|fee|interest|annual/.test(norm(note)) && !/phim/.test(norm(note))) type = 'phi';
    out.push({ date: d || fallbackDate, guessDate: !d, amount, type, note: note || (type === 'tt' ? 'Thanh toán thẻ' : 'Giao dịch'), mcc, cat: type === 'chi' ? catOfMcc(mcc) : '' });
  }
  return out;
}

/* Làm rõ chữ xám nhạt / chữ màu trước khi đọc: lấy kênh màu tối nhất rồi kéo giãn độ tương phản */
function prep(img) {
  const maxW = 1400, s = Math.min(1, maxW / img.width), w = Math.round(img.width * s), h = Math.round(img.height * s);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const v = Math.min(p[i], p[i + 1], p[i + 2]); p[i] = v; hist[v]++; }
  let acc = 0, bg = 255; const tgt = (p.length / 4) * 0.6; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= tgt) { bg = v; break; } }
  let dark = false; { let s2 = 0; for (let v = 0; v < 128; v++) s2 += hist[v]; dark = s2 > (p.length / 4) * 0.5; } // nền tối (dark mode)
  for (let i = 0; i < p.length; i += 4) { let v = p[i]; if (dark) v = 255 - Math.max(p[i], p[i + 1], p[i + 2]); else v = Math.max(0, Math.min(255, (v - (bg - 90)) / 90 * 255)); p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
}
const loadImg = file => new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = rej; im.src = u; });
const loadScript = src => new Promise((res, rej) => { if (root.Tesseract) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được bộ đọc chữ, kiểm tra mạng nhé')); document.head.appendChild(s); });
let worker = null;
async function getWorker(onProg) {
  if (worker) return worker;
  await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  worker = await root.Tesseract.createWorker('vie', 1, { langPath: new URL('.', location.href).href.replace(/\/$/, ''), gzip: true, logger: m => onProg && onProg(m) });
  return worker;
}
async function readScreenshots(files, onProg) {
  const w = await getWorker(m => onProg && onProg({ stage: 'load', p: m.progress || 0, status: m.status }));
  const all = [];
  for (let i = 0; i < files.length; i++) {
    onProg && onProg({ stage: 'read', i, n: files.length });
    const img = await loadImg(files[i]); const c = prep(img);
    const { data } = await w.recognize(c);
    const lines = (data.lines || []).map(l => ({ text: l.text }));
    const d = files[i].lastModified ? new Date(files[i].lastModified) : new Date();
    all.push(...parseBankLines(lines, `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`));
  }
  return all;
}
root.THEXINH_OCR = { parseBankLines, readScreenshots, catOfMcc };
if (typeof module !== 'undefined') module.exports = root.THEXINH_OCR;
})();
