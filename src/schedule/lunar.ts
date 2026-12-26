// Âm lịch Việt Nam (giờ GMT+7) và các ngày lễ, ngày vía. Tính bằng thuật toán của Hồ Ngọc Đức nên không cần mạng.
import { addDays, toDate, type Day } from './model';

export type LunarDate = { day: number; month: number; year: number; leap: boolean };

const SYNODIC = 29.530588853;
const RAD = Math.PI / 180;

/** Số ngày Julius của một ngày dương. */
const julian = (day: Day) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000) + 2_440_588;

/** Nhớ kết quả: các ngày gần nhau dùng chung trăng non và đông chí, tính lại từng ngày làm điện thoại khựng. */
function memo(f: (n: number) => number) {
  const known = new Map<number, number>();
  return (n: number) => {
    const value = known.get(n) ?? f(n);
    known.set(n, value);
    return value;
  };
}

/** Ngày (theo giờ Việt Nam) có trăng non thứ k tính từ 1/1/1900. */
const newMoon = memo((k) => {
  const t = k / 1236.85;
  const t2 = t * t;
  const t3 = t2 * t;
  const m = (359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3) * RAD;
  const mp = (306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3) * RAD;
  const f = (21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3) * RAD;
  const mean =
    2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3 +
    0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * RAD);
  const shift =
    (0.1734 - 0.000393 * t) * Math.sin(m) + 0.0021 * Math.sin(2 * m) - 0.4068 * Math.sin(mp) +
    0.0161 * Math.sin(2 * mp) - 0.0004 * Math.sin(3 * mp) + 0.0104 * Math.sin(2 * f) - 0.0051 * Math.sin(m + mp) -
    0.0074 * Math.sin(m - mp) + 0.0004 * Math.sin(2 * f + m) - 0.0004 * Math.sin(2 * f - m) -
    0.0006 * Math.sin(2 * f + mp) + 0.001 * Math.sin(2 * f - mp) + 0.0005 * Math.sin(2 * mp + m);
  const delta =
    t < -11
      ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3
      : -0.000278 + 0.000265 * t + 0.000262 * t2;
  return Math.floor(mean + shift - delta + 0.5 + 7 / 24);
});

/** Kinh độ mặt trời (độ, 0 đến 360) lúc 0 giờ Việt Nam của ngày Julius. */
function sunLongitude(jd: number): number {
  const t = (jd - 0.5 - 7 / 24 - 2451545) / 36525;
  const m = (357.5291 + 35999.0503 * t - 0.0001559 * t * t - 0.00000048 * t * t * t) * RAD;
  const center =
    (1.9146 - 0.004817 * t - 0.000014 * t * t) * Math.sin(m) + (0.019993 - 0.000101 * t) * Math.sin(2 * m) +
    0.00029 * Math.sin(3 * m);
  const degrees = 280.46645 + 36000.76983 * t + 0.0003032 * t * t + center;
  return ((degrees % 360) + 360) % 360;
}

const sunSector = (jd: number) => Math.floor(sunLongitude(jd) / 30);

/** Ngày đầu tháng 11 âm của năm dương `year`: tháng có ngày đông chí. */
const month11 = memo((year) => {
  const k = Math.floor((julian(`${year}-12-31`) - 2415021) / SYNODIC);
  const start = newMoon(k);
  return sunSector(start) >= 9 ? newMoon(k - 1) : start;
});

/** Tháng nhuận là tháng đầu tiên sau tháng 11 không có trung khí. */
const leapOffset = memo((a11) => {
  const k = Math.floor((a11 - 2415021.076998695) / SYNODIC + 0.5);
  let i = 1;
  while (i < 14 && sunSector(newMoon(k + i)) !== sunSector(newMoon(k + i + 1))) i++;
  return i;
});

const cache = new Map<Day, LunarDate>();

export function lunarOf(day: Day): LunarDate {
  const known = cache.get(day);
  if (known) return known;
  const jd = julian(day);
  const solarYear = Number(day.slice(0, 4));
  const k = Math.floor((jd - 2415021.076998695) / SYNODIC);
  // k chỉ là ước lượng, trăng non thật có thể sớm hoặc muộn hơn gần một ngày.
  const start = [newMoon(k + 1), newMoon(k), newMoon(k - 1)].find((moon) => moon <= jd)!;
  let a11 = month11(solarYear);
  let b11 = a11;
  let year = solarYear;
  if (a11 >= start) a11 = month11(solarYear - 1);
  else {
    year = solarYear + 1;
    b11 = month11(solarYear + 1);
  }
  const diff = Math.floor((start - a11) / 29);
  let month = diff + 11;
  let leap = false;
  if (b11 - a11 > 365) {
    const offset = leapOffset(a11);
    if (diff >= offset) month = diff + 10;
    leap = diff === offset;
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) year -= 1;
  const lunar = { day: jd - start + 1, month, year, leap };
  cache.set(day, lunar);
  return lunar;
}

const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];

/** "17/11 âm lịch, năm Bính Ngọ" */
export const lunarText = ({ day, month, year, leap }: LunarDate) =>
  `${day}/${month}${leap ? ' nhuận' : ''} âm lịch, năm ${CAN[year % 10]} ${CHI[year % 12]}`;

const SOLAR: Record<string, string> = {
  '01-01': 'Tết Dương lịch', '02-03': 'Ngày thành lập Đảng', '02-14': 'Lễ Tình nhân', '02-27': 'Ngày Thầy thuốc Việt Nam',
  '03-08': 'Quốc tế Phụ nữ', '03-26': 'Ngày thành lập Đoàn', '04-30': 'Giải phóng miền Nam', '05-01': 'Quốc tế Lao động',
  '05-07': 'Chiến thắng Điện Biên Phủ', '05-19': 'Sinh nhật Bác Hồ', '06-01': 'Quốc tế Thiếu nhi',
  '06-28': 'Ngày Gia đình Việt Nam', '07-27': 'Ngày Thương binh Liệt sĩ', '08-19': 'Cách mạng Tháng Tám',
  '09-02': 'Quốc khánh', '10-10': 'Giải phóng Thủ đô', '10-13': 'Ngày Doanh nhân Việt Nam', '10-20': 'Ngày Phụ nữ Việt Nam',
  '10-31': 'Halloween', '11-20': 'Ngày Nhà giáo Việt Nam', '12-22': 'Ngày thành lập Quân đội', '12-24': 'Đêm Noel',
  '12-25': 'Lễ Giáng sinh (Noel)',
};
const LUNAR: Record<string, string> = {
  '1/1': 'Mùng 1 Tết Nguyên đán', '2/1': 'Mùng 2 Tết', '3/1': 'Mùng 3 Tết', '9/1': 'Vía Ngọc Hoàng', '10/1': 'Vía Thần Tài',
  '15/1': 'Rằm tháng Giêng', '8/2': 'Đức Phật Thích Ca xuất gia', '15/2': 'Đức Phật Thích Ca nhập Niết bàn',
  '19/2': 'Vía Quan Âm đản sinh', '21/2': 'Vía Phổ Hiền Bồ Tát', '3/3': 'Tết Hàn thực', '10/3': 'Giỗ Tổ Hùng Vương',
  '4/4': 'Vía Văn Thù Bồ Tát', '15/4': 'Lễ Phật đản', '5/5': 'Tết Đoan ngọ', '19/6': 'Vía Quan Âm thành đạo',
  '7/7': 'Lễ Thất tịch', '13/7': 'Vía Đại Thế Chí Bồ Tát', '15/7': 'Lễ Vu Lan', '15/8': 'Tết Trung thu',
  '19/9': 'Vía Quan Âm xuất gia', '15/10': 'Tết Hạ nguyên', '17/11': 'Vía Đức Phật A Di Đà',
  '8/12': 'Đức Phật Thích Ca thành đạo', '23/12': 'Cúng ông Công ông Táo',
};
// Ngày 30, tháng thiếu thì là ngày 29.
const LAST: Record<number, string> = { 7: 'Vía Địa Tạng Bồ Tát', 9: 'Vía Phật Dược Sư', 12: 'Giao thừa' };

/** Tên các ngày lễ, ngày vía, mùng 1 và rằm của một ngày. */
export function festivalsOn(day: Day): string[] {
  const { day: d, month, leap } = lunarOf(day);
  const names: string[] = [];
  const solar = SOLAR[day.slice(5)];
  if (solar) names.push(solar);
  const date = toDate(day);
  const week = Math.ceil(date.getDate() / 7);
  if (date.getDay() === 0 && date.getMonth() === 4 && week === 2) names.push('Ngày của Mẹ');
  if (date.getDay() === 0 && date.getMonth() === 5 && week === 3) names.push('Ngày của Cha');
  const jd = julian(day);
  if (sunLongitude(jd) < 15 && sunLongitude(jd + 1) >= 15 && date.getMonth() === 3) names.push('Tết Thanh minh');
  if (!leap && LUNAR[`${d}/${month}`]) names.push(LUNAR[`${d}/${month}`]);
  if (!leap && LAST[month] && lunarOf(addDays(day, 1)).day === 1) names.push(LAST[month]);
  if (d === 1 && (leap || month !== 1)) names.push(`Mùng 1 tháng ${month}${leap ? ' nhuận' : ''}`);
  if (d === 15 && (leap || month !== 1)) names.push(`Rằm tháng ${month}${leap ? ' nhuận' : ''}`);
  return names;
}

/** Các ngày lễ gần nhất sau `day`. */
export function nextFestivals(day: Day, count: number): { day: Day; names: string[] }[] {
  const found: { day: Day; names: string[] }[] = [];
  for (let i = 1; found.length < count; i++) {
    const names = festivalsOn(addDays(day, i));
    if (names.length > 0) found.push({ day: addDays(day, i), names });
  }
  return found;
}
