# Đặc tả: Sổ chi tiêu cá nhân (`expenses`)

Người duyệt: Đỗ Hoàng Anh · Trạng thái: đã duyệt

## User story

Là Minh — người đang ghi chép chi tiêu rời rạc vào ghi chú điện thoại và chỉ cộng tay vào cuối tháng — mình muốn có một công cụ dòng lệnh chạy trên máy để ghi khoản chi, xem và xóa khoản chi theo tháng, đối chiếu tổng chi từng danh mục với hạn mức và kiểm tra ngay số tiền còn lại cùng mức chi mỗi ngày từ hôm nay tới hết tháng (cho cả tháng hoặc riêng từng danh mục), để chủ động kiểm soát chi tiêu từ giữa tháng và không bị vượt hạn mức vào cuối tháng.

## Tiêu chí chấp nhận

Mọi lệnh kiểm bên dưới chạy trên bản sao của `data/` với mặc định `TODAY=2026-12-18` thông qua `node scripts/try.js` (dữ liệu thật trong `data/` không đổi).

- **4 lệnh cố định** (`add`, `list`, `total`, `delete`) tuân thủ đầy đủ hợp đồng trong `docs/contract.md` (định dạng tiền `1.510.000 đ`, không phân biệt hoa thường và bỏ khoảng trắng hai đầu với mã khoản chi/mã danh mục, kiểm lỗi theo đúng thứ tự; lỗi in đúng 1 dòng qua `console.error`, không in `console.log`, mã thoát 1, dữ liệu không đổi).
- **Lệnh mới `budget [mã danh mục]`**:
  - Chỉ tính cho tháng hiện tại (lấy từ `today()` trong `src/dates.js`, không hardcode ngày).
  - Số ngày còn lại tính cả hôm nay theo lịch UTC: `daysLeft = ngày_cuối_tháng - ngày_hôm_nay + 1` (luôn ≥ 1; trường hợp biên ngày cuối tháng như `TODAY=2026-12-31` có `daysLeft = 1`, không chia cho 0, in `Tháng 12/2026 (còn 1 ngày):` và `Ăn uống: còn 1.170.000 đ (1.170.000 đ/ngày)`).
  - Với mỗi danh mục (`diff = hạn_mức - đã_chi_tháng_này`):
    - Khi `diff >= 0` (gồm cả trường hợp còn đúng `0 đ`): mức mỗi ngày làm tròn xuống bội số `1.000 đ` bằng `Math.floor(diff / daysLeft / 1000) * 1000`, in `<Tên>: còn <diff> (<mức/ngày>/ngày)`.
    - Khi `diff < 0` (đã vượt hạn mức): in `<Tên>: vượt <đã_chi - hạn_mức>` (không in mức/ngày).
  - Dòng `Tổng` (khi gọi `budget` không có tham số): `totalDiff = tổng_hạn_mức - tổng_đã_chi_tháng_này`; nếu `totalDiff >= 0` in `Tổng: còn <totalDiff> (<mức/ngày>/ngày)`, nếu `totalDiff < 0` in `Tổng: vượt <tổng_đã_chi - tổng_hạn_mức>`.
  - Kiểm lỗi của `budget` theo thứ tự: (1) truyền từ 2 tham số trở lên hoặc tham số chỉ gồm khoảng trắng → `Cách dùng: node src/app.js budget [mã danh mục]`; (2) không có danh mục → `Không có danh mục <mã người dùng gõ đã bỏ khoảng trắng hai đầu>`.
- Khối `USAGE` giữ nguyên 4 dòng hợp đồng và bổ sung dòng cho `budget [mã danh mục]`.

### Danh sách tiêu chí kiểm thử

1. Lệnh không tồn tại in khối cách dùng gồm đủ 4 lệnh hợp đồng và lệnh mới budget: `node scripts/try.js delete-all` → `Cách dùng:`, `add <ngày> <số tiền> <mã danh mục> [ghi chú]   ghi một khoản chi`, `list [YYYY-MM]                                 các khoản chi của tháng`, `total [YYYY-MM]                                tổng theo danh mục so với hạn mức`, `delete <mã khoản chi>                          xóa một khoản chi của tháng này`, `budget [mã danh mục]                           xem hạn mức còn lại và mức chi mỗi ngày tháng này` → mã thoát 1.

2. Ghi một khoản chi hợp lệ có ghi chú nhiều từ: `node scripts/try.js add 2026-12-18 35000 an-uong Cơm trưa` → `Đã thêm GD017: 18/12/2026, Ăn uống, 35.000 đ` → mã thoát 0.

3. Ghi khoản chi không ghi chú với mã danh mục viết hoa và kiểm tra đã lưu qua lệnh list mặc định tháng hiện tại: `node scripts/try.js add 2026-12-18 20000 AN-UONG + list` → `Đã thêm GD017: 18/12/2026, Ăn uống, 20.000 đ`, `GD016 | 18/12 | Ăn uống | 25.000 đ | Bánh mì`, `GD017 | 18/12 | Ăn uống | 20.000 đ | -`, `Tổng: 1.530.000 đ (14 khoản)` → mã thoát 0.

4. Ghi khoản chi cho ngày thuộc tháng trước vẫn hợp lệ và tăng mã tiếp theo: `node scripts/try.js add 2026-11-29 50000 an-uong Bữa tối + list 2026-11` → `Đã thêm GD017: 29/11/2026, Ăn uống, 50.000 đ`, `GD017 | 29/11 | Ăn uống | 50.000 đ | Bữa tối`, `Tổng: 245.000 đ (4 khoản)` → mã thoát 0.

5. Lỗi add thiếu tham số: `node scripts/try.js add 2026-12-18 35000` → `Cách dùng: node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]` → mã thoát 1.

6. Lỗi add ngày không tồn tại và ưu tiên báo lỗi ngày trước lỗi tiền/danh mục: `node scripts/try.js add 2026-02-30 35k an-vat` → `Ngày không hợp lệ: 2026-02-30` → mã thoát 1.

7. Lỗi add ngày sau hôm nay: `node scripts/try.js add 2026-12-19 35000 an-uong` → `Không ghi khoản chi cho ngày sau hôm nay: 19/12/2026` → mã thoát 1.

8. Lỗi add số tiền chứa chữ: `node scripts/try.js add 2026-12-18 35k an-uong` → `Số tiền không hợp lệ: 35k` → mã thoát 1.

9. Lỗi add số tiền bằng 0: `node scripts/try.js add 2026-12-18 0 an-uong` → `Số tiền không hợp lệ: 0` → mã thoát 1.

10. Lỗi add không có danh mục: `node scripts/try.js add 2026-12-18 35000 an-vat` → `Không có danh mục an-vat` → mã thoát 1.

11. Liệt kê khoản chi tháng 12/2026 sắp theo ngày rồi mã (gồm khoản ghi muộn GD015 ngày 11/12 đứng trước GD011 ngày 12/12 và ghi chú rỗng GD014 in dấu gạch ngang): `node scripts/try.js list 2026-12` → `GD004 | 01/12 | Ăn uống | 35.000 đ | Bún chả`, `GD010 | 10/12 | Ăn uống | 155.000 đ | Lẩu cùng lớp`, `GD015 | 11/12 | Đi lại | 50.000 đ | Đổ xăng`, `GD011 | 12/12 | Khác | 90.000 đ | Cắt tóc`, `GD014 | 16/12 | Ăn uống | 30.000 đ | -`, `GD016 | 18/12 | Ăn uống | 25.000 đ | Bánh mì`, `Tổng: 1.510.000 đ (13 khoản)` → mã thoát 0.

12. Liệt kê khoản chi tháng trước: `node scripts/try.js list 2026-11` → `GD001 | 25/11 | Ăn uống | 45.000 đ | Cơm trưa`, `GD002 | 28/11 | Học tập | 120.000 đ | Sách tiếng Anh`, `GD003 | 30/11 | Đi lại | 30.000 đ | Xe buýt`, `Tổng: 195.000 đ (3 khoản)` → mã thoát 0.

13. Liệt kê tháng chưa có khoản chi: `node scripts/try.js list 2027-01` → `Tháng 01/2027 chưa có khoản chi nào` → mã thoát 0.

14. Lỗi list tháng không hợp lệ: `node scripts/try.js list 2026-13` → `Tháng không hợp lệ: 2026-13` → mã thoát 1.

15. Xem tổng theo danh mục so với hạn mức của tháng 12/2026 (đủ 5 danh mục đúng thứ tự, làm tròn 0,5 lên 108% và gắn nhãn vượt hạn mức): `node scripts/try.js total 2026-12` → `Ăn uống: 330.000 / 1.500.000 đ (22%)`, `Đi lại: 310.000 / 300.000 đ (103%) vượt hạn mức`, `Học tập: 350.000 / 500.000 đ (70%)`, `Giải trí: 430.000 / 400.000 đ (108%) vượt hạn mức`, `Khác: 90.000 / 200.000 đ (45%)`, `Tổng: 1.510.000 đ` → mã thoát 0.

16. Xem tổng theo danh mục khi bỏ trống tháng (mặc định tháng hiện tại 12/2026): `node scripts/try.js total` → `Ăn uống: 330.000 / 1.500.000 đ (22%)`, `Tổng: 1.510.000 đ` → mã thoát 0.

17. Lỗi total tháng sai định dạng: `node scripts/try.js total 12-2026` → `Tháng không hợp lệ: 12-2026` → mã thoát 1.

18. Xóa khoản chi tháng hiện tại không phân biệt hoa thường và kiểm tra đã bỏ khỏi dữ liệu: `node scripts/try.js delete gd016 + list 2026-12` → `Đã xóa GD016`, `GD014 | 16/12 | Ăn uống | 30.000 đ | -`, `Tổng: 1.485.000 đ (12 khoản)` → mã thoát 0.

19. Lỗi delete thiếu mã khoản chi: `node scripts/try.js delete` → `Cách dùng: node src/app.js delete <mã khoản chi>` → mã thoát 1.

20. Lỗi delete không có khoản chi: `node scripts/try.js delete GD999` → `Không có khoản chi GD999` → mã thoát 1.

21. Lỗi delete khoản chi tháng trước đã chốt: `node scripts/try.js delete GD002` → `Không xóa được GD002: khoản chi tháng 11/2026 đã chốt` → mã thoát 1.

22. Báo lỗi xóa khoản chi tháng đã chốt không làm thay đổi dữ liệu: `node scripts/try.js delete GD002 + list 2026-11` → `Không xóa được GD002: khoản chi tháng 11/2026 đã chốt`, `GD002 | 28/11 | Học tập | 120.000 đ | Sách tiếng Anh`, `Tổng: 195.000 đ (3 khoản)` → mã thoát 0.

23. Xem hạn mức còn lại và mức chi mỗi ngày của cả tháng hiện tại bằng lệnh budget: `node scripts/try.js budget` → `Tháng 12/2026 (còn 14 ngày):`, `Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)`, `Đi lại: vượt 10.000 đ`, `Học tập: còn 150.000 đ (10.000 đ/ngày)`, `Giải trí: vượt 30.000 đ`, `Khác: còn 110.000 đ (7.000 đ/ngày)`, `Tổng: còn 1.390.000 đ (99.000 đ/ngày)` → mã thoát 0.

24. Xem riêng một danh mục còn hạn mức bằng lệnh budget: `node scripts/try.js budget an-uong` → `Tháng 12/2026 (còn 14 ngày):`, `Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)` → mã thoát 0.

25. Xem riêng một danh mục không phân biệt hoa thường bằng lệnh budget: `node scripts/try.js budget AN-UONG` → `Tháng 12/2026 (còn 14 ngày):`, `Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)` → mã thoát 0.

26. Xem riêng một danh mục đã vượt hạn mức bằng lệnh budget: `node scripts/try.js budget di-lai` → `Tháng 12/2026 (còn 14 ngày):`, `Đi lại: vượt 10.000 đ` → mã thoát 0.

27. Trường hợp biên budget khi danh mục còn đúng 0 đ (đã chi đúng bằng hạn mức): `node scripts/try.js add 2026-12-18 150000 hoc-tap Mua sách + budget hoc-tap` → `Đã thêm GD017: 18/12/2026, Học tập, 150.000 đ`, `Tháng 12/2026 (còn 14 ngày):`, `Học tập: còn 0 đ (0 đ/ngày)` → mã thoát 0.

28. Trường hợp biên budget khi danh mục còn ít hơn 1.000 đ mỗi ngày (làm tròn xuống 0 đ mỗi ngày): `node scripts/try.js add 2026-12-18 105000 khac Đồ dùng + budget khac` → `Đã thêm GD017: 18/12/2026, Khác, 105.000 đ`, `Tháng 12/2026 (còn 14 ngày):`, `Khác: còn 5.000 đ (0 đ/ngày)` → mã thoát 0.

29. Trường hợp biên budget khi tổng chi cả tháng vượt tổng hạn mức: `node scripts/try.js add 2026-12-18 1400000 an-uong Mua đồ + budget` → `Đã thêm GD017: 18/12/2026, Ăn uống, 1.400.000 đ`, `Tháng 12/2026 (còn 14 ngày):`, `Ăn uống: vượt 230.000 đ`, `Tổng: vượt 10.000 đ` → mã thoát 0.

30. Lỗi budget danh mục không tồn tại: `node scripts/try.js budget an-vat` → `Không có danh mục an-vat` → mã thoát 1.

31. Lỗi budget truyền thừa tham số: `node scripts/try.js budget an-uong 2026-12` → `Cách dùng: node src/app.js budget [mã danh mục]` → mã thoát 1.

## Ngoài phạm vi

- Vẽ biểu đồ, báo cáo trực quan hoặc xuất dữ liệu ra Excel/CSV.
- Giao diện web, ứng dụng di động hoặc đồng bộ dữ liệu đám mây giữa các thiết bị.
- Sửa khoản chi đã ghi hoặc xóa khoản chi thuộc các tháng trước đã chốt.
- Thêm, sửa, xóa danh mục hoặc thay đổi hạn mức danh mục qua CLI (hạn mức đọc từ `data/categories.json`).
- Xem `budget` cho tháng quá khứ hoặc tháng tương lai (chỉ hỗ trợ tháng hiện tại chứa ngày `today()`).
- Quản lý thu nhập, số dư ví/tài khoản, nhiều loại tiền tệ hoặc nhiều người dùng.
