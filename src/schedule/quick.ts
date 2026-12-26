import { toPlain } from '../finance/model';
import { lunarOf } from './lunar';
import { addDays, isDay, toDate, type Day, type Repeat, type Time } from './model';

export type QuickTask = { title: string; day?: Day; time?: Time; end?: Time; repeat?: Repeat };

const PART = '(sáng|trưa|chiều|tối|đêm)';
const WEEKDAY = '(?:(?:thứ |t)([2-7]|hai|ba|tư|năm|sáu|bảy)|(chủ nhật|cn))';
const HOUR = '(\\d{1,2})(?:h|:|\\s?giờ\\s?)(\\d{2}|\\s?rưỡi)?';
// Chỉ nói buổi mà không nói giờ thì gợi ý giờ hay dùng.
const PART_TIME: Record<string, Time> = { sang: '08:00', trua: '12:00', chieu: '14:00', toi: '19:00', dem: '22:00' };
const NUMBERS = ['hai', 'ba', 'tu', 'nam', 'sau', 'bay'];
const RELATIVE: Record<string, number> = { 'hom nay': 0, nay: 0, mai: 1, 'ngay mai': 1, 'ngay kia': 2, mot: 2 };

/** Đọc ngày, giờ, lặp lại trong tên việc như "thi vĩ mô 8h30 thứ 6". Không thấy gì hoặc ngày giờ sai thì null. */
export function readTask(text: string, today: Day): QuickTask | null {
  let rest = text.normalize('NFC');
  // Gõ không dấu thì so không dấu; gõ có dấu thì phân biệt, để "tôi" không thành "tối".
  const plain = toPlain(rest) === rest.toLowerCase();
  const take = (pattern: string) => {
    const match = rest.match(new RegExp(`(?:^|[\\s,])${plain ? toPlain(pattern) : pattern}(?=$|[\\s,.])`, 'i'));
    if (!match) return undefined;
    // "ăn tối 7h": chữ "tối" vừa cho biết giờ vừa thuộc tên việc.
    const meal = /(^|\s)(ăn|an)$/i.test(rest.slice(0, match.index)) && match[1] && match[0].trim().startsWith(match[1]);
    rest = rest.replace(match[0], meal ? ` ${match[1]} ` : ' ');
    return match.slice(1).map((x) => x && toPlain(x).trim());
  };

  const every = take(`(?:mỗi|hàng|hằng) (?:(ngày|tuần|tháng|năm)|${WEEKDAY})`);
  const clock = take(`(?:${PART} )?(?:lúc )?${HOUR}(?:\\s?(?:-|đến|tới)\\s?${HOUR})?(?: ${PART})?`);
  const before = rest;
  let lunar = take(
    `(?:${PART} )?(?:(?:ngày )?(\\d{1,2})/(\\d{1,2}) âm(?: lịch)?|(rằm|(?:mùng|mồng) \\d{1,2})(?:(?:/| tháng )(\\d{1,2}|giêng|chạp))?(?: âm(?: lịch)?)?)`,
  );
  // Gõ không dấu "mua ram" thì chưa chắc là ngày rằm.
  if (plain && lunar?.[3] === 'ram' && !lunar[4] && !every) {
    rest = before;
    lunar = undefined;
  }
  const date = lunar ? undefined : take(
    `(?:${PART} )?(?:(hôm nay|nay|ngày mai|mai|ngày kia|mốt)|${WEEKDAY}( tuần sau| tuần tới)?|(?:ngày )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?|(\\d{1,2}) (ngày|tuần) nữa|(cuối tuần)(?: (sau|tới))?)`,
  );
  if (!every && !clock && !lunar && !date) return null;

  const found: QuickTask = { title: rest.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '') };
  const weekday = (name?: string, sunday?: string) =>
    sunday ? 0 : name ? (Number(name) || NUMBERS.indexOf(name) + 2) - 1 : undefined;

  const [dayPart, relative, name, sunday, nextWeek, dayOfMonth, month, year, count, unit, weekend, afterWeekend] = date ?? [];
  const part = lunar?.[0] ?? dayPart;
  const later = nextWeek ?? afterWeekend;
  const onDay = weekend ? 6 : weekday(name, sunday) ?? weekday(every?.[1], every?.[2]);
  if (lunar) {
    const [, d, m, name, ofMonth = m] = lunar;
    found.day = nextLunar(today, name === 'ram' ? 15 : Number(d ?? name!.split(' ')[1]), ofMonth);
    if (!found.day) return null;
  } else if (relative) found.day = addDays(today, RELATIVE[relative]);
  else if (count) found.day = addDays(today, Number(count) * (unit === 'tuan' ? 7 : 1));
  else if (dayOfMonth) {
    const inYear = (y: string) => `${y}-${month!.padStart(2, '0')}-${dayOfMonth.padStart(2, '0')}`;
    const thisYear = inYear(today.slice(0, 4));
    // Không ghi năm mà ngày đã qua thì là năm sau.
    found.day = year ? inYear(year) : thisYear < today ? inYear(String(Number(today.slice(0, 4)) + 1)) : thisYear;
    if (!isDay(found.day)) return null;
  } else if (onDay !== undefined) {
    const now = toDate(today).getDay();
    // Tuần tính từ thứ hai.
    found.day = addDays(today, later ? 7 - ((now + 6) % 7) + ((onDay + 6) % 7) : (onDay - now + 7) % 7);
  }
  if (every) {
    const cycle = every[0];
    const base = toDate(found.day ?? today).getDay();
    found.repeat = cycle === 'ngay' ? 'daily' : cycle === 'thang' ? (lunar ? 'lunar-monthly' : 'monthly') : cycle === 'nam' ? (lunar ? 'lunar-yearly' : 'yearly') : `weekly:${base}`;
  }

  if (clock) {
    const [before, hour, minute, endHour, endMinute, after] = clock;
    const when = before ?? after ?? part;
    const time = to24(hour!, minute, when);
    if (!time) return null;
    found.time = time;
    const end = endHour && to24(endHour, endMinute, when);
    if (end && end > time) found.end = end;
  } else if (part) found.time = PART_TIME[part];
  return found;
}

/** Ngày dương gần nhất, tính cả hôm nay, trùng ngày âm này. Không có trong một năm tới thì undefined. */
function nextLunar(today: Day, day: number, month?: string): Day | undefined {
  const wanted = month === 'gieng' ? 1 : month === 'chap' ? 12 : month && Number(month);
  for (let i = 0; i < 400; i++) {
    const at = addDays(today, i);
    const now = lunarOf(at);
    if (now.day === day && (!wanted || (now.month === wanted && !now.leap))) return at;
  }
}

function to24(hour: string, minute = '0', part?: string): Time | null {
  let h = Number(hour);
  const m = minute === 'ruoi' ? 30 : Number(minute);
  const evening = part === 'chieu' || part === 'toi' || (part === 'dem' && h >= 7) || (part === 'trua' && h <= 3);
  if (evening && h < 12) h += 12;
  else if (part === 'dem' && h === 12) return null; // nửa đêm thuộc ngày nào thì không chắc
  return h < 24 && m < 60 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : null;
}
