import { addTransaction, EMPTY_DATA } from '../finance/model';
import { createSheet } from './firebase';
import { toSheet } from './sheet';

const data = addTransaction(EMPTY_DATA, { kind: 'expense', amount: 45_000, wallet: 'cash', categoryId: 'an-uong', note: '=1+1', date: '2026-12-25' });

test('bảng tính: ngày và tiền là số thật, chữ bắt đầu bằng dấu bằng không thành công thức', () => {
  const [{ data: [{ rowData }] }] = toSheet(data).sheets;
  expect(rowData).toHaveLength(2);
  expect(rowData[0].values.map((v) => v.userEnteredValue)).toContainEqual({ stringValue: 'Số tiền' });
  const row = rowData[1].values.map((v) => v.userEnteredValue);
  expect(row[0]).toEqual({ numberValue: 46_381 });
  expect(row[4]).toEqual({ numberValue: -45_000 });
  expect(row[5]).toEqual({ stringValue: '=1+1' });
});

test('tạo bảng: gửi đúng mã, trả về đường dẫn; API chưa bật hoặc không cho quyền thì báo rõ', async () => {
  let status = 200;
  let error: object = {};
  const calls: { url: string; auth?: string }[] = [];
  globalThis.fetch = jest.fn(async (url: string, { headers }: { headers: Record<string, string> }) => {
    calls.push({ url, auth: headers.Authorization });
    if (url.includes('oauth2')) return { status: 200, json: async () => ({ access_token: 'AT' }) };
    return { status, json: async () => (status < 400 ? { spreadsheetUrl: 'https://docs.google.com/x' } : { error }) };
  }) as never;
  expect(await createSheet({}, toSheet(data))).toBe('https://docs.google.com/x');
  expect(calls[1]).toEqual({ url: 'https://sheets.googleapis.com/v4/spreadsheets', auth: 'Bearer AT' });
  status = 403;
  error = { status: 'PERMISSION_DENIED', details: [{ reason: 'SERVICE_DISABLED' }] };
  await expect(createSheet({}, {})).rejects.toThrow('Google Sheets chưa được bật');
  error = { status: 'PERMISSION_DENIED', details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] };
  await expect(createSheet({}, {})).rejects.toThrow('tích vào ô cho phép');
});
