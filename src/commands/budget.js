// Lệnh budget [mã danh mục]: xem hạn mức còn lại và mức chi mỗi ngày trong tháng hiện tại.
const { today } = require('../dates');
const { readData } = require('../store');
const {
  formatMoney,
  formatMonth,
  trimInput,
  normalizeCode,
  daysLeftInMonth,
  findCategoryByCode,
  sumByCategory,
} = require('../helpers');

function formatBudgetLine(label, limit, spent, daysLeft) {
  const diff = limit - spent;
  if (diff >= 0) {
    const daily = Math.floor(diff / daysLeft / 1000) * 1000;
    return `${label}: còn ${formatMoney(diff)} (${formatMoney(daily)}/ngày)`;
  }
  return `${label}: vượt ${formatMoney(spent - limit)}`;
}

function budgetCommand(args) {
  if (args.length > 1 || (args.length === 1 && trimInput(args[0]) === '')) {
    return { code: 1, errors: ['Cách dùng: node src/app.js budget [mã danh mục]'] };
  }

  const categories = readData('categories');
  let selectedCategory = null;
  if (args.length === 1) {
    selectedCategory = findCategoryByCode(categories, args[0]);
    if (!selectedCategory) {
      return { code: 1, errors: [`Không có danh mục ${trimInput(args[0])}`] };
    }
  }

  const now = today();
  const month = now.slice(0, 7);
  const daysLeft = daysLeftInMonth(now);
  const transactions = readData('transactions');
  const { spentByCategory, totalSpent } = sumByCategory(transactions, month);

  const header = `Tháng ${formatMonth(month)} (còn ${daysLeft} ngày):`;
  if (selectedCategory) {
    const key = normalizeCode(selectedCategory.code);
    const spent = Object.prototype.hasOwnProperty.call(spentByCategory, key) ? spentByCategory[key] : 0;
    return {
      code: 0,
      lines: [header, formatBudgetLine(selectedCategory.name, selectedCategory.limit, spent, daysLeft)],
    };
  }

  const lines = [header];
  let totalLimit = 0;
  for (const cat of categories) {
    const key = normalizeCode(cat.code);
    const spent = Object.prototype.hasOwnProperty.call(spentByCategory, key) ? spentByCategory[key] : 0;
    totalLimit += cat.limit;
    lines.push(formatBudgetLine(cat.name, cat.limit, spent, daysLeft));
  }
  lines.push(formatBudgetLine('Tổng', totalLimit, totalSpent, daysLeft));
  return { code: 0, lines };
}

module.exports = { budgetCommand };
