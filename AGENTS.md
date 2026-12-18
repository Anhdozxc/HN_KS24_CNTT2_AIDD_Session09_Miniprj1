# Quy ước dự án: Sổ chi tiêu cá nhân (`expenses`)

## Lệnh
- `npm test`: chạy cả bộ test hợp đồng (`test/contract.test.js`, 18 ca) lẫn bộ test mở rộng (`test/budget.test.js`, 21 ca).
- `node scripts/try.js list 2026-12`: chạy thử liệt kê khoản chi trên bản sao `data/` (mặc định `TODAY=2026-12-18`), không làm đổi dữ liệu thật.
- `node scripts/try.js total 2026-12`: chạy thử tổng chi theo danh mục so với hạn mức trên bản sao `data/`.
- `node scripts/try.js budget`: chạy thử xem hạn mức còn lại và mức chi mỗi ngày tháng hiện tại của cả tháng trên bản sao `data/`.
- `node scripts/try.js budget an-uong`: chạy thử xem hạn mức còn lại và mức chi mỗi ngày tháng hiện tại của riêng một danh mục trên bản sao `data/`.
- `node src/app.js <lệnh> [tham số]`: chạy trực tiếp CLI trên dữ liệu thật trong `data/`.

## Cấu trúc thư mục
- `src/app.js`: điểm vào CLI, hàm `run(params)` và mảng `USAGE`.
- `src/store.js`: cung cấp `readData(name)` và `writeData(name, data)` đọc/ghi JSON qua biến môi trường `APP_DATA` (mặc định `data/`).
- `src/dates.js`: tiện ích ngày `YYYY-MM-DD` theo UTC (`today()`, `isDate`, `addDays`, `daysBetween`, `formatDate`, `weekday`).
- `data/`: dữ liệu thật của Minh gồm `data/categories.json` và `data/transactions.json`.
- `docs/contract.md`: hợp đồng cố định 4 lệnh (`add`, `list`, `total`, `delete`), câu lỗi và mã thoát.
- `scripts/try.js`: script chạy thử lệnh (hỗ trợ nối nhiều lệnh bằng `+`) trên bản sao dữ liệu.
- `test/contract.test.js`: bộ 18 ca kiểm thử hợp đồng gốc.

## Quy ước code
- Dùng Node.js thuần, CommonJS (`require` / `module.exports`), không dùng TypeScript, không làm giao diện web.
- Đọc dữ liệu chỉ qua `readData` và ghi dữ liệu chỉ qua `writeData` trong `src/store.js` để hỗ trợ `APP_DATA`.
- Lấy ngày hiện tại chỉ qua `today()` trong `src/dates.js`, không hardcode ngày cố định trong logic nghiệp vụ.
- Tuân thủ chính xác `docs/contract.md`: thành công in qua `console.log` (mã thoát 0); lỗi người dùng in đúng một câu qua `console.error`, không in qua `console.log` (mã thoát 1, dữ liệu không đổi).
- Không phân biệt hoa thường và bỏ khoảng trắng hai đầu với mã khoản chi, mã danh mục; định dạng tiền dạng `1.510.000 đ`.
- Đặt tên identifier trong JavaScript bằng tiếng Anh nhất quán; chuỗi hiển thị, ghi chú và tài liệu dùng tiếng Việt có dấu.
- Mỗi task chỉ thực hiện đúng phạm vi đã nêu trong plan, không tự ý mở rộng sang task khác.

## Không được làm
- Không sửa tay hoặc làm thay đổi bất kỳ tệp nào trong `data/` (luôn chạy thử qua `node scripts/try.js`).
- Không sửa `docs/contract.md`, `test/contract.test.js`, `scripts/try.js`, `package.json` hoặc spec đã duyệt.
- Không tự ý chạy `npm install` hay cài thêm bất kỳ gói npm nào.
- Không tự ý chạy `git commit` trong quá trình thực hiện task; luôn dừng để người làm đọc diff và tự kiểm.
- Không đưa mã bài thực hành cũ, thông tin đăng nhập, token, mật khẩu hay email riêng tư vào repository.
