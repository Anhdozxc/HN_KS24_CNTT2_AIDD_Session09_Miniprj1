# Kế hoạch triển khai: Sổ chi tiêu cá nhân (`expenses`)

**Spec:** `docs/specs/expenses.md`

## Tổng quan kiến trúc

- Ngôn ngữ và runtime: Node.js thuần, CommonJS (`require` / `module.exports`), không cài thêm gói npm.
- Đọc và ghi dữ liệu chỉ qua `readData`, `writeData` của `src/store.js` (hỗ trợ biến môi trường `APP_DATA`).
- Lấy ngày hiện tại chỉ qua `today()` của `src/dates.js` (hỗ trợ biến môi trường `TODAY`).
- Quy ước kết quả của `run(params)` và từng hàm lệnh:
  - Thành công: trả `{ code: 0, lines: [...] }` (không đặt trường `errors`), in ra `stdout` bằng `console.log`.
  - Lỗi người dùng: trả `{ code: 1, errors: [...] }` (không đặt trường `lines`), in đúng 1 câu lỗi (hoặc khối `USAGE`) ra `stderr` bằng `console.error`, không làm thay đổi dữ liệu.
- Tệp cố định không sửa: `data/*`, `docs/contract.md`, `test/contract.test.js`, `scripts/try.js`, `package.json`, `docs/specs/expenses.md`.

### Task 1: Tạo module tiện ích dùng chung `src/helpers.js`

**Files:**
- Create: `src/helpers.js`

**Interfaces:**
- **Consumes:** Không phụ thuộc task trước (dùng `today` có sẵn từ `src/dates.js`).
- **Produces:** `src/helpers.js` export các hàm:
  - `formatAmount(amount)`: định dạng số nguyên với dấu chấm ngăn hàng nghìn, không có hậu tố ` đ` (ví dụ `1510000` -> `'1.510.000'`, `0` -> `'0'`).
  - `formatMoney(amount)`: trả `formatAmount(amount) + ' đ'` (ví dụ `'1.510.000 đ'`, `'0 đ'`).
  - `formatShortDate(dateStr)`: chuyển `YYYY-MM-DD` sang `DD/MM` (ví dụ `'2026-12-01'` -> `'01/12'`).
  - `formatMonth(monthStr)`: chuyển `YYYY-MM` sang `MM/YYYY` (ví dụ `'2026-12'` -> `'12/2026'`).
  - `trimInput(value)`: trả `String(value ?? '').trim()` (giữ nguyên chữ hoa/thường để in câu lỗi `Không có ...`).
  - `normalizeCode(value)`: trả `trimInput(value).toLowerCase()`.
  - `isMonth(value)`: kiểm tra định dạng `YYYY-MM` hợp lệ bằng `/^\d{4}-(0[1-9]|1[0-2])$/`.
  - `currentMonth()`: trả `today().slice(0, 7)`.
  - `daysLeftInMonth(dateStr)`: tính số ngày còn lại tính cả hôm nay theo UTC bằng `new Date(Date.UTC(year, month, 0)).getUTCDate() - day + 1` (luôn ≥ 1).
  - `parsePositiveAmount(raw)`: trả số nguyên dương nếu `/^\d+$/.test(String(raw))` và `Number(raw) > 0`; ngược lại trả `null`.
  - `roundPercent(spent, limit)`: tính phần trăm làm tròn số nguyên gần nhất, `0,5` làm tròn lên bằng công thức số nguyên `limit > 0 ? Math.floor((spent * 200 + limit) / (2 * limit)) : 0`.
  - `findCategoryByCode(categories, rawCode)`: tìm danh mục khớp `normalizeCode(category.code) === normalizeCode(rawCode)`.
  - `findTransactionByCode(transactions, rawCode)`: trả chỉ số khoản chi khớp `normalizeCode(tx.code) === normalizeCode(rawCode)` hoặc `-1`.
  - `nextTransactionCode(transactions)`: tìm số lớn nhất trong các mã dạng `^GD(\d+)$` (không phân biệt hoa thường), cộng 1, đệm đủ 3 chữ số (ví dụ `GD016` -> `'GD017'`, mảng rỗng -> `'GD001'`).
  - `sortTransactions(transactions)`: trả bản sao mới sắp theo `date` tăng dần, cùng ngày theo `code` tăng dần (so sánh chuỗi chuẩn không phụ thuộc locale).
  - `sumByCategory(transactions, month)`: lọc các khoản chi có `tx.date.slice(0, 7) === month`, trả `{ items, spentByCategory, totalSpent }` (trong đó `spentByCategory` ánh xạ `normalizeCode(tx.category)` sang tổng tiền).

**Các bước:**
1. Tạo `src/helpers.js` dùng CommonJS, import `{ today }` từ `./dates` và triển khai đầy đủ 16 hàm tiện ích nêu ở mục **Interfaces** (định dạng tiền bằng biểu thức chính quy thay vì `toLocaleString` để kết quả đồng nhất trên mọi môi trường Node.js).
2. Export toàn bộ 16 hàm qua `module.exports`.
3. Kiểm tra các hàm định dạng, kiểm tra hợp lệ, tính ngày còn lại, làm tròn phần trăm và sinh mã mới:
   - Run: `node -e "const h = require('./src/helpers'); console.log([h.formatAmount(1510000), h.formatMoney(0), h.formatShortDate('2026-12-01'), h.formatMonth('2026-12'), h.trimInput('  An-Vat  '), h.normalizeCode('  AN-UONG  '), h.isMonth('2026-12'), h.isMonth('2026-13'), h.isMonth('12-2026'), h.daysLeftInMonth('2026-12-18'), h.daysLeftInMonth('2026-12-31'), h.parsePositiveAmount('35000'), h.parsePositiveAmount('35k'), h.parsePositiveAmount('0'), h.parsePositiveAmount('-5000'), h.roundPercent(430000, 400000), h.roundPercent(310000, 300000), h.nextTransactionCode([{ code: 'GD001' }, { code: 'GD016' }])].map(String).join(' | '));"`
   - Expected: In đúng dòng `1.510.000 | 0 đ | 01/12 | 12/2026 | An-Vat | an-uong | true | false | false | 14 | 1 | 35000 | null | null | null | 108 | 103 | GD017`, mã thoát `0`.
4. Kiểm tra hàm sắp xếp khoản chi và cộng tổng theo danh mục:
   - Run: `node -e "const h = require('./src/helpers'); const s = h.sortTransactions([{ code: 'GD011', date: '2026-12-12', amount: 90000, category: 'khac' }, { code: 'GD015', date: '2026-12-11', amount: 50000, category: 'di-lai' }, { code: 'GD010', date: '2026-12-11', amount: 10000, category: 'di-lai' }]); const sum = h.sumByCategory(s, '2026-12'); console.log(s.map(x => x.code).join(',') + ' | di-lai=' + sum.spentByCategory['di-lai'] + ' | total=' + sum.totalSpent);"`
   - Expected: In đúng dòng `GD010,GD015,GD011 | di-lai=60000 | total=150000`, mã thoát `0`.
5. Dừng lại để người dùng đọc diff và xác nhận trước khi chuyển sang Task 2.

### Task 2: Cài đặt lệnh `list` và khung điều phối lệnh trong `src/app.js`

**Files:**
- Create: `src/commands/list.js`
- Modify: `src/app.js`

**Interfaces:**
- **Consumes:** Task 1 (`src/helpers.js`: `formatMoney`, `formatShortDate`, `formatMonth`, `normalizeCode`, `isMonth`, `currentMonth`, `sortTransactions`, `sumByCategory`); module có sẵn `src/store.js` (`readData`).
- **Produces:**
  - `src/commands/list.js` export `listCommand(args)` trả `{ code: 0, lines }` hoặc `{ code: 1, errors }`.
  - `src/app.js` cập nhật `run(params)` dùng bảng điều phối `COMMANDS` (dùng `Object.prototype.hasOwnProperty.call` để tránh tên thuộc tính prototype), đăng ký `list: listCommand`; không có lệnh hoặc lệnh lạ trả `{ code: 1, errors: USAGE }`. Giữ nguyên 4 dòng `USAGE` gốc cho tới Task 6.

**Các bước:**
1. Tạo `src/commands/list.js` cài đặt `listCommand(args)`:
   - Nếu `args.length > 1`, trả `{ code: 1, errors: ['Cách dùng: node src/app.js list [YYYY-MM]'] }`.
   - Xác định tháng: nếu `args.length === 0` thì lấy `currentMonth()`; nếu `args.length === 1` thì kiểm tra `isMonth(args[0])`, không hợp lệ trả `{ code: 1, errors: ['Tháng không hợp lệ: ' + args[0]] }`.
   - Đọc `categories` và `transactions` qua `readData`. Tạo bảng ánh xạ `normalizeCode(cat.code) -> cat.name`.
   - Lọc khoản chi thuộc tháng qua `sumByCategory(transactions, month)`. Nếu `items.length === 0`, trả `{ code: 0, lines: ['Tháng ' + formatMonth(month) + ' chưa có khoản chi nào'] }`.
   - Sắp xếp bằng `sortTransactions(items)`. Định dạng từng dòng `<mã> | <dd/mm> | <tên danh mục> | <số tiền> | <ghi chú hoặc ->` rồi thêm dòng cuối `Tổng: <formatMoney(totalSpent)> (<items.length> khoản)`. Trả `{ code: 0, lines }`.
2. Sửa `src/app.js` import `listCommand` từ `./commands/list`, khai báo `COMMANDS = { list: listCommand }`, cập nhật `run(params)` điều phối tới hàm lệnh tương ứng hoặc trả `{ code: 1, errors: USAGE }`. Giữ nguyên phần entrypoint `if (require.main === module)` và `module.exports = { run, USAGE }`.
3. Kiểm tra Tiêu chí #11 (tháng 12/2026 sắp theo ngày rồi mã, `GD015` trước `GD011`, ghi chú rỗng của `GD014` in `-`):
   - Run: `node scripts/try.js list 2026-12`
   - Expected: In 13 dòng khoản chi gồm `GD004 | 01/12 | Ăn uống | 35.000 đ | Bún chả`, `GD010 | 10/12 | Ăn uống | 155.000 đ | Lẩu cùng lớp`, `GD015 | 11/12 | Đi lại | 50.000 đ | Đổ xăng`, `GD011 | 12/12 | Khác | 90.000 đ | Cắt tóc`, `GD014 | 16/12 | Ăn uống | 30.000 đ | -`, `GD016 | 18/12 | Ăn uống | 25.000 đ | Bánh mì`, dòng tổng `Tổng: 1.510.000 đ (13 khoản)`, dòng cuối `mã thoát 0`.
4. Kiểm tra Tiêu chí #12 (liệt kê tháng trước):
   - Run: `node scripts/try.js list 2026-11`
   - Expected: In `GD001 | 25/11 | Ăn uống | 45.000 đ | Cơm trưa`, `GD002 | 28/11 | Học tập | 120.000 đ | Sách tiếng Anh`, `GD003 | 30/11 | Đi lại | 30.000 đ | Xe buýt`, `Tổng: 195.000 đ (3 khoản)`, dòng cuối `mã thoát 0`.
5. Kiểm tra Tiêu chí #13 (tháng chưa có khoản chi):
   - Run: `node scripts/try.js list 2027-01`
   - Expected: In `Tháng 01/2027 chưa có khoản chi nào`, dòng cuối `mã thoát 0`.
6. Kiểm tra Tiêu chí #14 (tháng không hợp lệ):
   - Run: `node scripts/try.js list 2026-13`
   - Expected: In `Tháng không hợp lệ: 2026-13`, dòng cuối `mã thoát 1`.
7. Kiểm tra lệnh `list` bỏ trống tháng (mặc định tháng hiện tại 12/2026) và nhóm test hợp đồng của `list` cùng cách dùng:
   - Run: `node scripts/try.js list`
   - Expected: In 13 khoản chi tháng 12/2026 và dòng tổng `Tổng: 1.510.000 đ (13 khoản)`, dòng cuối `mã thoát 0`.
   - Run: `node --test --test-name-pattern="^(list:|không gõ lệnh|lệnh lạ)" test/contract.test.js`
   - Expected: Kết quả TAP có `# tests 6`, `# pass 6`, `# fail 0`, mã thoát `0`.
8. Dừng lại để người dùng đọc diff và xác nhận trước khi chuyển sang Task 3.

### Task 3: Cài đặt lệnh `total`

**Files:**
- Create: `src/commands/total.js`
- Modify: `src/app.js`

**Interfaces:**
- **Consumes:** Task 1 (`src/helpers.js`: `formatAmount`, `formatMoney`, `normalizeCode`, `isMonth`, `currentMonth`, `roundPercent`, `sumByCategory`); Task 2 (`src/app.js`: bảng điều phối `COMMANDS` trong `run(params)`); module có sẵn `src/store.js` (`readData`).
- **Produces:**
  - `src/commands/total.js` export `totalCommand(args)` trả `{ code: 0, lines }` hoặc `{ code: 1, errors }`.
  - `src/app.js` đăng ký `total: totalCommand` vào `COMMANDS`.

**Các bước:**
1. Tạo `src/commands/total.js` cài đặt `totalCommand(args)`:
   - Nếu `args.length > 1`, trả `{ code: 1, errors: ['Cách dùng: node src/app.js total [YYYY-MM]'] }`.
   - Xác định tháng: nếu `args.length === 0` thì lấy `currentMonth()`; nếu `args.length === 1` và `!isMonth(args[0])` thì trả `{ code: 1, errors: ['Tháng không hợp lệ: ' + args[0]] }`.
   - Đọc `categories` và `transactions` qua `readData`, tính `sumByCategory(transactions, month)`.
   - Duyệt lần lượt từng danh mục theo đúng thứ tự trong `categories.json`:
     - `spent = spentByCategory[normalizeCode(cat.code)] || 0`
     - `percent = roundPercent(spent, cat.limit)`
     - `overTag = spent > cat.limit ? ' vượt hạn mức' : ''`
     - Tạo dòng `${cat.name}: ${formatAmount(spent)} / ${formatMoney(cat.limit)} (${percent}%)${overTag}` (chú ý `spent` không có ` đ`, `cat.limit` có ` đ`).
   - Thêm dòng cuối `Tổng: ${formatMoney(totalSpent)}` và trả `{ code: 0, lines }`.
2. Sửa `src/app.js` import `totalCommand` từ `./commands/total` và đăng ký `total: totalCommand` trong `COMMANDS`.
3. Kiểm tra Tiêu chí #15 (đủ 5 danh mục đúng thứ tự, 107,5% làm tròn lên 108%, gắn nhãn `vượt hạn mức`):
   - Run: `node scripts/try.js total 2026-12`
   - Expected: In đúng 6 dòng `Ăn uống: 330.000 / 1.500.000 đ (22%)`, `Đi lại: 310.000 / 300.000 đ (103%) vượt hạn mức`, `Học tập: 350.000 / 500.000 đ (70%)`, `Giải trí: 430.000 / 400.000 đ (108%) vượt hạn mức`, `Khác: 90.000 / 200.000 đ (45%)`, `Tổng: 1.510.000 đ`, dòng cuối `mã thoát 0`.
4. Kiểm tra Tiêu chí #16 (bỏ trống tháng mặc định lấy tháng hiện tại 12/2026):
   - Run: `node scripts/try.js total`
   - Expected: In đủ 5 danh mục tháng 12/2026 bắt đầu bằng `Ăn uống: 330.000 / 1.500.000 đ (22%)` và kết thúc bằng `Tổng: 1.510.000 đ`, dòng cuối `mã thoát 0`.
5. Kiểm tra Tiêu chí #17 (tháng sai định dạng):
   - Run: `node scripts/try.js total 12-2026`
   - Expected: In `Tháng không hợp lệ: 12-2026`, dòng cuối `mã thoát 1`.
6. Kiểm tra ca hợp đồng của `total`:
   - Run: `node --test --test-name-pattern="^total:" test/contract.test.js`
   - Expected: Kết quả TAP có `# tests 1`, `# pass 1`, `# fail 0`, mã thoát `0`.
7. Dừng lại để người dùng đọc diff và xác nhận trước khi chuyển sang Task 4.

### Task 4: Cài đặt lệnh `add`

**Files:**
- Create: `src/commands/add.js`
- Modify: `src/app.js`

**Interfaces:**
- **Consumes:** Task 1 (`src/helpers.js`: `formatMoney`, `trimInput`, `parsePositiveAmount`, `findCategoryByCode`, `nextTransactionCode`); Task 2 (`src/app.js`: bảng điều phối `COMMANDS`, lệnh `list` dùng để kiểm chứng dữ liệu đã ghi); các module có sẵn `src/dates.js` (`today`, `isDate`, `daysBetween`, `formatDate`) và `src/store.js` (`readData`, `writeData`).
- **Produces:**
  - `src/commands/add.js` export `addCommand(args)` trả `{ code: 0, lines }` hoặc `{ code: 1, errors }`.
  - `src/app.js` đăng ký `add: addCommand` vào `COMMANDS`.

**Các bước:**
1. Tạo `src/commands/add.js` cài đặt `addCommand(args)` kiểm lỗi theo đúng 5 thứ tự trong `docs/contract.md`:
   - (1) `args.length < 3` -> `{ code: 1, errors: ['Cách dùng: node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]'] }`.
   - (2) `!isDate(args[0])` -> `{ code: 1, errors: ['Ngày không hợp lệ: ' + args[0]] }`.
   - (3) `daysBetween(today(), args[0]) > 0` -> `{ code: 1, errors: ['Không ghi khoản chi cho ngày sau hôm nay: ' + formatDate(args[0])] }`.
   - (4) `const amount = parsePositiveAmount(args[1]); if (amount === null)` -> `{ code: 1, errors: ['Số tiền không hợp lệ: ' + args[1]] }`.
   - (5) Đọc `categories = readData('categories')`, tìm bằng `findCategoryByCode(categories, args[2])`; không thấy -> `{ code: 1, errors: ['Không có danh mục ' + trimInput(args[2])] }`.
   - Khi hợp lệ: đọc `transactions = readData('transactions')`, sinh mã `code = nextTransactionCode(transactions)`, nối ghi chú `note = args.slice(3).join(' ')`, thêm phần tử `{ code, date: args[0], amount, category: category.code, note }` vào bản sao mảng rồi gọi `writeData('transactions', updated)`. Trả `{ code: 0, lines: ['Đã thêm ' + code + ': ' + formatDate(args[0]) + ', ' + category.name + ', ' + formatMoney(amount)] }`.
2. Sửa `src/app.js` import `addCommand` từ `./commands/add` và đăng ký `add: addCommand` trong `COMMANDS`.
3. Kiểm tra Tiêu chí #2 (ghi khoản chi hợp lệ có ghi chú nhiều từ):
   - Run: `node scripts/try.js add 2026-12-18 35000 an-uong Cơm trưa`
   - Expected: In `Đã thêm GD017: 18/12/2026, Ăn uống, 35.000 đ`, dòng cuối `mã thoát 0`.
4. Kiểm tra Tiêu chí #3 (không ghi chú, mã danh mục viết hoa, kiểm tra lưu qua `list` mặc định tháng hiện tại):
   - Run: `node scripts/try.js add 2026-12-18 20000 AN-UONG + list`
   - Expected: Lệnh 1 in `Đã thêm GD017: 18/12/2026, Ăn uống, 20.000 đ` và `mã thoát 0`; lệnh 2 có các dòng cuối `GD016 | 18/12 | Ăn uống | 25.000 đ | Bánh mì`, `GD017 | 18/12 | Ăn uống | 20.000 đ | -`, `Tổng: 1.530.000 đ (14 khoản)` và `mã thoát 0`.
5. Kiểm tra Tiêu chí #4 (ghi khoản chi cho ngày thuộc tháng trước vẫn hợp lệ và tăng mã tiếp theo):
   - Run: `node scripts/try.js add 2026-11-29 50000 an-uong Bữa tối + list 2026-11`
   - Expected: Lệnh 1 in `Đã thêm GD017: 29/11/2026, Ăn uống, 50.000 đ` và `mã thoát 0`; lệnh 2 có `GD017 | 29/11 | Ăn uống | 50.000 đ | Bữa tối` và `Tổng: 245.000 đ (4 khoản)` và `mã thoát 0`.
6. Kiểm tra các tiêu chí lỗi của `add` (Tiêu chí #5 đến #10):
   - Run: `node scripts/try.js add 2026-12-18 35000`
   - Expected: (Tiêu chí #5) In `Cách dùng: node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js add 2026-02-30 35k an-vat`
   - Expected: (Tiêu chí #6) In `Ngày không hợp lệ: 2026-02-30`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js add 2026-12-19 35000 an-uong`
   - Expected: (Tiêu chí #7) In `Không ghi khoản chi cho ngày sau hôm nay: 19/12/2026`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js add 2026-12-18 35k an-uong`
   - Expected: (Tiêu chí #8) In `Số tiền không hợp lệ: 35k`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js add 2026-12-18 0 an-uong`
   - Expected: (Tiêu chí #9) In `Số tiền không hợp lệ: 0`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js add 2026-12-18 35000 an-vat`
   - Expected: (Tiêu chí #10) In `Không có danh mục an-vat`, dòng cuối `mã thoát 1`.
7. Kiểm tra nhóm ca hợp đồng của `add`:
   - Run: `node --test --test-name-pattern="^add:" test/contract.test.js`
   - Expected: Kết quả TAP có `# tests 7`, `# pass 7`, `# fail 0`, mã thoát `0`.
8. Dừng lại để người dùng đọc diff và xác nhận trước khi chuyển sang Task 5.

### Task 5: Cài đặt lệnh `delete`

**Files:**
- Create: `src/commands/delete.js`
- Modify: `src/app.js`

**Interfaces:**
- **Consumes:** Task 1 (`src/helpers.js`: `formatMonth`, `trimInput`, `currentMonth`, `findTransactionByCode`); Task 2 (`src/app.js`: bảng điều phối `COMMANDS`, lệnh `list` dùng để kiểm chứng dữ liệu sau xóa); module có sẵn `src/store.js` (`readData`, `writeData`).
- **Produces:**
  - `src/commands/delete.js` export `deleteCommand(args)` trả `{ code: 0, lines }` hoặc `{ code: 1, errors }`.
  - `src/app.js` đăng ký `delete: deleteCommand` vào `COMMANDS`.

**Các bước:**
1. Tạo `src/commands/delete.js` cài đặt `deleteCommand(args)` kiểm lỗi theo đúng 3 thứ tự trong `docs/contract.md`:
   - (1) `args.length !== 1 || trimInput(args[0]) === ''` -> `{ code: 1, errors: ['Cách dùng: node src/app.js delete <mã khoản chi>'] }`.
   - (2) Đọc `transactions = readData('transactions')`, tìm vị trí bằng `findTransactionByCode(transactions, args[0])`; nếu `-1` -> `{ code: 1, errors: ['Không có khoản chi ' + trimInput(args[0])] }`.
   - (3) Lấy `tx = transactions[index]` và `txMonth = tx.date.slice(0, 7)`. Nếu `txMonth !== currentMonth()` -> `{ code: 1, errors: ['Không xóa được ' + tx.code + ': khoản chi tháng ' + formatMonth(txMonth) + ' đã chốt'] }` (không ghi dữ liệu).
   - Khi hợp lệ: loại phần tử tại `index`, gọi `writeData('transactions', remaining)` và trả `{ code: 0, lines: ['Đã xóa ' + tx.code] }`.
2. Sửa `src/app.js` import `deleteCommand` từ `./commands/delete` và đăng ký `delete: deleteCommand` trong `COMMANDS`.
3. Kiểm tra Tiêu chí #18 (xóa không phân biệt hoa thường và xác nhận đã bỏ khỏi dữ liệu):
   - Run: `node scripts/try.js delete gd016 + list 2026-12`
   - Expected: Lệnh 1 in `Đã xóa GD016` và `mã thoát 0`; lệnh 2 không còn `GD016`, hai dòng cuối là `GD014 | 16/12 | Ăn uống | 30.000 đ | -` và `Tổng: 1.485.000 đ (12 khoản)` và `mã thoát 0`.
4. Kiểm tra các tiêu chí lỗi của `delete` (Tiêu chí #19 đến #22):
   - Run: `node scripts/try.js delete`
   - Expected: (Tiêu chí #19) In `Cách dùng: node src/app.js delete <mã khoản chi>`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js delete GD999`
   - Expected: (Tiêu chí #20) In `Không có khoản chi GD999`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js delete GD002`
   - Expected: (Tiêu chí #21) In `Không xóa được GD002: khoản chi tháng 11/2026 đã chốt`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js delete GD002 + list 2026-11`
   - Expected: (Tiêu chí #22) Lệnh 1 in `Không xóa được GD002: khoản chi tháng 11/2026 đã chốt` và `mã thoát 1`; lệnh 2 vẫn còn `GD002 | 28/11 | Học tập | 120.000 đ | Sách tiếng Anh` và `Tổng: 195.000 đ (3 khoản)` và `mã thoát 0`.
5. Chạy toàn bộ bộ test hợp đồng gốc sau khi hoàn thành cả 4 lệnh cố định:
   - Run: `node --test test/contract.test.js`
   - Expected: Kết quả TAP có `# tests 18`, `# pass 18`, `# fail 0`, mã thoát `0`.
6. Dừng lại để người dùng đọc diff và xác nhận trước khi chuyển sang Task 6.

### Task 6: Cài đặt lệnh `budget`, cập nhật `USAGE`, bổ sung `test/budget.test.js` và cập nhật `AGENTS.md`

**Files:**
- Create: `src/commands/budget.js`
- Modify: `src/app.js`
- Create: `test/budget.test.js`
- Modify: `AGENTS.md`

**Interfaces:**
- **Consumes:** Task 1 (`src/helpers.js`: `formatMoney`, `formatMonth`, `trimInput`, `normalizeCode`, `daysLeftInMonth`, `findCategoryByCode`, `sumByCategory`); Task 2 (`src/app.js`: mảng `USAGE`, bảng điều phối `COMMANDS` và lệnh `list`); Task 3 (lệnh `total`); Task 4 (lệnh `add`); Task 5 (lệnh `delete`); các module có sẵn `src/dates.js` (`today`) và `src/store.js` (`readData`).
- **Produces:**
  - `src/commands/budget.js` export `budgetCommand(args)` trả `{ code: 0, lines }` hoặc `{ code: 1, errors }`.
  - `src/app.js` bổ sung dòng `'  node src/app.js budget [mã danh mục]                           xem hạn mức còn lại và mức chi mỗi ngày tháng này'` vào cuối `USAGE` và đăng ký `budget: budgetCommand` vào `COMMANDS`.
  - `test/budget.test.js` dùng `node:test`, `node:assert`, `child_process.spawnSync` chạy trên bản sao tạm của `data/` qua `APP_DATA` và `TODAY`, tự động kiểm tra 21 ca bao phủ toàn bộ lệnh `budget` và các ca biên spec chưa nằm trong 18 ca gốc của `test/contract.test.js` (gồm cả khẳng định `stdout` rỗng và dữ liệu không đổi khi báo lỗi).
  - `AGENTS.md` cập nhật mục `## Lệnh` để bổ sung lệnh thử thực tế `node scripts/try.js budget` và `node scripts/try.js budget an-uong`, đồng thời cập nhật mô tả `npm test` chạy cả `test/contract.test.js` lẫn `test/budget.test.js`.

**Các bước:**
1. Tạo `src/commands/budget.js` cài đặt `budgetCommand(args)` theo đúng đặc tả trong `docs/specs/expenses.md`:
   - Kiểm lỗi theo thứ tự:
     - (1) `args.length > 1 || (args.length === 1 && trimInput(args[0]) === '')` -> `{ code: 1, errors: ['Cách dùng: node src/app.js budget [mã danh mục]'] }`.
     - (2) Đọc `categories = readData('categories')`; nếu `args.length === 1`, tìm bằng `findCategoryByCode(categories, args[0])`; không thấy -> `{ code: 1, errors: ['Không có danh mục ' + trimInput(args[0])] }`.
   - Tính cho tháng hiện tại: lấy `now = today()`, `month = now.slice(0, 7)`, `daysLeft = daysLeftInMonth(now)`.
   - Đọc `transactions = readData('transactions')`, tính `sumByCategory(transactions, month)`.
   - Viết hàm nội bộ `formatBudgetLine(label, limit, spent, daysLeft)`:
     - `diff = limit - spent`.
     - Nếu `diff >= 0`: `daily = Math.floor(diff / daysLeft / 1000) * 1000`, trả `<label>: còn <formatMoney(diff)> (<formatMoney(daily)>/ngày)`.
     - Nếu `diff < 0`: trả `<label>: vượt <formatMoney(spent - limit)>`.
   - Dòng tiêu đề: `Tháng <formatMonth(month)> (còn <daysLeft> ngày):`.
   - Nếu có tham số danh mục: trả `[header, formatBudgetLine(category.name, category.limit, spentByCategory[normalizeCode(category.code)] || 0, daysLeft)]`.
   - Nếu không có tham số: thêm từng danh mục theo thứ tự `categories.json`, rồi thêm dòng cuối `formatBudgetLine('Tổng', totalLimit, totalSpent, daysLeft)` với `totalLimit` là tổng `limit` các danh mục. Trả `{ code: 0, lines }`.
2. Sửa `src/app.js`:
   - Giữ nguyên 4 dòng lệnh hợp đồng trong `USAGE`, thêm dòng thứ 5 đúng khoảng trắng căn cột:
     `'  node src/app.js budget [mã danh mục]                           xem hạn mức còn lại và mức chi mỗi ngày tháng này'`
   - Import `budgetCommand` từ `./commands/budget` và đăng ký `budget: budgetCommand` vào `COMMANDS`.
3. Tạo `test/budget.test.js` chạy độc lập trên bản sao tạm của `data/` (mặc định `TODAY=2026-12-18`, xóa thư mục tạm trong `finally`), gồm đúng 21 ca:
   - Ca 1: `delete-all` in đủ 6 dòng `USAGE` (4 lệnh hợp đồng + `budget`) qua `stderr`, `stdout` rỗng, mã thoát `1` (Tiêu chí #1).
   - Ca 2: `add 2026-12-18 20000 AN-UONG` + `list` lưu đúng và hiện `-`, tổng `1.530.000 đ (14 khoản)` (Tiêu chí #3).
   - Ca 3: `add 2026-11-29 50000 an-uong Bữa tối` + `list 2026-11` sinh `GD017`, tổng `245.000 đ (4 khoản)` (Tiêu chí #4).
   - Ca 4: `add 2026-02-30 35k an-vat` ưu tiên báo `Ngày không hợp lệ: 2026-02-30` qua `stderr`, `stdout` rỗng, mã thoát `1` (Tiêu chí #6).
   - Ca 5: `add 2026-12-18 0 an-uong` báo `Số tiền không hợp lệ: 0`, mã thoát `1` (Tiêu chí #9).
   - Ca 6: `total` bỏ trống tháng trả đúng kết quả tháng `12/2026` (Tiêu chí #16).
   - Ca 7: `total 12-2026` báo `Tháng không hợp lệ: 12-2026`, mã thoát `1` (Tiêu chí #17).
   - Ca 8: `delete gd016` + `list 2026-12` xóa thành công `GD016`, còn `1.485.000 đ (12 khoản)` (Tiêu chí #18).
   - Ca 9: `delete` thiếu tham số báo `Cách dùng: node src/app.js delete <mã khoản chi>`, mã thoát `1` (Tiêu chí #19).
   - Ca 10: `delete GD002` + `list 2026-11` báo lỗi tháng đã chốt ở lệnh 1 (mã thoát `1`) và giữ nguyên 3 khoản tháng `11/2026` ở lệnh 2 (Tiêu chí #22).
   - Ca 11: `budget` in đủ 7 dòng cả tháng hiện tại (Tiêu chí #23).
   - Ca 12: `budget an-uong` in đúng 2 dòng cho `Ăn uống` (Tiêu chí #24).
   - Ca 13: `budget "  AN-UONG  "` không phân biệt hoa thường và bỏ khoảng trắng hai đầu (Tiêu chí #25).
   - Ca 14: `budget di-lai` in `Đi lại: vượt 10.000 đ` không có mức/ngày (Tiêu chí #26).
   - Ca 15: `add 2026-12-18 150000 hoc-tap Mua sách` + `budget hoc-tap` in `Học tập: còn 0 đ (0 đ/ngày)` (Tiêu chí #27).
   - Ca 16: `add 2026-12-18 105000 khac Đồ dùng` + `budget khac` in `Khác: còn 5.000 đ (0 đ/ngày)` (Tiêu chí #28).
   - Ca 17: `add 2026-12-18 1400000 an-uong Mua đồ` + `budget` in `Ăn uống: vượt 230.000 đ` và `Tổng: vượt 10.000 đ` (Tiêu chí #29).
   - Ca 18: `budget an-uong` với `TODAY=2026-12-31` in `Tháng 12/2026 (còn 1 ngày):` và `Ăn uống: còn 1.170.000 đ (1.170.000 đ/ngày)` (biên ngày cuối tháng).
   - Ca 19: `budget an-vat` báo `Không có danh mục an-vat`, `stdout` rỗng, mã thoát `1` (Tiêu chí #30).
   - Ca 20: `budget an-uong 2026-12` báo `Cách dùng: node src/app.js budget [mã danh mục]`, mã thoát `1` (Tiêu chí #31).
   - Ca 21: `budget "   "` báo `Cách dùng: node src/app.js budget [mã danh mục]`, mã thoát `1` (biên tham số chỉ gồm khoảng trắng).
4. Cập nhật mục `## Lệnh` trong `AGENTS.md`: bổ sung lệnh thử `node scripts/try.js budget` và `node scripts/try.js budget an-uong` (chạy thử xem hạn mức còn lại và mức chi mỗi ngày tháng hiện tại trên bản sao `data/`) và cập nhật mô tả `npm test` chạy cả `test/contract.test.js` (18 ca) lẫn `test/budget.test.js` (21 ca).
5. Kiểm tra Tiêu chí #1 (khối `USAGE` đủ 4 lệnh hợp đồng và lệnh mới `budget`):
   - Run: `node scripts/try.js delete-all`
   - Expected: In đúng 6 dòng gồm `Cách dùng:`, `  node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]   ghi một khoản chi`, `  node src/app.js list [YYYY-MM]                                 các khoản chi của tháng`, `  node src/app.js total [YYYY-MM]                                tổng theo danh mục so với hạn mức`, `  node src/app.js delete <mã khoản chi>                          xóa một khoản chi của tháng này`, `  node src/app.js budget [mã danh mục]                           xem hạn mức còn lại và mức chi mỗi ngày tháng này`, dòng cuối `mã thoát 1`.
6. Kiểm tra các tiêu chí hiển thị của `budget` (Tiêu chí #23 đến #26):
   - Run: `node scripts/try.js budget`
   - Expected: (Tiêu chí #23) In đúng 7 dòng: `Tháng 12/2026 (còn 14 ngày):`, `Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)`, `Đi lại: vượt 10.000 đ`, `Học tập: còn 150.000 đ (10.000 đ/ngày)`, `Giải trí: vượt 30.000 đ`, `Khác: còn 110.000 đ (7.000 đ/ngày)`, `Tổng: còn 1.390.000 đ (99.000 đ/ngày)`, dòng cuối `mã thoát 0`.
   - Run: `node scripts/try.js budget an-uong`
   - Expected: (Tiêu chí #24) In `Tháng 12/2026 (còn 14 ngày):` và `Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)`, dòng cuối `mã thoát 0`.
   - Run: `node scripts/try.js budget AN-UONG`
   - Expected: (Tiêu chí #25) In `Tháng 12/2026 (còn 14 ngày):` và `Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)`, dòng cuối `mã thoát 0`.
   - Run: `node scripts/try.js budget di-lai`
   - Expected: (Tiêu chí #26) In `Tháng 12/2026 (còn 14 ngày):` và `Đi lại: vượt 10.000 đ`, dòng cuối `mã thoát 0`.
7. Kiểm tra các trường hợp biên của `budget` (Tiêu chí #27, #28, #29 và biên ngày cuối tháng `TODAY=2026-12-31`):
   - Run: `node scripts/try.js add 2026-12-18 150000 hoc-tap Mua sách + budget hoc-tap`
   - Expected: (Tiêu chí #27) Lệnh 1 in `Đã thêm GD017: 18/12/2026, Học tập, 150.000 đ` (`mã thoát 0`); lệnh 2 in `Tháng 12/2026 (còn 14 ngày):` và `Học tập: còn 0 đ (0 đ/ngày)` (`mã thoát 0`).
   - Run: `node scripts/try.js add 2026-12-18 105000 khac Đồ dùng + budget khac`
   - Expected: (Tiêu chí #28) Lệnh 1 in `Đã thêm GD017: 18/12/2026, Khác, 105.000 đ` (`mã thoát 0`); lệnh 2 in `Tháng 12/2026 (còn 14 ngày):` và `Khác: còn 5.000 đ (0 đ/ngày)` (`mã thoát 0`).
   - Run: `node scripts/try.js add 2026-12-18 1400000 an-uong Mua đồ + budget`
   - Expected: (Tiêu chí #29) Lệnh 1 in `Đã thêm GD017: 18/12/2026, Ăn uống, 1.400.000 đ` (`mã thoát 0`); lệnh 2 có `Tháng 12/2026 (còn 14 ngày):`, `Ăn uống: vượt 230.000 đ`, `Tổng: vượt 10.000 đ` (`mã thoát 0`).
   - Run: `node -e "const { spawnSync } = require('child_process'); const r = spawnSync(process.execPath, ['scripts/try.js', 'budget', 'an-uong'], { env: { ...process.env, TODAY: '2026-12-31' }, encoding: 'utf8' }); process.stdout.write(r.stdout + r.stderr); process.exitCode = r.status;"`
   - Expected: (Biên ngày cuối tháng) In `Tháng 12/2026 (còn 1 ngày):` và `Ăn uống: còn 1.170.000 đ (1.170.000 đ/ngày)`, dòng cuối `mã thoát 0`.
8. Kiểm tra các tiêu chí lỗi của `budget` (Tiêu chí #30, #31 và tham số chỉ gồm khoảng trắng):
   - Run: `node scripts/try.js budget an-vat`
   - Expected: (Tiêu chí #30) In `Không có danh mục an-vat`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js budget an-uong 2026-12`
   - Expected: (Tiêu chí #31) In `Cách dùng: node src/app.js budget [mã danh mục]`, dòng cuối `mã thoát 1`.
   - Run: `node scripts/try.js budget "   "`
   - Expected: (Biên tham số chỉ gồm khoảng trắng) In `Cách dùng: node src/app.js budget [mã danh mục]`, dòng cuối `mã thoát 1`.
9. Chạy riêng bộ test hợp đồng gốc, bộ test `test/budget.test.js` và lệnh `npm test` tổng hợp:
   - Run: `node --test test/contract.test.js`
   - Expected: Kết quả TAP có `# tests 18`, `# pass 18`, `# fail 0`, mã thoát `0`.
   - Run: `node --test test/budget.test.js`
   - Expected: Kết quả TAP có `# tests 21`, `# pass 21`, `# fail 0`, mã thoát `0`.
   - Run: `npm test`
   - Expected: Kết quả TAP có `# tests 39`, `# pass 39`, `# fail 0`, mã thoát `0`.
10. Kiểm tra mục `## Lệnh` trong `AGENTS.md` đã bổ sung `budget` và các tệp cố định cùng thư mục `data/` không bị thay đổi:
    - Run: `node -e "const fs = require('fs'); const s = fs.readFileSync('AGENTS.md', 'utf8'); const cmd = s.split('## Cấu trúc thư mục')[0]; console.log(cmd.includes('budget'));"`
    - Expected: In `true`, mã thoát `0`.
    - Run: `git status --short -- data/ docs/contract.md test/contract.test.js scripts/try.js package.json docs/specs/expenses.md`
    - Expected: Không có dòng đầu ra nào (chuỗi rỗng), mã thoát `0`.
11. Dừng lại để người dùng đọc diff và rà soát toàn bộ thay đổi.
