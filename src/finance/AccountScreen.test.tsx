import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { AccountProvider } from '../account/AccountContext';
import { AccountScreen } from './AccountScreen';
import { FinanceProvider } from './FinanceContext';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), getAllKeys: async () => [], setItem: jest.fn(async () => {}) },
}));

const openPage = async (initialUrl: string) => {
  await renderRouter({ 'tai-khoan': AccountScreen }, {
    initialUrl, wrapper: ({ children }) => <FinanceProvider><AccountProvider>{children}</AccountProvider></FinanceProvider>,
  });
  jest.useRealTimers();
};

test('đường dẫn mở thẳng một mục, bấm nút quay lại thì về danh mục', async () => {
  await openPage('/tai-khoan?mo=debts');
  await fireEvent.press(await screen.findByLabelText('Quay lại'));
  expect(screen.queryByLabelText('Quay lại')).toBeNull();
  await fireEvent.press(screen.getByText('Màu và nền'));
  expect(await screen.findByLabelText('Quay lại')).toBeTruthy();
});

test('đang sửa dở một khoản nhỏ thì chạm khoản khác không làm mất phần đang nhập', async () => {
  await openPage('/tai-khoan');
  await fireEvent.press(await screen.findByText('Khoản chi và ngân sách'));
  await fireEvent.press(await screen.findByText('Sữa'));
  await fireEvent.changeText(screen.getByLabelText('Tên khoản nhỏ'), 'Sữa tươi');
  await fireEvent.press(screen.getByText('Thể thao'));
  expect(screen.queryByText('Thêm khoản')).toBeNull();
  expect(screen.getByLabelText('Tên khoản nhỏ').props.value).toBe('Sữa tươi');

  await fireEvent.changeText(screen.getByLabelText('Ngân sách mỗi tháng'), '300000');
  await fireEvent.press(screen.getByText('Lưu khoản nhỏ'));
  expect(await screen.findByText('Sữa tươi')).toBeTruthy();
  expect(screen.getByText('300.000 đ/tháng')).toBeTruthy();
});

test('đổi tên tài khoản thành tên ngân hàng có sẵn, thấy ngay ở mọi chỗ', async () => {
  await openPage('/tai-khoan?mo=wallets');
  await fireEvent.press(await screen.findByText('Tiền tài khoản'));
  await fireEvent.press((await screen.findAllByText('Tài khoản')).at(-1)!); // dòng ví, sau tiêu đề trang
  await fireEvent.press(await screen.findByText('Đổi tên'));
  await fireEvent.press(await screen.findByText('MB Bank'));
  await fireEvent.press(screen.getByText('Lưu'));
  expect(screen.queryByLabelText('Tên ví')).toBeNull();
  expect((await screen.findAllByText('MB Bank')).length).toBe(2); // tiêu đề ví và dòng ví
});
