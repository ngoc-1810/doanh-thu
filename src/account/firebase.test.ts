import { deleteAccount, signIn } from './firebase';

const jwt = (age: number) => `x.${btoa(JSON.stringify({ name: 'a', auth_time: 1000, iat: 1000 + age }))}.y`;

test('xoá tài khoản: đăng nhập đã lâu thì dừng trước khi xoá dữ liệu; vừa đăng nhập thì xoá dữ liệu trước', async () => {
  let age = 3600;
  const sent: string[] = [];
  globalThis.fetch = jest.fn(async (url: string, { body }: { body?: string }) => {
    sent.push(`${url.split(/[:?]/).at(url.includes('key=') ? -2 : -1)} ${body ?? ''}`);
    const json = url.includes('securetoken')
      ? { id_token: jwt(age), expires_in: '3600' }
      : url.endsWith('/users/u1') ? { fields: { parts: { stringValue: '2' } } } : { localId: 'u1', idToken: 't', expiresIn: '3600' };
    return { status: 200, json: async () => json };
  }) as never;
  const session = await signIn('a@b.c', 'x', false);
  sent.length = 0;
  await expect(deleteAccount(session)).rejects.toThrow('đăng nhập lại');
  expect(sent.some((x) => /^(commit|delete)/.test(x))).toBe(false);

  age = 5;
  await deleteAccount(session);
  const [wipe, remove] = sent.slice(-2);
  expect(wipe).toMatch(/^commit .*data\/0.*data\/1.*info\/profile/);
  expect(remove).toMatch(/^delete /);
});
