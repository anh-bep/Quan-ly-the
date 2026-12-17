# Quản lý thẻ (trước là "Thẻ Xinh") – STYLE.md

Mọi lần sửa app phải đọc và theo đúng file này.

## Cảm giác chung
"Khối màu đặc mũm mĩm" (đổi ngày 30/11/2026 theo ảnh mẫu công chúa gửi): **không viền đen**. Banner thẻ là khối màu đặc theo linh vật, chữ trắng, bo góc tròn to, bóng mềm. Nền app aqua rất nhạt (Aqua Splash, từ 17/12/2026), các khối thông tin màu trắng nổi bằng bóng mềm.

## Font & cỡ chữ (đổi 01/12/2026 theo yêu cầu công chúa, thay cho quy tắc ≥16px)
- **Baloo 2** (Google Fonts), độ đậm 400–800.
- Tiêu đề (tên thẻ, tiêu đề mục, tiêu đề bảng chọn, tên giao dịch): **12–14px** (h2 14, h3 13, nhãn ô nhập 12).
- Diễn giải, dòng phụ giao dịch, nhãn nhỏ, chữ thanh tab: **11px**. Chữ thường: 12px.
- Tên app trên đầu trang: 16px.
- Số tiền: "Còn dùng được" 18px, ô số liệu 15px, số tiền giao dịch 13px.
- **Ô nhập giữ 16px**: dưới 16px iPhone sẽ tự phóng to màn hình khi bấm vào ô.
- Khối gọn: banner thẻ bo 22px, linh vật 64px, không đặt chiều cao tối thiểu; nút cao 44px (nút nhỏ 36px) để vẫn bấm dễ bằng 1 tay.

## Màu chung (hex) – đổi 17/12/2026 sang Pantone 2027 **Aqua Splash (14-4812)**
Aqua Splash trên màn hình ≈ `#85CED1`. Màu này sáng, chữ trắng đặt lên sẽ khó đọc, nên dùng làm nền/điểm nhấn; nút và chữ nhấn dùng bản đậm của cùng tông.
| Tên | Mã | Dùng cho |
|---|---|---|
| Nền app | `#F1FAFA` | nền trang, nền bảng chọn |
| Aqua nhạt | `#DCF1F2` | thanh đầu trang, khối chào, tab đang chọn |
| Aqua Splash | `#85CED1` | viền focus, điểm nhấn, nền icon app |
| Nút chính | `#1C7A80` (chữ trắng), khi bấm `#135A5F` | nút hành động, nút + |
| Mực | `#14383B` | chữ chính, bóng |
| Mực nhạt | `#46666A` | chữ phụ |
| Viền nhạt | `#CBE7E8`, đường kẻ `#CDE6E7` | ô nhập, chip, đường gạch |
| Ổn | `#1E7A4C` trên `#DDF5E6` | đã trả đủ, tiền vào, đối soát khớp |
| Sắp hạn | `#8A4B00` trên `#FFF0C9` | còn ≤ số ngày nhắc |
| Quá hạn / lệch | `#B3261E` trên `#FFE1DE` | quá hạn, xoá, đối soát lệch |
Banner từng thẻ vẫn giữ màu riêng theo linh vật (bảng linh vật bên dưới).

## Hình khối
- **Không dùng viền đen/màu mực** cho bất kỳ khung nào.
- Khối trắng (thẻ thông tin, ô số liệu, ưu đãi): không viền, bóng mềm `0 6px 16px rgba(20,56,59,.13)`.
- Banner thẻ, khối gợi ý thẻ, đầu trang ưu đãi: nền màu đặc `card` của linh vật, chữ trắng, bóng `0 8px 20px rgba(20,56,59,.18)`. Linh vật nằm trong vòng tròn trắng mờ 20%.
- Trên nền màu đặc: thanh hạn mức nền trắng 35%, phần đã dùng màu trắng; nhãn phụ dạng viên thuốc trắng mờ 24% chữ trắng. Nhãn trạng thái (sắp hạn/quá hạn/đã trả) giữ nền nhạt chữ đậm.
- Ô nhập, chip, nút chọn: viền 2px `#CBE7E8`; khi chọn: nền `#1C7A80` chữ trắng; khi gõ: viền `#85CED1`.
- Nút: không viền, bóng mềm; nút + giữa thanh dưới có vòng trắng 4px.
- Bo góc: khối/thẻ 28px, bảng chọn 32px phía trên, ô nhập 18px, nút & nhãn dạng viên thuốc (999px).
- Nút cao tối thiểu 50px (nút nhỏ 42px), nút + 66px. Chừa vùng tai thỏ và thanh home.
- Icon giao diện là SVG nét 2.2–3px, **luôn có width/height** (class `.i` = 24px).

## Kho linh vật (mascots.js + file m-<id>.png)
Dùng **hình công chúa gửi** (30/11/2026), đã tách nền thành PNG nền trong suốt 320×320, tên `m-<id>.png`. Không vẽ lại bằng SVG nữa.
Mỗi thẻ chọn 1 linh vật; banner thẻ dùng `card` làm nền đặc với chữ trắng (tương phản ≥ 3,7:1); `bg` dùng cho chấm tròn nhỏ trong danh sách. Hình hiển thị bằng `<img>` trong khung có kích thước cố định (`.ms`, `.dot`, `.brand`), luôn `object-fit: contain`.

| id | Linh vật | card (nền đặc, chữ trắng) | bg | main | deep |
|---|---|---|---|---|---|
| heo | Heo đất (linh vật app, icon app) | `#D9576A` | `#FFE7DE` | `#F08A70` | `#86331F` |
| meo | Mèo thần tài | `#D4652F` | `#FFEBDD` | `#E5484D` | `#8A2A1C` |
| coc | Cóc ngậm tiền | `#43904F` | `#EAF6D9` | `#6DB33F` | `#3B5A12` |
| rong | Rồng con | `#6E8E25` | `#F4F6D2` | `#8DB23A` | `#3F5410` |
| kilan | Kì lân | `#8A6CCB` | `#FFE0F3` | `#FF4FBE` | `#7A1458` |
| cao | Cáo 9 đuôi | `#D2475C` | `#E3F4FF` | `#E8455F` | `#7A1C30` |
| koi | Cá chép koi | `#2C5299` | `#DDF4F8` | `#F08A24` | `#0E5563` |
| gau | Gấu | `#9A6A45` | `#F5E8DC` | `#9A6A45` | `#5E3B20` |
| gi | Gi béo (corgi, thêm 01/12/2026) | `#24807A` | `#FFEEDD` | `#E8853D` | `#7A3A10` |
| tho | Thỏ | `#D45C80` | `#FFEFF3` | `#F06A8C` | `#7A2440` |

Thêm linh vật mới: tách nền hình thành PNG 320×320 nền trong suốt, đặt tên `m-<id>.png`, thêm 1 dòng vào `MASCOTS` và vào bảng này, thêm tên file vào `SHELL` trong sw.js. (Chưa có hình tì hưu.)

## Trang ưu đãi & "Nên quẹt thẻ nào?"
- Mỗi ưu đãi là một khối bo 22px, emoji theo loại: 💰 hoàn tiền, 🏷️ giảm giá, ⭐ tích điểm, 📆 trả góp 0%, ✨ đặc quyền. Ưu đãi hết hạn hiện mờ.
- Nút tìm ở đầu trang: tròn 50px, nền `#1C7A80`, icon kính lúp trắng.
- Kết quả gợi ý: mỗi thẻ một khối màu linh vật; thẻ nên dùng có viền 3px + bóng, nhãn "Nên dùng" xanh. Cảnh báo chữ `#B3261E`.
- Không dùng class `top` cho thứ khác ngoài thanh đầu trang (đã từng làm vỡ khối kết quả).

## Logo ngân hàng
- Danh sách trong `banks.js` (59 ngân hàng/công ty tài chính phát hành thẻ, nguồn danh bạ NAPAS/VietQR, đã cập nhật tên MBV, VCBNeo, Vikki). Logo luôn đặt trên ô nền trắng bo 8px (`.blogo`) để rõ trên mọi màu.
- Ô chọn ngân hàng: nút trắng hiện logo + tên; bấm mở danh sách có ô tìm kiếm; cuối danh sách có "Ngân hàng khác (tự gõ tên)".

## Quy tắc riêng
- Giao diện tiếng Việt, tiền dạng `1.500.000đ`, ngày `dd/mm/yyyy`.
- Tiền ra (chi, phí) ghi `−`, tiền vào (thanh toán, hoàn) ghi `+` màu xanh.
- Chỉ lưu **4 số cuối** của thẻ. Không bao giờ thêm ô nhập số thẻ đầy đủ, CVV, ngày hết hạn thẻ.
- Không dùng class `.in` cho thứ khác ngoài ô nhập (đã từng làm vỡ dòng giao dịch).

## Bố cục (1.8, 17/12/2026)
- Tên app: **Quản lý thẻ**; lời chào/nhãn gọi người dùng là **Thục Anh**.
- Tổng quan: 2 ô số liệu → ô "Sắp mua gì?" → "Cần thanh toán" (tổng ở tiêu đề) → thẻ. Không có khối chào khi đã có thẻ.
- Chi tiết thẻ: banner → ưu đãi (khung thu gọn, nút "Xem / sửa ưu đãi" bên trong) → **Kỳ hiện tại (dd/mm – dd/mm)** → **Các kỳ sao kê trước** (mỗi kỳ 1 dòng thu gọn: ngày chốt, số tiền, nhãn trạng thái; bấm mới mở chi tiết) → trả góp → giao dịch gần đây → nút.
- Ô đối soát: nền xanh nhạt khi khớp, nền đỏ nhạt khi lệch; 3 dòng Ngân hàng / App tự tính / Lệch; nút "Ghi chênh lệch" + "Soát giao dịch".
- Điều hướng: đóng (X, chạm ra ngoài, lưu xong) luôn quay về trang trước đó (vd. danh sách giao dịch → chi tiết thẻ), không nhảy thẳng về tổng quan.
