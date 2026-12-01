/* Thẻ Xinh – KHO LINH VẬT. Hình do công chúa chọn, đã tách nền, lưu thành m-<id>.png (320x320, nền trong suốt).
   Mỗi con có bảng màu riêng: card (màu nền đặc của banner thẻ, chữ trắng), bg (nền nhạt), main (màu chính), deep (màu chữ trên nền nhạt). Xem STYLE.md. */
(() => {
const MASCOTS = [
  { id: 'heo',   name: 'Heo đất',       bg: '#FFE7DE', main: '#F08A70', deep: '#86331F', card: '#D9576A' },
  { id: 'meo',   name: 'Mèo thần tài',  bg: '#FFEBDD', main: '#E5484D', deep: '#8A2A1C', card: '#D4652F' },
  { id: 'coc',   name: 'Cóc ngậm tiền', bg: '#EAF6D9', main: '#6DB33F', deep: '#3B5A12', card: '#43904F' },
  { id: 'rong',  name: 'Rồng con',      bg: '#F4F6D2', main: '#8DB23A', deep: '#3F5410', card: '#6E8E25' },
  { id: 'kilan', name: 'Kì lân',        bg: '#FFE0F3', main: '#FF4FBE', deep: '#7A1458', card: '#8A6CCB' },
  { id: 'cao',   name: 'Cáo 9 đuôi',    bg: '#E3F4FF', main: '#E8455F', deep: '#7A1C30', card: '#D2475C' },
  { id: 'koi',   name: 'Cá chép koi',   bg: '#DDF4F8', main: '#F08A24', deep: '#0E5563', card: '#2C5299' },
  { id: 'gau',   name: 'Gấu',           bg: '#F5E8DC', main: '#9A6A45', deep: '#5E3B20', card: '#9A6A45' },
  { id: 'gi',    name: 'Gi béo',        bg: '#FFEEDD', main: '#E8853D', deep: '#7A3A10', card: '#24807A' },
  { id: 'tho',   name: 'Thỏ',           bg: '#FFEFF3', main: '#F06A8C', deep: '#7A2440', card: '#D45C80' },
];
const byId = Object.fromEntries(MASCOTS.map(m => [m.id, m]));
const pick = id => byId[id] || MASCOTS[0];
/* Giữ tên svgOf cho code cũ: trả về thẻ <img> của linh vật */
const svgOf = id => `<img src="m-${pick(id).id}.png" alt="" draggable="false" loading="lazy">`;
window.THEXINH_MASCOTS = { list: MASCOTS, byId, svgOf, pick };
})();
