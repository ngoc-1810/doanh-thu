import { strFromU8, unzipSync } from 'fflate';

const MAX_UNPACKED = 30_000_000; // file nén nhỏ vẫn có thể bung ra rất lớn, làm app hết bộ nhớ

/** Các dòng của trang tính đầu tiên trong file Excel .xlsx. Ngày là số ngày kiểu Excel, để nguyên cho phía đọc đổi. */
export function readXlsx(bytes: Uint8Array): string[][] {
  let total = 0;
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize }) => {
      if (!/^xl\/(worksheets\/sheet\d+|sharedStrings)\.xml$/.test(name)) return false;
      total += originalSize;
      if (total > MAX_UNPACKED) throw new Error('File quá lớn.');
      return true;
    },
  });
  const sheet = Object.keys(files).filter((n) => n.includes('sheet')).sort((a, b) => a.length - b.length || (a < b ? -1 : 1))[0];
  if (!sheet) throw new Error('Không thấy trang tính.');
  const shared = files['xl/sharedStrings.xml'] ? all(strFromU8(files['xl/sharedStrings.xml']), 'si').map(({ body }) => textOf(body)) : [];
  return all(strFromU8(files[sheet]), 'row').map(({ body }) => {
    const row: string[] = [];
    for (const cell of all(body, 'c')) {
      const type = cell.attributes.match(/\bt="(\w+)"/)?.[1];
      const value = unescape(all(cell.body, 'v')[0]?.body ?? '');
      // Ô trống bị bỏ khỏi file, nên phải đặt theo tên cột.
      const column = cell.attributes.match(/\br="([A-Z]+)/)?.[1];
      const index = column ? [...column].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
      row[index] = type === 's' ? (shared[Number(value)] ?? '') : type === 'inlineStr' ? textOf(cell.body) : !type || type === 'n' ? whole(value) : value;
    }
    return Array.from(row, (x) => x ?? '');
  });
}

/** Tiền đồng và số ngày đều là số nguyên; bỏ phần lẻ để không nhầm với dấu ngăn hàng nghìn. */
const whole = (value: string) => (value ? String(Math.trunc(Number(value))) : '');
const textOf = (xml: string) => all(xml, 't').map(({ body }) => unescape(body)).join('');
const all = (xml: string, tag: string) =>
  [...xml.matchAll(new RegExp(`<(?:\\w+:)?${tag}((?:\\s[^>]*?)?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${tag}>)`, 'g'))].map((m) => ({ attributes: m[1], body: m[2] ?? '' }));
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescape = (text: string) =>
  text.replace(/&(#x?[\da-f]+|\w+);/gi, (match, name: string) =>
    name[0] === '#' ? String.fromCodePoint(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1))) : (ENTITIES[name] ?? match));
