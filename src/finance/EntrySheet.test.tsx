import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { EntrySheet } from './EntrySheet';
import { FinanceProvider, useFinance } from './FinanceContext';
import { addTransaction, EMPTY_DATA, toDateString, type FinanceData } from './model';
import { addPhotos, photoIds } from './photo';
import { currentPlace } from './place';
import { AppTheme } from '../theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), getAllKeys: async () => [], setItem: jest.fn(async () => {}) },
}));

jest.mock('./photo', () => ({ ...jest.requireActual('./photo'), addPhotos: jest.fn(), cleanPhotos: async () => {} }));
jest.mock('./place', () => ({ currentPlace: jest.fn() }));
jest.mock('../account/AccountContext', () => ({ useAccount: () => ({ loadPhoto: async () => 'xx' }) }));

const value = (label: string) => screen.getByLabelText(label).props.value;

test('lưu và ghi tiếp: xoá ô nhập để ghi khoản mới, lỗi thì giữ nguyên', async () => {
  const close = jest.fn();
  await render(<AppTheme><EntrySheet data={EMPTY_DATA} onClose={close} /></AppTheme>, { wrapper: FinanceProvider });
  await fireEvent.changeText(screen.getByLabelText('Số tiền'), '20000');
  await fireEvent.press(screen.getByText('Lưu và ghi tiếp'));
  expect(value('Số tiền')).toBe('20.000'); // chưa chọn khoản nhỏ

  await fireEvent.press(screen.getByText('Ăn uống'));
  await fireEvent.press(screen.getByText('Lưu và ghi tiếp'));
  expect(value('Số tiền')).toBe('');
  expect(screen.getByText('Đã lưu. Ghi khoản tiếp theo.')).toBeTruthy();
  expect(close).not.toHaveBeenCalled();
});

test('dán chữ hóa đơn vào ô Ghi nhanh thì điền sẵn, không thấy tổng tiền thì báo', async () => {
  await render(<AppTheme><EntrySheet data={EMPTY_DATA} onClose={() => {}} /></AppTheme>, { wrapper: FinanceProvider });
  const paste = (text: string) => fireEvent.changeText(screen.getByLabelText('Ghi nhanh bằng một câu'), text);
  await paste('KOMOREBI MART\nTổng cộng 131.000');
  expect(value('Số tiền')).toBe('131.000');
  expect(value('Ghi chú')).toBe('KOMOREBI MART');
  expect(screen.getByText(/Đã đọc hóa đơn/)).toBeTruthy();
  await paste('KOMOREBI MART\nCảm ơn quý khách');
  expect(value('Số tiền')).toBe('');
  expect(screen.getByText(/Chưa đọc được tổng tiền/)).toBeTruthy();
});

test('hay ghi: chạm một cái là điền đủ số tiền, mục và ghi chú', async () => {
  const today = toDateString(new Date());
  let data = EMPTY_DATA;
  for (let i = 0; i < 3; i++) {
    data = addTransaction(data, { kind: 'expense', amount: 35_000, wallet: 'cash', categoryId: 'an-uong', note: 'cà phê', date: today });
  }
  await render(<AppTheme><EntrySheet data={data} onClose={() => {}} /></AppTheme>, { wrapper: FinanceProvider });
  await fireEvent.press(screen.getByLabelText('Hay ghi: cà phê, 35.000 đ'));
  expect(value('Số tiền')).toBe('35.000');
  expect(value('Ghi chú')).toBe('cà phê');
  expect(screen.getByRole('radio', { name: /Ăn uống/ })).toBeChecked();
});

const Live = ({ onSaved }: { onSaved?: () => void }) => {
  const { data } = useFinance();
  if (data) mockLatest.data = data;
  return data ? <EntrySheet data={data} onSaved={onSaved} onClose={() => {}} /> : null;
};
const mockLatest: { data: FinanceData } = { data: EMPTY_DATA };
const add = jest.mocked(addPhotos);
const shoot = async (from: string, ...photos: { id: string; text: string }[]) => {
  add.mockResolvedValueOnce(photos);
  await fireEvent.press(screen.getByLabelText(from));
};
const start = async (onSaved?: () => void) => {
  await render(<AppTheme><Live onSaved={onSaved} /></AppTheme>, { wrapper: FinanceProvider });
  await screen.findByLabelText('Chụp hoá đơn');
};

test('chụp hoá đơn: điền số tiền và đính ảnh; huỷ hoặc lỗi thì giữ nguyên; chụp thêm phần thì đọc chung', async () => {
  await start();
  add.mockRejectedValueOnce(new Error('Camera đang tắt'));
  await fireEvent.press(screen.getByLabelText('Chụp hoá đơn'));
  expect(await screen.findByText('Camera đang tắt')).toBeTruthy();
  await shoot('Chụp hoá đơn');
  expect(screen.queryByText('Bỏ ảnh')).toBeNull();

  await shoot('Chụp hoá đơn', { id: 'a', text: 'KOMOREBI MART\nSữa 32.000\nTổng 32.000' });
  expect(await screen.findByLabelText('Xem ảnh hoá đơn')).toBeTruthy();
  expect(value('Số tiền')).toBe('32.000');
  expect(value('Ghi chú')).toBe('KOMOREBI MART');
  await fireEvent.press(screen.getByText('Ăn uống'));
  await shoot('Chụp phần tiếp theo', { id: 'b', text: 'Rau 9.000\nTổng cộng 131.000' });
  expect(value('Số tiền')).toBe('131.000');
  expect(value('Ghi nhanh bằng một câu')).toBe('');
  expect(await screen.findAllByLabelText('Xem ảnh hoá đơn')).toHaveLength(2);
  await fireEvent.press(screen.getByText('Lưu'));
  expect(mockLatest.data.transactions[0]).toMatchObject({ amount: 131_000, categoryId: 'an-uong', photo: 'a', photoMore: ['b'] });
  expect([...photoIds(mockLatest.data)]).toEqual(['a', 'b']);
});

test('chụp hoá đơn xong gõ thêm: "trà sữa" thì giữ số tiền của hoá đơn, "50k" thì chỉ đổi số tiền', async () => {
  await start();
  await shoot('Chụp hoá đơn', { id: 'a', text: 'QUÁN BA\nTổng cộng 131.000' });
  const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Ghi nhanh bằng một câu'), text);
  await type('trà sữa trân châu');
  expect([value('Số tiền'), value('Ghi chú')]).toEqual(['131.000', 'trà sữa trân châu']);
  expect(screen.getByRole('radio', { name: /Ăn uống/ })).toBeChecked();
  await type('50k');
  expect([value('Số tiền'), value('Ghi chú')]).toEqual(['50.000', 'trà sữa trân châu']);
  expect(screen.getByRole('radio', { name: /Ăn uống/ })).toBeChecked();
});

test('đã gõ số tiền thì chỉ đính ảnh; bỏ ảnh đầu thì ảnh sau lên thay', async () => {
  await start();
  await fireEvent.changeText(screen.getByLabelText('Số tiền'), '9000');
  await shoot('Chụp hoá đơn', { id: 'a', text: 'QUÁN\nTổng cộng 50.000' });
  expect(value('Số tiền')).toBe('9.000');
  await shoot('Chụp phần tiếp theo', { id: 'b', text: '' });
  await fireEvent.press(screen.getAllByText('Bỏ ảnh')[0]);
  await fireEvent.press(screen.getByText('Khác'));
  await fireEvent.press(screen.getByText('Lưu'));
  expect(mockLatest.data.transactions[0]).toMatchObject({ amount: 9_000, photo: 'b' });
  expect(mockLatest.data.transactions[0].photoMore).toBeUndefined();
});

test('chọn nhiều ảnh: mỗi ảnh một khoản, thiếu mục thì không ghi khoản nào', async () => {
  const saved = jest.fn();
  await start(saved);
  const before = mockLatest.data.transactions.length;
  await shoot('Chọn ảnh từ thư viện', { id: 'x', text: 'Bún bò Huế\nTổng cộng 45.000' }, { id: 'y', text: 'KIOSK\nTổng cộng 20.000' }, { id: 'z', text: '' });
  await fireEvent.press(await screen.findByText('3 hoá đơn riêng'));
  await fireEvent.press(screen.getAllByText('Bỏ hoá đơn này')[2]);
  await fireEvent.press(screen.getByText('Lưu 2 khoản'));
  expect(screen.getByText(/^Hoá đơn 2: Hãy chọn khoản nhỏ/)).toBeTruthy();
  expect(mockLatest.data.transactions).toHaveLength(before);
  await fireEvent.press(screen.getByText('Chọn khoản nhỏ'));
  await fireEvent.press(screen.getAllByText('Khác')[0]);
  await fireEvent.press(screen.getByText('Lưu 2 khoản'));
  expect(mockLatest.data.transactions.slice(0, 2)).toMatchObject([
    { amount: 20_000, categoryId: 'khac', photo: 'y' }, { amount: 45_000, categoryId: 'an-uong', photo: 'x', note: 'Bún bò Huế' },
  ]);
  expect(saved).toHaveBeenCalledTimes(1);
});

test('chọn nhiều ảnh là một hoá đơn dài: gộp vào một khoản', async () => {
  await start();
  await shoot('Chọn ảnh từ thư viện', { id: 'p', text: 'MART\nSữa 32.000' }, { id: 'q', text: 'Tổng cộng 77.000' });
  await fireEvent.press(await screen.findByText('Một hoá đơn dài'));
  expect(value('Số tiền')).toBe('77.000');
  expect(await screen.findAllByLabelText('Xem ảnh hoá đơn')).toHaveLength(2);
});

/** Một việc chưa xong, để thử phần xảy ra trong lúc chờ. */
const wait = <T,>() => {
  let finish!: (value: T) => void;
  const promise = new Promise<T>((done) => (finish = done));
  return { promise, finish: (x: T) => act(async () => finish(x)) };
};

test('đang đọc ảnh: chưa cho lưu, số tiền gõ trong lúc chờ không bị ghi đè', async () => {
  await start();
  const { promise, finish } = wait<{ id: string; text: string }[]>();
  add.mockReturnValueOnce(promise);
  await fireEvent.press(screen.getByLabelText('Chụp hoá đơn'));
  await fireEvent.changeText(screen.getByLabelText('Số tiền'), '9000');
  await fireEvent.press(screen.getByText('Ăn uống'));
  const before = mockLatest.data.transactions.length;
  await fireEvent.press(screen.getByText('Lưu và ghi tiếp'));
  expect(screen.getByText(/^Đang đọc ảnh/)).toBeTruthy();
  expect(mockLatest.data.transactions).toHaveLength(before);
  await finish([{ id: 'cham', text: 'QUÁN\nTổng cộng 50.000' }]);
  expect(value('Số tiền')).toBe('9.000');
  await fireEvent.press(screen.getByText('Lưu'));
  expect(mockLatest.data.transactions[0]).toMatchObject({ amount: 9_000, photo: 'cham' });
});

test('chưa chọn một hay nhiều hoá đơn thì chưa cho lưu, chụp thêm thì không mất ảnh trước', async () => {
  await start();
  await shoot('Chọn ảnh từ thư viện', { id: 'm', text: '' }, { id: 'n', text: '' });
  await fireEvent.changeText(screen.getByLabelText('Số tiền'), '9000');
  await fireEvent.press(screen.getByText('Ăn uống'));
  const before = mockLatest.data.transactions.length;
  await fireEvent.press(screen.getByText('Lưu'));
  expect(screen.getByText(/^Hãy chọn 2 ảnh vừa thêm/)).toBeTruthy();
  expect(mockLatest.data.transactions).toHaveLength(before);
  await shoot('Chụp hoá đơn', { id: 'o', text: '' });
  expect(await screen.findByText('3 hoá đơn riêng')).toBeTruthy();
});

test('bỏ ảnh chụp nhầm rồi chụp lại: chỉ đọc ảnh còn lại', async () => {
  await start();
  await shoot('Chụp hoá đơn', { id: 'nham', text: 'QUÁN A\nTổng thanh toán 50.000' });
  expect(value('Số tiền')).toBe('50.000');
  await fireEvent.press(await screen.findByText('Bỏ ảnh'));
  await shoot('Chụp hoá đơn', { id: 'dung', text: 'QUÁN B\nTổng cộng 20.000' });
  expect(value('Số tiền')).toBe('20.000');
});

test('vị trí tìm xong muộn không ghi đè chữ vừa gõ, không rơi sang khoản sau', async () => {
  await start();
  await fireEvent.press(screen.getByText('Ở đâu, với ai'));
  const first = wait<string>();
  jest.mocked(currentPlace).mockReturnValueOnce(first.promise);
  await fireEvent.press(screen.getByLabelText('Lấy vị trí hiện tại'));
  await fireEvent.changeText(screen.getByLabelText('Địa điểm'), 'Nhà bà');
  await first.finish('12 Lê Lợi');
  expect(value('Địa điểm')).toBe('Nhà bà');

  const second = wait<string>();
  jest.mocked(currentPlace).mockReturnValueOnce(second.promise);
  await fireEvent.press(screen.getByLabelText('Lấy vị trí hiện tại'));
  await fireEvent.changeText(screen.getByLabelText('Số tiền'), '9000');
  await fireEvent.press(screen.getByText('Ăn uống'));
  await fireEvent.press(screen.getByText('Lưu và ghi tiếp'));
  await second.finish('12 Lê Lợi');
  await fireEvent.press(screen.getByText('Ở đâu, với ai'));
  expect(value('Địa điểm')).toBe('');
});
