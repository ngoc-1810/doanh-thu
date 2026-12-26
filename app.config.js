// Lấy các dòng ở mục đầu CHANGELOG.md gửi kèm bản cập nhật, để bảng "Đã có bản mới" kể được có gì mới.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

module.exports = ({ config }) => {
  const first = readFileSync(join(__dirname, 'CHANGELOG.md'), 'utf8').split('\n## ')[1] ?? '';
  const notes = first.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.slice(2));
  return { ...config, extra: { ...config.extra, notes } };
};
