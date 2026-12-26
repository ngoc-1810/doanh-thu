// Ảnh hoá đơn trên tài khoản: mỗi ảnh một tài liệu, chỉ gửi một lần, chỉ tải khi mở xem.
import Storage from 'expo-sqlite/kv-store';

import type { FinanceData } from '../finance/model';
import { getPhoto, keepPhoto, photoIds } from '../finance/photo';
import * as firebase from './firebase';
import type { Session } from './firebase';

/** Gửi ảnh mới lên và xoá ảnh không còn khoản nào dùng. Chỉ gọi khi dữ liệu trên máy đã khớp với tài khoản. */
export async function syncPhotos(s: Session, data: FinanceData) {
  const key = `account-photos-${s.uid}`;
  const known = new Set<string>(JSON.parse((await Storage.getItem(key)) ?? '[]')); // ảnh đã có trên tài khoản
  const used = photoIds(data);
  const save = () => Storage.setItem(key, JSON.stringify([...known]));
  for (const id of used) {
    if (known.has(id)) continue;
    const base64 = await getPhoto(id);
    if (base64) await firebase.savePhoto(s, id, base64);
    known.add(id); // không có trên máy này là do máy khác gửi lên
    await save();
  }
  for (const id of known) {
    if (used.has(id)) continue;
    await firebase.deletePhotos(s, [id]);
    known.delete(id);
    await save();
  }
}

/** Ảnh trên máy, không có thì tải từ tài khoản rồi giữ lại. */
export async function loadPhoto(s: Session | null, id: string): Promise<string | null> {
  const local = await getPhoto(id);
  if (local || !s) return local;
  const remote = await firebase.getPhoto(s, id);
  if (remote) await keepPhoto(id, remote);
  return remote;
}
