// Lệnh add <ngày> <số tiền> <mã danh mục> [ghi chú]: ghi một khoản chi mới.
const { today, isDate, daysBetween, formatDate } = require('../dates');
const { readData, writeData } = require('../store');
const {
  formatMoney,
  trimInput,
  parsePositiveAmount,
  findCategoryByCode,
  nextTransactionCode,
} = require('../helpers');

function addCommand(args) {
  if (args.length < 3) {
    return { code: 1, errors: ['Cách dùng: node src/app.js add <ngày> <số tiền> <mã danh mục> [ghi chú]'] };
  }

  const [date, rawAmount, rawCategory, ...noteParts] = args;

  if (!isDate(date)) {
    return { code: 1, errors: [`Ngày không hợp lệ: ${date}`] };
  }

  if (daysBetween(today(), date) > 0) {
    return { code: 1, errors: [`Không ghi khoản chi cho ngày sau hôm nay: ${formatDate(date)}`] };
  }

  const amount = parsePositiveAmount(rawAmount);
  if (amount === null) {
    return { code: 1, errors: [`Số tiền không hợp lệ: ${rawAmount}`] };
  }

  const categories = readData('categories');
  const category = findCategoryByCode(categories, rawCategory);
  if (!category) {
    return { code: 1, errors: [`Không có danh mục ${trimInput(rawCategory)}`] };
  }

  const transactions = readData('transactions');
  const code = nextTransactionCode(transactions);
  const note = noteParts.join(' ');
  const updated = [
    ...transactions,
    { code, date, amount, category: category.code, note },
  ];
  writeData('transactions', updated);

  return {
    code: 0,
    lines: [`Đã thêm ${code}: ${formatDate(date)}, ${category.name}, ${formatMoney(amount)}`],
  };
}

module.exports = { addCommand };
