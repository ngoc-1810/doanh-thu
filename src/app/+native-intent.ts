import { isGoogleReturn } from '@/account/google';

/** Từ Google quay về thì mở Trang chủ, vì đường quay về không phải là một màn hình. */
export const redirectSystemPath = ({ path }: { path: string }) => (isGoogleReturn(path) ? '/' : path);
