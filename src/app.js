// Sổ chi tiêu cá nhân. Chạy: node src/app.js <lệnh> [tham số]
// Hợp đồng các lệnh (kết quả in ra, câu lỗi, mã thoát): docs/contract.md.
const { addCommand } = require('./commands/add');
const { listCommand } = require('./commands/list');
const { totalCommand } = require('./commands/total');
const { deleteCommand } = require('./commands/delete');
const { budgetCommand } = require('./commands/budget');

const USAGE = [
  'Cách dùng:',
  '  node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]   ghi một khoản chi',
  '  node src/app.js list [YYYY-MM]                                 các khoản chi của tháng',
  '  node src/app.js total [YYYY-MM]                                tổng theo danh mục so với hạn mức',
  '  node src/app.js delete <mã khoản chi>                          xóa một khoản chi của tháng này',
  '  node src/app.js budget [mã danh mục]                           xem hạn mức còn lại và mức chi mỗi ngày tháng này',
];

const COMMANDS = {
  add: addCommand,
  list: listCommand,
  total: totalCommand,
  delete: deleteCommand,
  budget: budgetCommand,
};

// Chạy một lệnh. params: mảng chữ sau "node src/app.js", ví dụ ['list', '2026-12'].
// Trả { code: mã thoát, lines: các dòng in ra màn hình (console.log), errors: các dòng báo lỗi (console.error) }.
function run(params) {
  if (!Array.isArray(params) || params.length === 0) {
    return { code: 1, errors: USAGE };
  }
  const [command, ...args] = params;
  if (!Object.prototype.hasOwnProperty.call(COMMANDS, command)) {
    return { code: 1, errors: USAGE };
  }
  return COMMANDS[command](args);
}

if (require.main === module) {
  const result = run(process.argv.slice(2));
  if (result.lines) console.log(result.lines.join('\n'));
  if (result.errors) console.error(result.errors.join('\n'));
  process.exitCode = result.code;
}

module.exports = { run, USAGE };
