import { addBook } from './books';
import { homeItems, moveHomeUp, toggleHome } from './home';
import { EMPTY_DATA, parseSaved } from './model';

test('đổi thứ tự, ẩn mục, lưu lại được và dùng chung cho mọi sổ', () => {
  const data = parseSaved(JSON.stringify(toggleHome(moveHomeUp(EMPTY_DATA, 'recent'), 'week')));
  const expected = [['tasks', false], ['countdown', false], ['week', true], ['recent', false], ['upcoming', false], ['shopping', false]];
  const list = (d: typeof data) => homeItems(d).map((x) => [x.id, !!x.hidden]);
  expect(list(data)).toEqual(expected);
  expect(list(addBook(data, 'Cửa hàng', '2026-12-26'))).toEqual(expected);
  expect(homeItems(moveHomeUp(EMPTY_DATA, 'tasks'))[0].id).toBe('tasks');
});

test('mục lạ từ bản khác thì bỏ qua, mục chưa lưu thì nằm cuối; dữ liệu hỏng thì từ chối', () => {
  const saved = { ...EMPTY_DATA, home: [{ id: 'la' }, { id: 'recent' }] };
  expect(homeItems(parseSaved(JSON.stringify(saved))).map((x) => x.id)).toEqual(['recent', 'tasks', 'countdown', 'week', 'upcoming', 'shopping']);
  expect(() => parseSaved(JSON.stringify({ ...EMPTY_DATA, home: [null] }))).toThrow();
});
