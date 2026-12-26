import { strToU8, zipSync } from 'fflate';

import { toCsv } from './export';
import { applyImport, readImport, undoImport } from './import';
import { addDebt, addTransaction, addTransfer, EMPTY_DATA, parseSaved, removeCategory, saveCategory, walletBalances } from './model';
import { readXlsx } from './xlsx';

const short = (text: string, data = EMPTY_DATA) => {
  const plan = readImport(data, text);
  const all = [...data.categories, ...plan.categories];
  return { ...plan, rows: plan.transactions.map((t) => [t.date, t.kind, t.amount, all.find((c) => c.id === t.categoryId)?.name, t.note]) };
};

test('kiểu Money Lover: số âm là chi, tạo mục và ví còn thiếu, hoàn tác thì sổ như cũ', () => {
  const plan = short(
    'Id,Date,Category,Amount,Currency,Note,Wallet\n1,25/12/2026,Ăn uống,"-50,000.00",VND,"Phở, 2 tô",Tiền mặt\n' +
      '2,24/12/2026,Học bổng,2000000,VND,,Vietcombank\n3,23/12/2026,Travel,-20,USD,,Cash\n',
  );
  expect(plan.rows).toEqual([['2026-12-25', 'expense', 50_000, 'Ăn uống', 'Phở, 2 tô'], ['2026-12-24', 'income', 2_000_000, 'Học bổng', '']]);
  expect([plan.categories.length, plan.banks.map((b) => b.name), plan.skipped]).toEqual([1, ['Vietcombank'], 1]);

  const after = applyImport(EMPTY_DATA, plan);
  expect(parseSaved(JSON.stringify(after))).toEqual(after);
  expect(walletBalances(after)).toMatchObject({ cash: -50_000, [plan.banks[0].id]: 2_000_000 });
  const undone = undoImport(after, plan);
  expect(undone.transactions).toEqual([]);
  expect(undone.categories.filter((c) => !c.deleted)).toEqual(EMPTY_DATA.categories);
});

test('có cột loại, ngăn bằng dấu chấm phẩy, số không dấu trừ, có dòng tựa phía trên', () => {
  expect(short('Sổ thu chi\nNgày;Loại;Danh mục;Số tiền (VND);Ghi chú\n2026/12/25 08:30;Chi tiêu;Sữa;32.000 đ;a\n2026-12-24;Thu nhập;Lương;9.000.000;b\n').rows).toEqual([
    ['2026-12-25', 'expense', 32_000, 'Sữa', 'a'], ['2026-12-24', 'income', 9_000_000, 'Lương', 'b'],
  ]);
});

test('ngày kiểu Mỹ, ngày sai và dòng trống', () => {
  const plan = short('Date\tAmount\tNote\n12/25/2026\t-1000\tx\n01/02/2026\t5000\ty\n\n31/31/2026\t-1\tz\n');
  expect(plan.rows).toEqual([['2026-12-25', 'expense', 1000, 'Khác', 'x'], ['2026-01-02', 'income', 5000, undefined, 'y']]);
  expect(plan.skipped).toBe(1);
});

test('nhập lại file của chính app: khoản đã có thì không ghi trùng, chuyển tiền và vay nợ bỏ qua', () => {
  const milk = { kind: 'expense' as const, amount: 32_000, wallet: 'cash', categoryId: 'sua', note: 'Hộp "to"', date: '2026-12-25' };
  let data = addTransaction(addTransaction(EMPTY_DATA, milk), milk);
  data = addTransfer(data, { from: 'cash', to: 'account', amount: 10_000, note: '', date: '2026-01-02' });
  data = addDebt(data, { type: 'borrow', person: 'Nam', amount: 20_000, wallet: 'cash', note: '', date: '2026-01-01' });
  expect(readImport(data, toCsv(data))).toMatchObject({ transactions: [], categories: [], banks: [], duplicates: 2, skipped: 2 });
  expect(readImport(EMPTY_DATA, toCsv(data)).transactions).toHaveLength(2);
});

test('không phải CSV thì báo rõ', () => {
  expect(() => readImport(EMPTY_DATA, 'PK\u0003\u0004 abc')).toThrow('.csv hoặc .xlsx');
});

test('mục con xuất ra rồi nhập vào sổ mới vẫn nằm trong mục lớn', () => {
  let data = saveCategory(saveCategory(EMPTY_DATA, { id: 'x', name: 'Giải trí' }), { id: 'y', name: 'Xem phim', parent: 'x' });
  for (const categoryId of ['y', 'x']) data = addTransaction(data, { kind: 'expense', amount: 9_000, wallet: 'cash', categoryId, note: '', date: '2026-12-25' });
  const after = applyImport(EMPTY_DATA, readImport(EMPTY_DATA, toCsv(data)));
  const find = (name: string) => after.categories.filter((c) => c.name === name);
  expect(find('Giải trí')).toHaveLength(1);
  expect(find('Xem phim')).toMatchObject([{ parent: find('Giải trí')[0].id }]);
});

test('đọc file Excel: chữ dùng chung, ô trống, ngày kiểu Excel, số thực', () => {
  const cell = (ref: string, value: string, type = '') => `<c r="${ref}"${type && ` t="${type}"`}><v>${value}</v></c>`;
  const file = zipSync({
    'xl/sharedStrings.xml': strToU8('<sst><si><t>Ngày</t></si><si><r><t>Số </t></r><r><t xml:space="preserve">tiền</t></r></si><si><t>Nhóm</t></si><si><t>Ghi chú</t></si><si><t>Sữa</t></si><si><t>Bánh &amp; kẹo</t></si></sst>'),
    'xl/worksheets/sheet1.xml': strToU8(
      `<worksheet><cols><col min="1"/></cols><sheetData><row r="1">${cell('A1', '0', 's')}${cell('B1', '1', 's')}${cell('C1', '2', 's')}${cell('D1', '3', 's')}</row>` +
      `<row r="2">${cell('A2', '46381.75')}${cell('B2', '-35000.0')}<c r="C2"/>${cell('D2', '5', 's')}</row>` +
      `<row r="3"><c r="A3" t="inlineStr"><is><t>24/12/2026</t></is></c>${cell('B3', '-1.2E4')}${cell('C3', '4', 's')}</row></sheetData></worksheet>`,
    ),
  });
  const { transactions, skipped } = readImport(EMPTY_DATA, readXlsx(file));
  expect(skipped).toBe(0);
  expect(transactions).toMatchObject([
    { date: '2026-12-25', amount: 35_000, kind: 'expense', note: 'Bánh & kẹo' },
    { date: '2026-12-24', amount: 12_000, kind: 'expense', categoryId: 'sua' },
  ]);
  expect(() => readXlsx(strToU8('PK hỏng'))).toThrow();
});

test('nhập lại file của chính app: mục đã xoá hoặc khoản thu không mục vẫn không ghi trùng', () => {
  let data = addTransaction(EMPTY_DATA, { kind: 'expense', amount: 5_000, wallet: 'cash', categoryId: 'sua', note: 'hai  dấu cách', date: '2026-12-20' });
  data = addTransaction(data, { kind: 'income', amount: 7_000, wallet: 'account', categoryId: null, note: '', date: '2026-12-21' });
  data = removeCategory(data, 'sua');
  expect(readImport(data, toCsv(data))).toMatchObject({ transactions: [], categories: [], banks: [], duplicates: 2 });
});

test('ghi chú giống công thức: Excel không chạy, nhập lại vẫn đúng như cũ', () => {
  const data = addTransaction(EMPTY_DATA, { kind: 'expense', amount: 5_000, wallet: 'cash', categoryId: 'sua', note: '=HYPERLINK("http://x")', date: '2026-12-20' });
  expect(toCsv(data)).toContain(`"'=HYPERLINK(`);
  expect(toCsv(data)).toContain('"-5000"'); // số âm vẫn là số
  expect(readImport(data, toCsv(data)).duplicates).toBe(1);
  expect(readImport(EMPTY_DATA, toCsv(data)).transactions[0].note).toBe('=HYPERLINK("http://x")');
});

test('file Excel cố tình làm hỏng: không treo, không phình bộ nhớ', () => {
  const open = (sheet: string) => readXlsx(zipSync({ 'xl/worksheets/sheet1.xml': strToU8(sheet) }));
  const start = Date.now();
  expect(open('<row>'.repeat(300_000))).toEqual([]);
  expect(open(`<row>${'<c '.repeat(300_000)}</row>`)).toEqual([[]]);
  expect(open('<row><c r="ZZZZZ1"><v>1</v></c><c r="B1"/><c r="C1"><v>5</v></c></row>')).toEqual([['', '', '5']]);
  expect(Date.now() - start).toBeLessThan(2_000);
});
