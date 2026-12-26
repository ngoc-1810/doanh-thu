import { planReminders } from '../summary/reminders';
import { EMPTY_DATA, parseSaved, saveEvent, setWallets, totalBalance, type PlanItem, type Share } from './model';
import { autoTripName, editEvent, mapUrls, nextTrip, perPerson, planOf, removePlanItem, savePlanItem, saveShares, settleShares, sharesText, splitPlace, tripText } from './trip';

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

  expect(nextTrip(data, '2026-12-24')).toMatchObject({ left: 8, length: 2, day: { date: '2027-01-01' } });
  expect(nextTrip(data, '2027-01-02')).toMatchObject({ left: -1, day: { date: '2027-01-02' } });
  expect(nextTrip(data, '2027-01-03')).toBeUndefined();
  expect(nextTrip(editEvent(data, 'dl', () => ({ ended: true })), '2026-12-24')).toBeUndefined();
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
  expect(decodeURIComponent(urls('1 Trần Phú https://maps.app.goo.gl/abc').other)).toContain('q=1 Trần Phú');
  expect(splitPlace('1 Trần Phú https://maps.app.goo.gl/abc')).toEqual({ address: '1 Trần Phú', link: 'https://maps.app.goo.gl/abc' });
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

const paid = (...list: number[]): Share[] => list.map((x, i) => ({ id: `${i}`, name: 'ABCDEFGH'[i], paid: x }));

test('chia tiền: ai đưa ai, gộp ít lượt', () => {
  expect(settleShares(paid(900_000, 300_000, 0))).toEqual([
    { from: 'C', to: 'A', amount: 400_000 }, { from: 'B', to: 'A', amount: 100_000 },
  ]);
  expect(settleShares(paid(5, 5))).toEqual([]);
  expect(settleShares(paid(0, 0))).toEqual([]);
  expect(sharesText('Đà Lạt', paid(200_000, 0))).toContain('B đưa A 100.000 đ');
});

test('chia tiền: mọi trường hợp đều xong, mỗi người chi lệch nhau nhiều nhất 1 đồng', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647);
  for (let round = 0; round < 500; round++) {
    const shares = paid(...Array.from({ length: 2 + (random() % 7) }, () => (random() % 3 === 0 ? 0 : random() % 5_000_001)));
    const moves = settleShares(shares);
    const spent = shares.map((x) =>
      moves.reduce((sum, m) => sum + (m.from === x.name ? m.amount : 0) - (m.to === x.name ? m.amount : 0), x.paid));
    expect(Math.max(...spent) - Math.min(...spent)).toBeLessThanOrEqual(1);
    expect(moves.length).toBeLessThan(shares.length);
    expect(moves.every((m) => m.amount > 0)).toBe(true);
  }
});

test('người trong nhóm và đồ cần mang: lưu rồi đọc lại được, tên trống hoặc trùng thì báo', () => {
  let data = saveShares(trip, 'dl', [{ id: '1', name: ' An ', paid: 5 }, { id: '2', name: 'Bình', paid: 0 }]);
  data = editEvent(data, 'dl', () => ({ packing: [{ id: 'x', name: 'Sạc', done: true }] }));
  expect(data.events![0].shares![0].name).toBe('An');
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(() => saveShares(data, 'dl', [{ id: '1', name: 'An', paid: 0 }, { id: '2', name: 'an', paid: 0 }])).toThrow('trùng tên');
  expect(() => saveShares(data, 'dl', [{ id: '1', name: ' ', paid: 0 }])).toThrow('nhập tên');
});

test('ví không tính vào tổng thì tổng tiền bỏ qua, tắt đi thì cộng lại', () => {
  const wallets = (excluded: boolean) =>
    setWallets(EMPTY_DATA, [...EMPTY_DATA.banks, { id: 'q', name: 'Quỹ lớp', excluded }], { ...EMPTY_DATA.openingBalances, cash: 100, q: 50 });
  expect(totalBalance(wallets(true))).toBe(100);
  expect(totalBalance(wallets(false))).toBe(150);
});

test('để trống tên thì tự đặt Chuyến đi 1, 2, bỏ qua số đã dùng', () => {
  expect(autoTripName(EMPTY_DATA)).toBe('Chuyến đi 1');
  const data = saveEvent(saveEvent(EMPTY_DATA, { id: 'a', name: 'chuyến đi 1' }), { id: 'b', name: 'Chuyến đi 3' });
  expect(autoTripName(data)).toBe('Chuyến đi 2');
});

test('báo trước một ngày và từng ngày của chuyến, tắt thì thôi', () => {
  let data = savePlanItem(trip, 'dl', item({ id: 'a', date: '2027-01-01', name: 'Xe', cost: 100_000 }));
  data = savePlanItem(data, 'dl', item({ id: 'b', date: '2027-01-03', name: 'Săn mây', time: '05:00' }));
  const plan = (d: typeof data) => planReminders(d, new Date(2026, 11, 26, 10)).filter((r) => r.id.includes('trip'));
  expect(plan(data).map((r) => [r.at, r.title, r.body])).toEqual([
    [new Date(2026, 11, 31, 9), 'Ngày mai đi Đà Lạt', 'Dự tính 100.000 đ.'],
    [new Date(2027, 0, 1, 9), 'Hôm nay đi Đà Lạt', '08:00 Xe'],
    [new Date(2027, 0, 3, 9), 'Đà Lạt, ngày 3', '05:00 Săn mây'],
  ]);
  expect(plan(editEvent(data, 'dl', () => ({ quiet: true })))).toEqual([]);
});
