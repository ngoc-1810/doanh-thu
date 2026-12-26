import { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync, reverseGeocodeAsync } from 'expo-location';

const WAIT = 15_000;

/** Địa chỉ chỗ đang đứng. Chỉ hỏi quyền và lấy vị trí khi người dùng bấm. Không tra được địa chỉ thì trả về toạ độ, vẫn mở được bản đồ. */
export async function currentPlace(): Promise<string> {
  if (!(await requestForegroundPermissionsAsync()).granted) {
    throw new Error('Vị trí đang tắt cho app này. Hãy bật trong phần Cài đặt của điện thoại, hoặc tự gõ địa điểm.');
  }
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<null>((done) => {
    timer = setTimeout(() => done(null), WAIT);
  });
  const found = await Promise.race([getCurrentPositionAsync({ accuracy: Accuracy.High }).catch(() => null), late]);
  clearTimeout(timer!);
  if (!found) throw new Error('Chưa lấy được vị trí. Hãy thử lại hoặc tự gõ địa điểm.');
  const { latitude, longitude } = found.coords;
  const [a] = await reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
  const street = [a?.streetNumber, a?.street].filter(Boolean).join(' ');
  // Tên chỗ thường chính là số nhà và tên đường, nên bỏ phần trùng.
  const parts = [...new Set([a?.name, street, a?.district, a?.city ?? a?.region].filter(Boolean))];
  return (parts.join(', ') || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`).slice(0, 100);
}
