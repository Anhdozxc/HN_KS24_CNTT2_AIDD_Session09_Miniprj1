// Bộ test bổ sung (21 ca): kiểm tra lệnh budget và các ca biên spec chưa nằm trong test/contract.test.js.
// Chạy trên bản sao tạm của data/ qua APP_DATA và TODAY (mặc định 2026-12-18), dữ liệu thật không đổi.
// Chạy: node --test test/budget.test.js   hoặc   npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const APP = path.join(ROOT, 'src', 'app.js');

function splitLines(text) {
  const result = String(text || '').replace(/\r\n/g, '\n').split('\n').map((line) => line.trimEnd());
  while (result.length && result[result.length - 1] === '') result.pop();
  return result;
}

function readSnapshot(dataDir) {
  return {
    categories: fs.readFileSync(path.join(dataDir, 'categories.json'), 'utf8'),
    transactions: fs.readFileSync(path.join(dataDir, 'transactions.json'), 'utf8'),
  };
}

function runSteps(commandList, today) {
  const clone = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-test-'));
  fs.cpSync(path.join(ROOT, 'data'), clone, { recursive: true });
  const env = { ...process.env, APP_DATA: clone, TODAY: today || '2026-12-18' };
  try {
    const results = [];
    for (const args of commandList) {
      const before = readSnapshot(clone);
      const r = spawnSync(process.execPath, [APP, ...args], { encoding: 'utf8', env, timeout: 20000 });
      const after = readSnapshot(clone);
      results.push({
        code: r.status,
        output: splitLines(r.stdout),
        errors: splitLines(r.stderr),
        dataUnchanged: before.categories === after.categories && before.transactions === after.transactions,
      });
    }
    return results;
  } finally {
    fs.rmSync(clone, { recursive: true, force: true });
  }
}

const DECEMBER_LINES = [
  'GD004 | 01/12 | Ăn uống | 35.000 đ | Bún chả',
  'GD005 | 02/12 | Đi lại | 200.000 đ | Đổ xăng',
  'GD006 | 03/12 | Giải trí | 250.000 đ | Vé xem phim',
  'GD007 | 05/12 | Ăn uống | 40.000 đ | Cơm trưa',
  'GD008 | 07/12 | Học tập | 350.000 đ | Khóa học online',
  'GD009 | 08/12 | Giải trí | 180.000 đ | Hát karaoke',
  'GD010 | 10/12 | Ăn uống | 155.000 đ | Lẩu cùng lớp',
  'GD015 | 11/12 | Đi lại | 50.000 đ | Đổ xăng',
  'GD011 | 12/12 | Khác | 90.000 đ | Cắt tóc',
  'GD012 | 14/12 | Đi lại | 60.000 đ | Gửi xe tháng 12',
  'GD013 | 15/12 | Ăn uống | 45.000 đ | Cơm trưa',
  'GD014 | 16/12 | Ăn uống | 30.000 đ | -',
  'GD016 | 18/12 | Ăn uống | 25.000 đ | Bánh mì',
];

const EXPECTED_USAGE = [
  'Cách dùng:',
  '  node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]   ghi một khoản chi',
  '  node src/app.js list [YYYY-MM]                                 các khoản chi của tháng',
  '  node src/app.js total [YYYY-MM]                                tổng theo danh mục so với hạn mức',
  '  node src/app.js delete <mã khoản chi>                          xóa một khoản chi của tháng này',
  '  node src/app.js budget [mã danh mục]                           xem hạn mức còn lại và mức chi mỗi ngày tháng này',
];

test('Ca 1: lệnh lạ in đủ 6 dòng USAGE qua stderr, stdout rỗng, mã thoát 1', () => {
  const [res] = runSteps([['delete-all']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, EXPECTED_USAGE);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 2: add không ghi chú với mã danh mục viết hoa và xem lại bằng list mặc định', () => {
  const [added, listed] = runSteps([
    ['add', '2026-12-18', '20000', 'AN-UONG'],
    ['list'],
  ]);
  assert.strictEqual(added.code, 0);
  assert.deepStrictEqual(added.errors, []);
  assert.deepStrictEqual(added.output, ['Đã thêm GD017: 18/12/2026, Ăn uống, 20.000 đ']);
  assert.strictEqual(listed.code, 0);
  assert.deepStrictEqual(listed.errors, []);
  assert.deepStrictEqual(listed.output, [
    ...DECEMBER_LINES,
    'GD017 | 18/12 | Ăn uống | 20.000 đ | -',
    'Tổng: 1.530.000 đ (14 khoản)',
  ]);
});

test('Ca 3: add khoản chi thuộc tháng trước vẫn hợp lệ và tăng mã GD017', () => {
  const [added, listed] = runSteps([
    ['add', '2026-11-29', '50000', 'an-uong', 'Bữa', 'tối'],
    ['list', '2026-11'],
  ]);
  assert.strictEqual(added.code, 0);
  assert.deepStrictEqual(added.errors, []);
  assert.deepStrictEqual(added.output, ['Đã thêm GD017: 29/11/2026, Ăn uống, 50.000 đ']);
  assert.strictEqual(listed.code, 0);
  assert.deepStrictEqual(listed.errors, []);
  assert.deepStrictEqual(listed.output, [
    'GD001 | 25/11 | Ăn uống | 45.000 đ | Cơm trưa',
    'GD002 | 28/11 | Học tập | 120.000 đ | Sách tiếng Anh',
    'GD017 | 29/11 | Ăn uống | 50.000 đ | Bữa tối',
    'GD003 | 30/11 | Đi lại | 30.000 đ | Xe buýt',
    'Tổng: 245.000 đ (4 khoản)',
  ]);
});

test('Ca 4: add ưu tiên báo lỗi ngày không hợp lệ trước lỗi tiền và danh mục', () => {
  const [res] = runSteps([['add', '2026-02-30', '35k', 'an-vat']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Ngày không hợp lệ: 2026-02-30']);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 5: add báo lỗi số tiền bằng 0 và không đổi dữ liệu', () => {
  const [res] = runSteps([['add', '2026-12-18', '0', 'an-uong']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Số tiền không hợp lệ: 0']);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 6: total bỏ trống tháng mặc định trả kết quả tháng 12/2026', () => {
  const [res] = runSteps([['total']]);
  assert.strictEqual(res.code, 0);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.output, [
    'Ăn uống: 330.000 / 1.500.000 đ (22%)',
    'Đi lại: 310.000 / 300.000 đ (103%) vượt hạn mức',
    'Học tập: 350.000 / 500.000 đ (70%)',
    'Giải trí: 430.000 / 400.000 đ (108%) vượt hạn mức',
    'Khác: 90.000 / 200.000 đ (45%)',
    'Tổng: 1.510.000 đ',
  ]);
});

test('Ca 7: total báo lỗi tháng sai định dạng 12-2026', () => {
  const [res] = runSteps([['total', '12-2026']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Tháng không hợp lệ: 12-2026']);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 8: delete không phân biệt hoa thường gd016 và cập nhật danh sách tháng 12/2026', () => {
  const [deleted, listed] = runSteps([
    ['delete', 'gd016'],
    ['list', '2026-12'],
  ]);
  assert.strictEqual(deleted.code, 0);
  assert.deepStrictEqual(deleted.errors, []);
  assert.deepStrictEqual(deleted.output, ['Đã xóa GD016']);
  assert.strictEqual(listed.code, 0);
  assert.deepStrictEqual(listed.errors, []);
  assert.deepStrictEqual(listed.output, [
    ...DECEMBER_LINES.slice(0, -1),
    'Tổng: 1.485.000 đ (12 khoản)',
  ]);
});

test('Ca 9: delete thiếu tham số báo đúng câu cách dùng', () => {
  const [res] = runSteps([['delete']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Cách dùng: node src/app.js delete <mã khoản chi>']);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 10: delete khoản chi tháng đã chốt báo lỗi và giữ nguyên dữ liệu tháng 11/2026', () => {
  const [deleted, listed] = runSteps([
    ['delete', 'GD002'],
    ['list', '2026-11'],
  ]);
  assert.strictEqual(deleted.code, 1);
  assert.deepStrictEqual(deleted.output, []);
  assert.deepStrictEqual(deleted.errors, ['Không xóa được GD002: khoản chi tháng 11/2026 đã chốt']);
  assert.strictEqual(deleted.dataUnchanged, true);
  assert.strictEqual(listed.code, 0);
  assert.deepStrictEqual(listed.errors, []);
  assert.deepStrictEqual(listed.output, [
    'GD001 | 25/11 | Ăn uống | 45.000 đ | Cơm trưa',
    'GD002 | 28/11 | Học tập | 120.000 đ | Sách tiếng Anh',
    'GD003 | 30/11 | Đi lại | 30.000 đ | Xe buýt',
    'Tổng: 195.000 đ (3 khoản)',
  ]);
});

test('Ca 11: budget in đủ 7 dòng cả tháng hiện tại', () => {
  const [res] = runSteps([['budget']]);
  assert.strictEqual(res.code, 0);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)',
    'Đi lại: vượt 10.000 đ',
    'Học tập: còn 150.000 đ (10.000 đ/ngày)',
    'Giải trí: vượt 30.000 đ',
    'Khác: còn 110.000 đ (7.000 đ/ngày)',
    'Tổng: còn 1.390.000 đ (99.000 đ/ngày)',
  ]);
});

test('Ca 12: budget an-uong in đúng 2 dòng cho danh mục Ăn uống', () => {
  const [res] = runSteps([['budget', 'an-uong']]);
  assert.strictEqual(res.code, 0);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)',
  ]);
});

test('Ca 13: budget không phân biệt hoa thường và bỏ khoảng trắng hai đầu', () => {
  const [res] = runSteps([['budget', '  AN-UONG  ']]);
  assert.strictEqual(res.code, 0);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Ăn uống: còn 1.170.000 đ (83.000 đ/ngày)',
  ]);
});

test('Ca 14: budget di-lai in vượt hạn mức không kèm mức mỗi ngày', () => {
  const [res] = runSteps([['budget', 'di-lai']]);
  assert.strictEqual(res.code, 0);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Đi lại: vượt 10.000 đ',
  ]);
});

test('Ca 15: biên budget khi danh mục còn đúng 0 đ', () => {
  const [added, budgeted] = runSteps([
    ['add', '2026-12-18', '150000', 'hoc-tap', 'Mua', 'sách'],
    ['budget', 'hoc-tap'],
  ]);
  assert.strictEqual(added.code, 0);
  assert.deepStrictEqual(added.errors, []);
  assert.deepStrictEqual(added.output, ['Đã thêm GD017: 18/12/2026, Học tập, 150.000 đ']);
  assert.strictEqual(budgeted.code, 0);
  assert.deepStrictEqual(budgeted.errors, []);
  assert.deepStrictEqual(budgeted.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Học tập: còn 0 đ (0 đ/ngày)',
  ]);
});

test('Ca 16: biên budget khi danh mục còn ít hơn 1.000 đ mỗi ngày', () => {
  const [added, budgeted] = runSteps([
    ['add', '2026-12-18', '105000', 'khac', 'Đồ', 'dùng'],
    ['budget', 'khac'],
  ]);
  assert.strictEqual(added.code, 0);
  assert.deepStrictEqual(added.errors, []);
  assert.deepStrictEqual(added.output, ['Đã thêm GD017: 18/12/2026, Khác, 105.000 đ']);
  assert.strictEqual(budgeted.code, 0);
  assert.deepStrictEqual(budgeted.errors, []);
  assert.deepStrictEqual(budgeted.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Khác: còn 5.000 đ (0 đ/ngày)',
  ]);
});

test('Ca 17: biên budget khi tổng chi cả tháng vượt tổng hạn mức', () => {
  const [added, budgeted] = runSteps([
    ['add', '2026-12-18', '1400000', 'an-uong', 'Mua', 'đồ'],
    ['budget'],
  ]);
  assert.strictEqual(added.code, 0);
  assert.deepStrictEqual(added.errors, []);
  assert.deepStrictEqual(added.output, ['Đã thêm GD017: 18/12/2026, Ăn uống, 1.400.000 đ']);
  assert.strictEqual(budgeted.code, 0);
  assert.deepStrictEqual(budgeted.errors, []);
  assert.deepStrictEqual(budgeted.output, [
    'Tháng 12/2026 (còn 14 ngày):',
    'Ăn uống: vượt 230.000 đ',
    'Đi lại: vượt 10.000 đ',
    'Học tập: còn 150.000 đ (10.000 đ/ngày)',
    'Giải trí: vượt 30.000 đ',
    'Khác: còn 110.000 đ (7.000 đ/ngày)',
    'Tổng: vượt 10.000 đ',
  ]);
});

test('Ca 18: biên ngày cuối tháng TODAY=2026-12-31 tính còn 1 ngày', () => {
  const [res] = runSteps([['budget', 'an-uong']], '2026-12-31');
  assert.strictEqual(res.code, 0);
  assert.deepStrictEqual(res.errors, []);
  assert.deepStrictEqual(res.output, [
    'Tháng 12/2026 (còn 1 ngày):',
    'Ăn uống: còn 1.170.000 đ (1.170.000 đ/ngày)',
  ]);
});

test('Ca 19: budget danh mục không tồn tại báo lỗi qua stderr và stdout rỗng', () => {
  const [res] = runSteps([['budget', 'an-vat']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Không có danh mục an-vat']);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 20: budget truyền thừa tham số báo đúng câu cách dùng', () => {
  const [res] = runSteps([['budget', 'an-uong', '2026-12']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Cách dùng: node src/app.js budget [mã danh mục]']);
  assert.strictEqual(res.dataUnchanged, true);
});

test('Ca 21: biên budget tham số chỉ gồm khoảng trắng báo đúng câu cách dùng', () => {
  const [res] = runSteps([['budget', '   ']]);
  assert.strictEqual(res.code, 1);
  assert.deepStrictEqual(res.output, []);
  assert.deepStrictEqual(res.errors, ['Cách dùng: node src/app.js budget [mã danh mục]']);
  assert.strictEqual(res.dataUnchanged, true);
});
