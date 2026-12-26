/** Lãi gửi tiết kiệm, trả một lần cuối kỳ. `rate` là phần trăm mỗi năm. */
export const savingInterest = (amount: number, rate: number, months: number) => Math.round((amount * rate * months) / 1200);

/** Trả góp đều mỗi tháng, lãi tính trên số nợ còn lại. */
export function loan(amount: number, rate: number, months: number): { monthly: number; interest: number } {
  const r = rate / 1200;
  const monthly = r ? (amount * r) / (1 - (1 + r) ** -months) : amount / months;
  return { monthly: Math.round(monthly), interest: Math.round(monthly * months - amount) };
}
