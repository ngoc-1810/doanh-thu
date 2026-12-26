import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { checkForUpdateAsync, fetchUpdateAsync, reloadAsync, useUpdates } from 'expo-updates';
import { AppState } from 'react-native';

import { UpdatePopup } from './UpdatePopup';

const mockSteps: string[] = [];
jest.mock('expo-updates', () => ({
  isEnabled: true, checkForUpdateAsync: jest.fn(async () => ({ isAvailable: true })), fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(async () => void mockSteps.push('mở lại')), useUpdates: jest.fn(),
}));
jest.mock('./finance/FinanceContext', () => ({ useFinance: () => ({ flush: async () => void mockSteps.push('lưu xong') }) }));
const pending = (isUpdatePending: boolean) => jest.mocked(useUpdates).mockReturnValue({
  isUpdatePending, downloadedUpdate: { manifest: { extra: { expoClient: { extra: { notes: ['Nút kính lỏng', 5] } } } } },
} as unknown as ReturnType<typeof useUpdates>);

test('tải xong mới hiện, bấm thì lưu dữ liệu trước rồi mới mở lại app', async () => {
  pending(false);
  await render(<UpdatePopup />);
  expect(screen.queryByText('Đã có bản mới')).toBeNull();

  pending(true);
  await screen.rerender(<UpdatePopup />);
  expect(screen.getByText('Nút kính lỏng')).toBeTruthy();
  await fireEvent.press(screen.getByText('Cập nhật ngay'));
  expect(mockSteps).toEqual(['lưu xong', 'mở lại']);
});

test('không mở lại được thì không để người dùng kẹt', async () => {
  pending(true);
  jest.mocked(reloadAsync).mockRejectedValueOnce(new Error('hỏng'));
  await render(<UpdatePopup />);
  await fireEvent.press(screen.getByText('Cập nhật ngay'));
  expect(screen.queryByText('Đã có bản mới')).toBeNull();
});

test('mở lại app từ nền thì tìm và tải bản mới', async () => {
  pending(false);
  const listen = jest.spyOn(AppState, 'addEventListener');
  await render(<UpdatePopup />);
  await act(async () => listen.mock.calls.at(-1)![1]('active'));
  expect(checkForUpdateAsync).toHaveBeenCalled();
  expect(fetchUpdateAsync).toHaveBeenCalled();
});
