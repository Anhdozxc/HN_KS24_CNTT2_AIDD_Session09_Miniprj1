// Lệnh total [YYYY-MM]: tổng chi theo danh mục so với hạn mức của một tháng.
const { readData } = require('../store');
const {
  formatAmount,
  formatMoney,
  normalizeCode,
  isMonth,
  currentMonth,
  roundPercent,
  sumByCategory,
} = require('../helpers');

function totalCommand(args) {
  if (args.length > 1) {
    return { code: 1, errors: ['Cách dùng: node src/app.js total [YYYY-MM]'] };
  }

  let month;
  if (args.length === 0) {
    month = currentMonth();
  } else {
    if (!isMonth(args[0])) {
      return { code: 1, errors: [`Tháng không hợp lệ: ${args[0]}`] };
    }
    month = args[0];
  }

  const categories = readData('categories');
  const transactions = readData('transactions');
  const { spentByCategory, totalSpent } = sumByCategory(transactions, month);

  const lines = categories.map((cat) => {
    const key = normalizeCode(cat.code);
    const spent = Object.prototype.hasOwnProperty.call(spentByCategory, key) ? spentByCategory[key] : 0;
    const percent = roundPercent(spent, cat.limit);
    const overTag = spent > cat.limit ? ' vượt hạn mức' : '';
    return `${cat.name}: ${formatAmount(spent)} / ${formatMoney(cat.limit)} (${percent}%)${overTag}`;
  });
  lines.push(`Tổng: ${formatMoney(totalSpent)}`);
  return { code: 0, lines };
}

module.exports = { totalCommand };
