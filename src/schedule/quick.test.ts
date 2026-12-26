import { readTask } from './quick';

const TODAY = '2026-12-26'; // thứ bảy

test.each([
  ['thi vĩ mô 8h30 thứ 6', { title: 'thi vĩ mô', time: '08:30', day: '2027-01-01' }],
  ['Họp nhóm tối mai', { title: 'Họp nhóm', time: '19:00', day: '2026-12-27' }],
  ['Họp nhóm 8h tối nay', { title: 'Họp nhóm', time: '20:00', day: TODAY }],
  ['tối mai 7h đi ăn', { title: 'đi ăn', time: '19:00', day: '2026-12-27' }],
  ['Học 2h-4h30 chiều thứ hai', { title: 'Học', time: '14:00', end: '16:30', day: '2026-12-28' }],
  ['nộp báo cáo 15/1', { title: 'nộp báo cáo', day: '2027-01-15' }],
  ['nộp báo cáo ngày 30/12/2026 lúc 23:59', { title: 'nộp báo cáo', time: '23:59', day: '2026-12-30' }],
  ['tiếng Anh 18 giờ rưỡi mỗi thứ 3', { title: 'tiếng Anh', time: '18:30', day: '2026-12-29', repeat: 'weekly:2' }],
  ['uống thuốc 7h hằng ngày', { title: 'uống thuốc', time: '07:00', repeat: 'daily' }],
  ['đá bóng chủ nhật tuần sau', { title: 'đá bóng', day: '2027-01-03' }],
  ['thi thứ 2 tuần sau', { title: 'thi', day: '2026-12-28' }],
  ['thi vi mo 8h sang thu 6', { title: 'thi vi mo', time: '08:00', day: '2027-01-01' }],
  ['nộp bài 3 ngày nữa lúc 9h', { title: 'nộp bài', time: '09:00', day: '2026-12-29' }],
  ['khám răng 2 tuần nữa', { title: 'khám răng', day: '2027-01-09' }],
  ['về quê cuối tuần', { title: 'về quê', day: TODAY }],
  ['về quê sáng cuối tuần sau', { title: 'về quê', time: '08:00', day: '2027-01-02' }],
  ['giỗ ông 10/3 âm hằng năm', { title: 'giỗ ông', day: '2027-04-16', repeat: 'lunar-yearly' }],
  ['cúng rằm tháng giêng', { title: 'cúng', day: '2027-02-20' }],
  ['ăn chay mùng 1 hằng tháng', { title: 'ăn chay', day: '2027-01-08', repeat: 'lunar-monthly' }],
  ['mua ram 8h mai', { title: 'mua ram', time: '08:00', day: '2026-12-27' }],
  ['ăn tối 7h mai', { title: 'ăn tối', time: '19:00', day: '2026-12-27' }],
])('đọc "%s"', (text, found) => expect(readTask(text, TODAY)).toEqual(found));

test.each(['mua sữa', 'đưa tôi về', 'họp 25h', 'thi 31/2', 'giỗ 31/3 âm', 'mua ram', 'ngủ 12h đêm', ''])('không gợi ý khi không có hoặc không chắc: "%s"', (text) =>
  expect(readTask(text, TODAY)).toBeNull(),
);
