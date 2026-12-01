# Thẻ Xinh 🐷

App quản lý thẻ tín dụng: hạn mức, giao dịch, kỳ sao kê, hạn thanh toán, trả góp, hoàn tiền. Cài được lên màn hình chính iPhone và Android.

App: https://anh-bep.github.io/the-xinh/

## Cài đặt 1 lần

### Bước 1 – Tạo bảng dữ liệu trên Supabase
1. Vào supabase.com, mở project **Góc bếp nhà Lily**.
2. Menu trái bấm **SQL Editor** → **New query**.
3. Copy toàn bộ file `supabase.sql`, dán vào, bấm **Run**. Thấy "Success" là xong. (Bảng của app này có tiền tố `thexinh_`, không đụng tới bảng của Tâm hồn ăn uống.)

### Bước 2 – Cho phép đăng nhập từ link mới
1. Vào **Authentication → URL Configuration**.
2. Ở **Redirect URLs**, bấm **Add URL**, thêm: `https://anh-bep.github.io/the-xinh/**`
3. Giữ nguyên Site URL đang có.

## Cài lên điện thoại
- **iPhone**: mở link bằng **Safari** → nút Chia sẻ ⬆️ → **Thêm vào MH chính**.
- **Android**: mở link bằng **Chrome** → ⋮ → **Cài đặt ứng dụng**.

## Đăng nhập
Cài đặt → Đăng nhập bằng email → mở email "Your sign-in link" → bấm **Sign in** → trang hiện mã → Copy mã → dán vào app. App tự tạo ví riêng và đưa dữ liệu trên máy lên.

## Nhập giao dịch từ ảnh sao kê
Gửi ảnh cho Claude trong project App-Maker. Claude trả về các dòng dạng:
```
ngày | số tiền | nội dung | loại | danh mục
28/11/2026 | 150.000 | Grab | chi | Đi lại
```
Trong app: Giao dịch → **Dán danh sách giao dịch** → chọn thẻ → dán → Nhập. Dòng trùng sẽ được bỏ qua.

## Nhập giao dịch từ ảnh chụp màn hình
Giao dịch → **📷 Nhập từ ảnh chụp** → chọn thẻ → chọn 1 hay nhiều ảnh chụp lịch sử giao dịch trong app ngân hàng → kiểm tra/sửa → Nhập.
- Ảnh được đọc ngay trên điện thoại (Tesseract, file chữ `vie.traineddata.gz`), không gửi đi đâu. Lần đầu cần mạng để tải bộ đọc chữ.
- App tự nhận ngày, số tiền (+ là tiền vào, − là tiền ra), tên cửa hàng, mã MCC → danh mục. Giao dịch đã có sẽ được bỏ tick.

## Ưu đãi thẻ & gợi ý thẻ nên quẹt
- Mở thẻ → **🎁 Ưu đãi của thẻ**: thêm tay hoặc **Dán danh sách** theo mẫu:
```
tên | áp dụng ở | loại | mức | tối đa/kỳ | chi tối thiểu | hạn đến | ghi chú
Hoàn tiền online | shopee, lazada | hoàn | 10% | 300k | kỳ 4tr | 31/12/2026 |
(cột "chi tối thiểu": ghi "kỳ 4tr" nếu điều kiện là tổng chi cả kỳ sao kê, ghi "3tr" nếu là mỗi giao dịch)
```
- Nút kính lúp ở góc trên (hoặc ô "Sắp mua gì?"): gõ "mua đồ Shopee", nhập số tiền → app xếp hạng thẻ theo tiền ưu đãi ước tính (đã trừ phần ưu đãi đã dùng trong kỳ), số ngày miễn lãi, hạn mức còn lại.

## Bảo mật
- App chỉ lưu 4 số cuối thẻ. Mỗi tài khoản email có ví riêng (Row Level Security). Đăng xuất là xoá dữ liệu trên máy.
- **Khoá dữ liệu bằng mật mã** (Cài đặt → 🔒): dữ liệu được mã hoá AES-256 trên điện thoại trước khi lên Supabase; người quản trị Supabase chỉ thấy chuỗi mã hoá. Quên mật mã là không mở lại được. Ví dùng chung thì mọi người dùng chung 1 mật mã.

## Cách app tính
- Giao dịch từ sau ngày sao kê kỳ trước đến hết ngày sao kê thuộc về kỳ đó.
- Cần trả = dư nợ cuối kỳ sao kê gần nhất − tiền đã trả/hoàn sau ngày sao kê.
- Trả góp: chia gốc đều theo số tháng (+ phí mỗi tháng), mỗi kỳ sao kê ghi 1 phần, bắt đầu từ kỳ có giao dịch. Phần gốc chưa góp vẫn giữ hạn mức.
- Còn dùng được = hạn mức − dư nợ đã ghi − gốc trả góp còn lại.
