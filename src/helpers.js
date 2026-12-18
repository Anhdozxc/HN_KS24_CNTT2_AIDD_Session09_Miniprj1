// Các hàm tiện ích dùng chung cho định dạng, kiểm tra đầu vào, tìm kiếm và tổng hợp dữ liệu.
const { today } = require('./dates');

function formatAmount(amount) {
  const sign = amount < 0 ? '-' : '';
  const digits = String(Math.trunc(Math.abs(amount)));
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatMoney(amount) {
  return `${formatAmount(amount)} đ`;
}

function formatShortDate(dateStr) {
  const [, month, day] = String(dateStr).split('-');
  return `${day}/${month}`;
}

function formatMonth(monthStr) {
  const [year, month] = String(monthStr).split('-');
  return `${month}/${year}`;
}

function trimInput(value) {
  return String(value ?? '').trim();
}

function normalizeCode(value) {
  return trimInput(value).toLowerCase();
}

function isMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value));
}

function currentMonth() {
  return today().slice(0, 7);
}

// Tính số ngày còn lại trong tháng theo UTC, tính cả hôm nay (luôn >= 1).
function daysLeftInMonth(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return lastDay - day + 1;
}

function parsePositiveAmount(raw) {
  const text = String(raw);
  if (!/^\d+$/.test(text)) return null;
  const amount = Number(text);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

// Phần trăm làm tròn số nguyên gần nhất, 0,5 làm tròn lên.
function roundPercent(spent, limit) {
  return limit > 0 ? Math.floor((spent * 200 + limit) / (2 * limit)) : 0;
}

function findCategoryByCode(categories, rawCode) {
  const target = normalizeCode(rawCode);
  return categories.find((cat) => normalizeCode(cat.code) === target);
}

function findTransactionByCode(transactions, rawCode) {
  const target = normalizeCode(rawCode);
  return transactions.findIndex((tx) => normalizeCode(tx.code) === target);
}

function nextTransactionCode(transactions) {
  let maxNumber = 0;
  for (const tx of transactions) {
    const match = /^GD(\d+)$/i.exec(trimInput(tx.code));
    if (match && Number(match[1]) > maxNumber) maxNumber = Number(match[1]);
  }
  return 'GD' + String(maxNumber + 1).padStart(3, '0');
}

function sortTransactions(transactions) {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
  });
}

function sumByCategory(transactions, month) {
  const items = [];
  const spentByCategory = {};
  let totalSpent = 0;
  for (const tx of transactions) {
    if (tx.date.slice(0, 7) !== month) continue;
    items.push(tx);
    const key = normalizeCode(tx.category);
    spentByCategory[key] = (Object.prototype.hasOwnProperty.call(spentByCategory, key) ? spentByCategory[key] : 0) + tx.amount;
    totalSpent += tx.amount;
  }
  return { items, spentByCategory, totalSpent };
}

module.exports = {
  formatAmount, formatMoney, formatShortDate, formatMonth,
  trimInput, normalizeCode, isMonth, currentMonth, daysLeftInMonth,
  parsePositiveAmount, roundPercent, findCategoryByCode, findTransactionByCode,
  nextTransactionCode, sortTransactions, sumByCategory,
};
