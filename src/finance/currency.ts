import { MAX_AMOUNT } from './model';

/**
 * Đọc số có phần lẻ, bàn phím tiếng Việt gõ dấu phẩy còn tiếng Anh gõ dấu chấm.
 * shortcut: dấu cuối có đúng 3 chữ số theo sau là dấu ngăn hàng nghìn, nên 18,455 thành 18455; đổi khi có người cần 3 số lẻ.
 */
export function parseDecimal(text: string): number {
  const parts = text.replace(/[^\d.,]/g, '').split(/[.,]/);
  const last = parts.length > 1 ? parts.pop()! : '';
  const whole = parts.join('');
  return Number(last.length === 3 && Number(whole) > 0 ? whole + last : `${whole || 0}.${last || 0}`);
}

export const toVnd = (amount: number, rate: number) => Math.min(Math.round(amount * rate), MAX_AMOUNT);

/** Một đơn vị ngoại tệ bằng bao nhiêu đồng, theo tỷ giá mới nhất trên mạng. Chỉ gửi đi mã tiền. */
export async function fetchRate(code: string): Promise<number> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15_000);
  try {
    const response = await fetch(`https://open.er-api.com/v6/latest/${code}`, { signal: stop.signal });
    const rate = (await response.json()).rates?.VND;
    if (!(rate > 0)) throw new Error('Không có tỷ giá.');
    return Number(rate.toFixed(rate < 1000 ? 2 : 0)); // ba số lẻ sẽ bị đọc thành hàng nghìn
  } finally {
    clearTimeout(timer);
  }
}
