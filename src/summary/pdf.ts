import { File, Paths } from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { shareAsync } from 'expo-sharing';

import { describeEntry, entriesOf, formatDate, formatVnd, moneyIn, type Entry, type FinanceData } from '../finance/model';
import { categoryName, rollUp, type CategorySpend, type Summary } from './summary';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const signed = (t: Entry) =>
  'from' in t ? formatVnd(t.amount) : `${('person' in t ? moneyIn(t.type) : t.kind === 'income') ? '+' : '-'}${formatVnd(t.amount)}`;

/** Báo cáo một kỳ dưới dạng trang web, để in ra PDF. */
export function reportHtml(title: string, data: FinanceData, summary: Summary, period: { from: string; to: string }): string {
  const row = (cells: string[]) => `<tr>${cells.map((x) => `<td>${escape(x)}</td>`).join('')}</tr>`;
  const table = (heading: string, names: string[], rows: string[][]) =>
    rows.length === 0 ? '' : `<h2>${heading}</h2><table><thead><tr>${names.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`;
  const spends = (list: CategorySpend[], income: boolean) => {
    const total = income ? summary.income : summary.expense;
    return rollUp(list, data.categories)
      .filter((x) => x.amount > 0)
      .map((x) => [categoryName(data.categories, x.categoryId, income), `${Math.round((x.amount / total) * 100)}%`, formatVnd(x.amount)]);
  };
  const entries = entriesOf(data).filter((t) => t.date >= period.from && t.date <= period.to).reverse();
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><style>
@page { margin: 40px; }
body { font: 12px -apple-system, Roboto, sans-serif; color: #15202b; }
h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 24px 0 6px; }
table { width: 100%; border-collapse: collapse; } tr { page-break-inside: avoid; }
th, td { text-align: left; padding: 6px 8px 6px 0; border-bottom: 1px solid #dde4ea; vertical-align: top; }
th { color: #5a6875; font-weight: 600; } th:last-child, td:last-child { text-align: right; padding-right: 0; white-space: nowrap; }
</style></head><body><h1>Báo cáo thu chi</h1><p>${escape(title)}, từ ${formatDate(period.from)} đến ${formatDate(period.to)}</p>
${table('Tổng cộng', ['', ''], [['Thu', formatVnd(summary.income)], ['Chi', formatVnd(summary.expense)], ['Chênh lệch', formatVnd(summary.net)]])}
${table('Chi theo khoản nhỏ', ['Mục', 'Tỷ lệ', 'Số tiền'], spends(summary.categories, false))}
${table('Thu theo mục', ['Mục', 'Tỷ lệ', 'Số tiền'], spends(summary.sources, true))}
${table('Các khoản đã ghi', ['Ngày', 'Khoản', 'Ví', 'Ghi chú', 'Số tiền'], entries.map((t) => {
    const { title: name, wallet } = describeEntry(data, t);
    return [formatDate(t.date), name, wallet, t.note, signed(t)];
  }))}
</body></html>`;
}

/** Tạo file PDF rồi mở bảng chia sẻ của máy. */
export async function sharePdf(html: string, from: string) {
  const { uri } = await printToFileAsync({ html });
  const file = new File(Paths.cache, `bao-cao-${from}.pdf`); // tên file người nhận nhìn thấy
  if (file.exists) file.delete();
  await new File(uri).move(file);
  await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}
