import { isGoogleReturn } from '@/account/google';

/** Đăng nhập Google xong thì mở trang tài khoản, vì đường quay về không phải là một màn hình. */
export const redirectSystemPath = ({ path }: { path: string }) => (isGoogleReturn(path) ? '/tai-khoan?mo=profile' : path);
