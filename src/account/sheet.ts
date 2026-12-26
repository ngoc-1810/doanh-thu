import { HEADER, toRows } from '../finance/export';
import { formatDate, toDateString, type FinanceData } from '../finance/model';

const DAY = 86_400_000;
/** Google Trang tính lưu ngày bằng số ngày kể từ 30/12/1899. */
const serial = (date: string) => (Date.parse(`${date}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / DAY;

/** Nội dung bảng tính mới: dòng tên cột, rồi mỗi khoản một dòng. Ngày và tiền là số thật nên cộng, lọc được ngay. */
export function toSheet(data: FinanceData) {
  const head = HEADER.map((text) => ({ userEnteredValue: { stringValue: text }, userEnteredFormat: { textFormat: { bold: true } } }));
  const rows = toRows(data).map(([date, ...rest]) => [
    { userEnteredValue: { numberValue: serial(date as string) }, userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } },
    ...rest.map((x) =>
      typeof x === 'number'
        ? { userEnteredValue: { numberValue: x }, userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '#,##0' } } }
        : { userEnteredValue: { stringValue: x } }),
  ]);
  return {
    properties: { title: `Thu chi ${formatDate(toDateString(new Date()))}`, locale: 'vi_VN' },
    sheets: [{
      properties: { title: 'Thu chi', gridProperties: { rowCount: rows.length + 2, columnCount: HEADER.length, frozenRowCount: 1 } },
      data: [{ rowData: [head, ...rows].map((values) => ({ values })) }],
    }],
  };
}
