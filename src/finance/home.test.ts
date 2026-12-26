import { addBook } from './books';
import { homeItems, moveHome, toggleHome } from './home';
import { EMPTY_DATA, parseSaved } from './model';

test('đổi thứ tự, ẩn mục, lưu lại được và dùng chung cho mọi sổ', () => {
  const data = parseSaved(JSON.stringify(toggleHome(moveHome(EMPTY_DATA, 'recent', 5), 'week')));
  const expected = [['tasks', false], ['trip', false], ['countdown', false], ['upcoming', false], ['shopping', false], ['recent', false], ['week', true]];
  const list = (d: typeof data) => homeItems(d).map((x) => [x.id, !!x.hidden]);
  expect(list(data)).toEqual(expected);
  expect(list(addBook(data, 'Cửa hàng', '2026-12-26'))).toEqual(expected);
  expect(homeItems(moveHome(EMPTY_DATA, 'tasks', -1))[0].id).toBe('tasks');
  expect(homeItems(moveHome(EMPTY_DATA, 'tasks', 6))[6].id).toBe('tasks');
});

test('mục lạ từ bản khác thì bỏ qua, mục chưa lưu thì nằm cuối; dữ liệu hỏng thì từ chối', () => {
  const saved = { ...EMPTY_DATA, home: [{ id: 'la' }, { id: 'recent' }] };
  expect(homeItems(parseSaved(JSON.stringify(saved))).map((x) => x.id)).toEqual(['recent', 'tasks', 'trip', 'countdown', 'upcoming', 'shopping', 'week']);
  expect(() => parseSaved(JSON.stringify({ ...EMPTY_DATA, home: [null] }))).toThrow();
});
