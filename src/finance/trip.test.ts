import { EMPTY_DATA, parseSaved, saveEvent, type PlanItem } from './model';
import { mapUrls, perPerson, planOf, removePlanItem, savePlanItem, tripText } from './trip';
import { upcoming } from './upcoming';

const item = (over: Partial<PlanItem>): PlanItem => ({
  id: 'a', type: 'eat', name: 'Bánh căn', place: '', date: '2027-01-02', time: '08:00', cost: 0, ...over,
});
const trip = saveEvent(EMPTY_DATA, { id: 'dl', name: 'Đà Lạt', people: 3 });

test('kế hoạch: xếp theo ngày giờ, cộng tiền theo ngày và theo loại, lưu rồi đọc lại được', () => {
  let data = savePlanItem(trip, 'dl', item({ id: 'a', cost: 200_000, time: '19:00' }));
  data = savePlanItem(data, 'dl', item({ id: 'b', type: 'sleep', name: ' Khách sạn ', cost: 1_000_000 }));
  data = savePlanItem(data, 'dl', item({ id: 'c', type: 'go', name: 'Xe', date: '2027-01-01', cost: 900_000 }));
  data = savePlanItem(data, 'dl', item({ id: 'a', cost: 300_000, time: '19:00' })); // sửa, không thêm mới
  const { total, byType, days } = planOf(data.events![0]);
  expect(total).toBe(2_200_000);
  expect(byType).toEqual([{ type: 'go', cost: 900_000 }, { type: 'sleep', cost: 1_000_000 }, { type: 'eat', cost: 300_000 }]);
  expect(days.map((d) => [d.date, d.cost, d.items.map((x) => x.name)])).toEqual([
    ['2027-01-01', 900_000, ['Xe']], ['2027-01-02', 1_300_000, ['Khách sạn', 'Bánh căn']],
  ]);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(planOf(removePlanItem(data, 'dl', 'c').events![0]).total).toBe(1_300_000);

  expect(upcoming(data, '2026-12-24')).toEqual([]);
  expect(upcoming(data, '2026-12-25')).toMatchObject([{ title: 'Đi Đà Lạt', date: '2027-01-01', amount: 2_200_000, page: 'events' }]);
  expect(upcoming(data, '2027-01-02')).toEqual([]);
});

test('chia đầu người làm tròn lên nghìn, không bao giờ thiếu tiền', () => {
  expect(perPerson(1_000_000, 3)).toBe(334_000);
  expect(perPerson(900_000, 3)).toBe(300_000);
  expect(perPerson(12_345)).toBe(12_345);
});

test('kế hoạch sai thì từ chối', () => {
  const bad = (over: Partial<PlanItem>) => () => savePlanItem(trip, 'dl', item(over));
  expect(bad({ name: ' ' })).toThrow('tên');
  expect(bad({ date: '2027-02-30' })).toThrow('hợp lệ');
  expect(bad({ time: '25:00' })).toThrow('hợp lệ');
  expect(bad({ cost: -1 })).toThrow('hợp lệ');
  expect(() => saveEvent(trip, { id: 'dl', name: 'Đà Lạt', people: 0 })).toThrow('hợp lệ');
  expect(() => savePlanItem(trip, 'mat', item({}))).toThrow('không còn');
  expect(() => parseSaved(JSON.stringify({ ...trip, events: [{ id: 'x', name: 'X', plan: [{}] }] }))).toThrow();
});

test('đường dẫn bản đồ: link dán vào, địa chỉ, hoặc tên chỗ kèm tên chuyến', () => {
  const urls = (place: string, os = 'ios') => mapUrls({ name: 'Quán A&B', place }, 'Đà Lạt', os);
  expect(urls('Quán A https://maps.app.goo.gl/abc').google).toBe('https://maps.app.goo.gl/abc');
  expect(urls('1 Trần Phú').google).toBe('https://www.google.com/maps/search/?api=1&query=1%20Tr%E1%BA%A7n%20Ph%C3%BA');
  expect(decodeURIComponent(urls('').google)).toContain('query=Quán A&B, Đà Lạt');
  expect(urls('').google).toContain('A%26B');
  expect(urls('1 Trần Phú', 'android').other).toMatch(/^geo:0,0\?q=1%20/);
  expect(urls('https://maps.app.goo.gl/abc').other).toMatch(/^https:\/\/maps\.apple\.com\/\?q=Qu/);
});

test('giá mỗi người nhân theo số người, đổi số người thì tổng đổi theo; chữ để gửi đủ ngày, link và tiền', () => {
  let data = savePlanItem(trip, 'dl', item({ id: 'a', name: 'Vé xe', cost: 250_000, each: true }));
  data = savePlanItem(data, 'dl', item({ id: 'b', name: 'Lẩu', time: '19:00', cost: 300_000, place: 'https://maps.app.goo.gl/abc' }));
  const event = data.events![0];
  expect(planOf(event).total).toBe(1_050_000);
  expect(planOf({ ...event, people: 4 }).total).toBe(1_300_000);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(tripText(event)).toBe(
    'Kế hoạch Đà Lạt\n\nNgày 02/01/2027\n08:00 Vé xe (750.000 đ)\n19:00 Lẩu (300.000 đ)\nhttps://maps.app.goo.gl/abc\n\nDự tính 1.050.000 đ, 3 người, mỗi người 350.000 đ',
  );
});
