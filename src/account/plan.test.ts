import { EMPTY_DATA } from '../finance/model';
import { decide, digest, isEmpty, split, type Remote } from './plan';

const remote: Remote = { time: 'T1', empty: false, summary: '', savedAt: '', rev: '', parts: 1 };
const x = { base: undefined, changed: true, localEmpty: false, remote };

test('đồng bộ: tự lưu, tự tải, và hỏi khi hai bên cùng có dữ liệu khác nhau', () => {
  expect(decide({ ...x, remote: null })).toBe('push'); // tài khoản mới
  expect(decide({ ...x, base: 'T1' })).toBe('push');
  expect(decide({ ...x, base: 'T1', changed: false })).toBe('none');
  expect(decide({ ...x, base: 'T0', changed: false })).toBe('pull'); // máy khác vừa lưu
  expect(decide({ ...x, localEmpty: true })).toBe('pull'); // máy mới hoặc vừa cài lại
  expect(decide({ ...x, remote: { ...remote, empty: true } })).toBe('push');
});

test('đồng bộ: không tự thay bên nào còn dữ liệu chưa lưu, kể cả khi máy bỗng dưng trống', () => {
  expect(decide(x)).toBe('ask');
  expect(decide({ ...x, base: 'T0' })).toBe('ask');
  expect(decide({ ...x, base: 'T1', localEmpty: true })).toBe('ask');
});

test('dữ liệu mặc định là trống, có số dư hoặc có việc thì không', () => {
  expect(isEmpty({ finance: EMPTY_DATA, tasks: [] })).toBe(true);
  expect(isEmpty({ finance: { ...EMPTY_DATA, openingBalances: { cash: 1 } }, tasks: [] })).toBe(false);
  expect(isEmpty({ finance: EMPTY_DATA, tasks: [{ id: 1, title: 'a', day: '2026-12-26', time: '08:00', repeat: 'none', doneDays: [] }] })).toBe(false);
});

test('cắt phần ghép lại đủ, không cắt đôi biểu tượng cảm xúc; dấu vết đổi khi dữ liệu đổi', () => {
  const text = 'a🍜bữa trưa🍜🍜';
  for (const size of [2, 3, 5, 100]) {
    const parts = split(text, size);
    expect(parts.join('')).toBe(text);
    expect(parts.every((p) => p.isWellFormed())).toBe(true);
  }
  expect(digest('ab')).not.toBe(digest('ba'));
  expect(digest('ab')).toBe(digest('ab'));
});

test('chỉ có món cần mua cũng không phải máy trống', () => {
  expect(isEmpty({ finance: { ...EMPTY_DATA, shopping: [{ id: '1', name: 'sữa' }] } } as Parameters<typeof isEmpty>[0])).toBe(false);
});
