import { fireEvent, render, screen } from '@testing-library/react-native';
import { reloadAsync, useUpdates } from 'expo-updates';
import { Text } from 'react-native';

import { Screen } from './ui';

jest.mock('expo-updates', () => ({ reloadAsync: jest.fn(), useUpdates: jest.fn() }));

test('chỉ hiện nút Cập nhật khi bản mới đã tải xong, bấm thì mở lại app', async () => {
  jest.mocked(useUpdates).mockReturnValue({ isUpdatePending: false } as ReturnType<typeof useUpdates>);
  await render(<Screen><Text>Nội dung</Text></Screen>);
  expect(screen.queryByText('Cập nhật')).toBeNull();

  jest.mocked(useUpdates).mockReturnValue({ isUpdatePending: true } as ReturnType<typeof useUpdates>);
  await screen.rerender(<Screen><Text>Nội dung</Text></Screen>);
  await fireEvent.press(screen.getByText('Cập nhật'));
  expect(reloadAsync).toHaveBeenCalled();
});
