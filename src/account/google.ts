// Đăng nhập Google qua Safari rồi quay lại app, không dùng thư viện nên đưa được qua nút Cập nhật.
import { uuid } from 'expo';
import Storage from 'expo-sqlite/kv-store';

import { FIREBASE } from './config';
import { sha256 } from './sha256';

const PENDING_KEY = 'account-google';
// App đã cài nhận sẵn đường này, vì nó là mã app. Google chỉ chấp nhận đúng mã app đã đăng ký.
const RETURN = 'com.quanlycanhan.app:/oauthredirect';

type Pending = { state: string; verifier: string; sheet?: boolean };
// Chỉ xin quyền với file do chính app tạo, không thấy các file khác trong Drive.
const SHEET_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const isGoogleReturn = (url: string) => url.startsWith('com.quanlycanhan.app:') && url.includes('oauthredirect');

/** Trang đăng nhập Google. `sheet`: chỉ xin quyền tạo bảng tính, không đăng nhập vào app. Ghi lại mã bí mật của lần này vào máy, vì iPhone có thể đóng app trong lúc mở Safari. */
export async function googleUrl(sheet?: boolean): Promise<string> {
  const pending: Pending = { state: uuid.v4(), verifier: `${uuid.v4()}${uuid.v4()}`, sheet };
  await Storage.setItem(PENDING_KEY, JSON.stringify(pending));
  const query = {
    client_id: FIREBASE.googleClientId, redirect_uri: RETURN, response_type: 'code', scope: sheet ? SHEET_SCOPE : 'openid email profile',
    state: pending.state, code_challenge: sha256(pending.verifier), code_challenge_method: 'S256', prompt: 'select_account',
  };
  return `https://accounts.google.com/o/oauth2/v2/auth?${Object.entries(query).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

/** Đọc đường quay về. Trả về null khi không phải của lần đăng nhập đang chờ, hoặc người dùng đã huỷ. Mỗi lần chỉ dùng được một lượt. */
export async function readReturn(url: string): Promise<{ exchange: object; sheet: boolean } | null> {
  if (!isGoogleReturn(url)) return null;
  const saved = await Storage.getItem(PENDING_KEY);
  if (!saved) return null;
  const { state, verifier, sheet = false }: Pending = JSON.parse(saved);
  const get = (name: string) => {
    const value = url.match(new RegExp(`[?&]${name}=([^&#]*)`))?.[1];
    return value && decodeURIComponent(value);
  };
  if (get('state') !== state) return null;
  await Storage.removeItem(PENDING_KEY);
  const code = get('code');
  return code
    ? { sheet, exchange: { grant_type: 'authorization_code', client_id: FIREBASE.googleClientId, redirect_uri: RETURN, code, code_verifier: verifier } }
    : null;
}
