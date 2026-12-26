import { createHash } from 'node:crypto';

import { sha256 } from './sha256';

test('SHA-256 khớp thư viện chuẩn ở mọi độ dài', () => {
  for (let n = 0; n < 200; n++) {
    const text = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 31 + n * 7) % 90))).join('');
    expect(sha256(text)).toBe(createHash('sha256').update(text).digest('base64url'));
  }
});
