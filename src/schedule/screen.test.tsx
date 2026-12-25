import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { DefaultTheme, ThemeProvider } from 'expo-router';

import LichScreen from '../app/index';
import { completeReminder } from '../reminders';
import { toDay } from './model';
import { reminderKey } from './plan';
import { addTask, listTasks } from './store';

jest.mock('../db', () => jest.requireActual('./testing/fake-db'));

test('tích trên màn hình và bấm "Hoàn thành" trên thông báo đều lưu lại', async () => {
  const day = toDay(new Date());
  await addTask({ title: 'Uống sữa', day, time: '23:59', repeat: 'none' });
  const [t] = await listTasks();
  await render(<LichScreen />, {
    wrapper: ({ children }) => <ThemeProvider value={DefaultTheme}>{children}</ThemeProvider>,
  });
  const box = await screen.findByRole('checkbox', { name: 'Hoàn thành: Uống sữa' });

  await fireEvent.press(box);
  await waitFor(async () => expect((await listTasks())[0].doneDays).toEqual([day]));
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
  await fireEvent.press(screen.getByRole('checkbox'));
  await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());

  await act(() => completeReminder(reminderKey(t.id, day)));
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
  expect((await listTasks())[0].doneDays).toEqual([day]);
});
