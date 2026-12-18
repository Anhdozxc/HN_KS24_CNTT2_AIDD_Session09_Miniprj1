// Lệnh delete <mã khoản chi>: xóa một khoản chi thuộc tháng hiện tại.
const { readData, writeData } = require('../store');
const {
  formatMonth,
  trimInput,
  currentMonth,
  findTransactionByCode,
} = require('../helpers');

function deleteCommand(args) {
  if (args.length !== 1 || trimInput(args[0]) === '') {
    return { code: 1, errors: ['Cách dùng: node src/app.js delete <mã khoản chi>'] };
  }

  const transactions = readData('transactions');
  const index = findTransactionByCode(transactions, args[0]);
  if (index === -1) {
    return { code: 1, errors: [`Không có khoản chi ${trimInput(args[0])}`] };
  }

  const tx = transactions[index];
  const txMonth = tx.date.slice(0, 7);
  if (txMonth !== currentMonth()) {
    return {
      code: 1,
      errors: [`Không xóa được ${tx.code}: khoản chi tháng ${formatMonth(txMonth)} đã chốt`],
    };
  }

  const remaining = transactions.filter((_, i) => i !== index);
  writeData('transactions', remaining);

  return { code: 0, lines: [`Đã xóa ${tx.code}`] };
}

module.exports = { deleteCommand };
