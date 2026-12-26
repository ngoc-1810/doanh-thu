import { addTransaction, addTransfer, EMPTY_DATA } from '../finance/model';
import { reportHtml } from './pdf';
import { summarize } from './summary';

test('báo cáo có tổng, khoản trong kỳ theo thứ tự ngày; chữ lạ trong ghi chú không thành mã', () => {
  const spend = { kind: 'expense' as const, wallet: 'cash', categoryId: 'sua' };
  let data = addTransaction(EMPTY_DATA, { ...spend, amount: 30_000, note: '<b>&"', date: '2026-12-20' });
  data = addTransaction(data, { ...spend, amount: 99_000, note: 'tháng trước', date: '2026-11-20' });
  data = addTransfer(data, { from: 'cash', to: 'account', amount: 5_000, note: '', date: '2026-12-02' });
  const period = { kind: 'month' as const, from: '2026-12-01', to: '2026-12-31' };
  const html = reportHtml('Tháng 12', data, summarize(data.transactions, period), period);
  expect(html).toContain('<td>&lt;b&gt;&amp;"</td><td>-30.000 đ</td>');
  expect(html).toContain('<td>Sữa</td><td>100%</td><td>30.000 đ</td>');
  expect(html).not.toContain('tháng trước');
  expect(html.indexOf('02/12/2026')).toBeLessThan(html.indexOf('20/12/2026'));
});
