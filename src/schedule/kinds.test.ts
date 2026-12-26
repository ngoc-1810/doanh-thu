import { addBook, openBook } from '../finance/books';
import { EMPTY_DATA, parseSaved } from '../finance/model';
import { kindOf, kindsOf, removeKind, saveKind } from './kinds';

test('nhóm việc: thêm, đổi tên, xoá, còn nguyên khi đọc lại và khi đổi sổ', () => {
  const names = (d: typeof EMPTY_DATA) => kindsOf(d).map((k) => k.name);
  let data = saveKind(EMPTY_DATA, { id: 'm1', name: ' Kinh tế vĩ mô ', color: '#8A63D2' });
  data = saveKind(data, { id: 'hoc', name: 'Trên lớp', color: '#2F80ED' });
  data = removeKind(data, 'nha');
  expect(names(data)).toEqual(['Trên lớp', 'Công việc', 'Cá nhân', 'Kinh tế vĩ mô']);
  expect(kindOf(kindsOf(data), 'nha')).toBeUndefined();
  expect(() => saveKind(data, { id: 'm2', name: 'kinh tế VĨ MÔ', color: '#8A63D2' })).toThrow('đã có rồi');
  expect(() => saveKind(data, { id: 'm2', name: ' ', color: '#8A63D2' })).toThrow('Hãy nhập tên nhóm.');

  const read = parseSaved(JSON.stringify(data));
  expect(names(read)).toEqual(names(data));
  const other = addBook(read, 'Cửa hàng', '2026-12-26');
  expect(names(other)).toEqual(names(data));
  expect(names(openBook(saveKind(other, { id: 'm3', name: 'Anh văn', color: '#1C9AA0' }), 'main', '2026-12-26'))).toContain('Anh văn');
  expect(() => parseSaved(JSON.stringify({ ...data, taskKinds: [{ id: 'x', name: 'x', color: 'đỏ' }] }))).toThrow();
});
