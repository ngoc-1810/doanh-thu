import { fireEvent, render, screen } from '@testing-library/react-native';
import { checkForUpdateAsync, fetchUpdateAsync } from 'expo-updates';

import { UpdateCard } from './UpdateCard';

jest.mock('expo-updates', () => ({
  isEnabled: true, createdAt: null, checkForUpdateAsync: jest.fn(), fetchUpdateAsync: jest.fn(async () => ({ isNew: true })),
  reloadAsync: jest.fn(), useUpdates: () => ({ isUpdatePending: false }),
}));

test('bấm tìm bản mới: có thì tải, không có hoặc mất mạng thì báo', async () => {
  const check = jest.mocked(checkForUpdateAsync);
  await render(<UpdateCard />);

  check.mockResolvedValueOnce({ isAvailable: false } as Awaited<ReturnType<typeof checkForUpdateAsync>>);
  await fireEvent.press(screen.getByText('Tìm bản mới'));
  expect(await screen.findByText('Bạn đang dùng bản mới nhất.')).toBeTruthy();
  expect(fetchUpdateAsync).not.toHaveBeenCalled();

  check.mockRejectedValueOnce(new Error('mất mạng'));
  await fireEvent.press(screen.getByText('Tìm bản mới'));
  expect(await screen.findByText(/kiểm tra mạng/)).toBeTruthy();

  check.mockResolvedValueOnce({ isAvailable: true } as Awaited<ReturnType<typeof checkForUpdateAsync>>);
  await fireEvent.press(screen.getByText('Tìm bản mới'));
  expect(fetchUpdateAsync).toHaveBeenCalledTimes(1);
});
