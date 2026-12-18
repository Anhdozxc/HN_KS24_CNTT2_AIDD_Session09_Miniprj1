// Lệnh list [YYYY-MM]: liệt kê các khoản chi của một tháng theo ngày và mã.
const { readData } = require('../store');
const {
  formatMoney,
  formatShortDate,
  formatMonth,
  normalizeCode,
  isMonth,
  currentMonth,
  sortTransactions,
  sumByCategory,
} = require('../helpers');

function listCommand(args) {
  if (args.length > 1) {
    return { code: 1, errors: ['Cách dùng: node src/app.js list [YYYY-MM]'] };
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
  const categoryNames = Object.create(null);
  for (const cat of categories) {
    categoryNames[normalizeCode(cat.code)] = cat.name;
  }

  const { items, totalSpent } = sumByCategory(transactions, month);
  if (items.length === 0) {
    return { code: 0, lines: [`Tháng ${formatMonth(month)} chưa có khoản chi nào`] };
  }

  const sorted = sortTransactions(items);
  const lines = sorted.map((tx) => {
    const categoryName = categoryNames[normalizeCode(tx.category)] || tx.category;
    const note = tx.note && String(tx.note).trim() !== '' ? tx.note : '-';
    return `${tx.code} | ${formatShortDate(tx.date)} | ${categoryName} | ${formatMoney(tx.amount)} | ${note}`;
  });
  lines.push(`Tổng: ${formatMoney(totalSpent)} (${items.length} khoản)`);
  return { code: 0, lines };
}

module.exports = { listCommand };
