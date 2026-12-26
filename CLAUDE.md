@AGENTS.md

# Quản lý

App quản lý cá nhân bằng tiếng Việt: lịch có nhắc việc và thu chi. Làm theo hai app mẫu Money Lover và Sổ thu chi (Komorebi).

## Quy tắc riêng

- Chữ trên màn hình, ghi chú trong mã và lời commit viết bằng tiếng Việt. Câu ngắn, từ dễ hiểu.
- Mọi thay đổi phải tới app qua nút **Cập nhật**, không bao giờ bắt cài lại hay cài đè. Lần cài lại gần nhất là bản 1.2.0 (Keychain, đổi tên bộ hình biểu tượng), do người dùng đồng ý. Vì vậy không thêm thư viện có phần gốc, quyền điện thoại, không sửa `modules/` và hình biểu tượng, không nâng SDK, không sửa phần gốc trong `app.json`. `cap-nhat.yml` so mã nền tảng và dừng nếu bị đổi. Người dùng không cần Face ID và mã PIN.
- Mã vào nhánh `main` thì `.github/workflows/cap-nhat.yml` tự kiểm thử rồi gửi bản mới tới app. Chỉ gộp vào `main` khi người dùng đồng ý.
- Phải đăng nhập mới dùng được app (`Gate` trong `_layout.tsx`). Dữ liệu thật nằm trong máy người dùng và trên tài khoản Firebase, các máy tự đồng bộ mỗi 5 giây, không hỏi giữ bản nào (`src/account/`, gửi cả bản một lần, `merge.ts` gộp từng khoản theo id). Thêm danh sách mới vào `FinanceData` thì thêm vào `mergeBook`, và mỗi mục phải có `id` riêng cho mọi máy (`newId`). Đổi `FinanceData` thì `parseSaved` phải đọc được dữ liệu cũ; trường mới để không bắt buộc.
- Nhiều sổ: `FinanceData` ngoài cùng là sổ đang mở, sổ khác nằm trong `books` (`src/finance/books.ts`). Trường dùng chung cho cả app thì thêm vào `SHARED`.
- Mã giữ đăng nhập nằm trong Keychain (`src/account/session.ts`), không ghi vào kho thường hay in ra log.
- Repository công khai: không đưa khóa hay dữ liệu thu chi thật lên.

## Mã

- `src/finance/model.ts`: mọi phép tính tiền, là hàm thuần nhận và trả về `FinanceData`. Tiền là số nguyên VND. Màn hình chỉ đổi dữ liệu qua `update` của `useFinance`.
- `src/ui.tsx`: thành phần dùng chung (`Card`, `Hero`, `Row`, `SectionTitle`, `Sheet`, `Button`). Dùng lại, không tự vẽ dòng hay nút riêng.
- `src/motion.tsx`: `Press` (nút, dòng chạm được), `useDuration` (thời lượng, tự tắt khi máy bật Giảm chuyển động), `GLASS` (máy có kính lỏng, dùng thanh tab `NativeTabs` của hệ thống, xem `src/app/_layout.tsx`).
- `src/theme.tsx`: màu cho nền sáng và tối. Không viết màu nền hay màu chữ trực tiếp trong màn hình.

- `modules/urgent-alarm`, `src/schedule/alarms.ts`: việc Gấp reo bằng AlarmKit (iOS 26). Android dùng kênh thông báo `gap` theo âm lượng báo thức.
- `src/finance/trash.ts`: Thùng rác, tự bỏ sau 30 ngày. Hàm xoá thứ gì thì gọi `throwAway` cho thứ đó; khoản thu chi nằm riêng ở `trash` (`deleteEntries`). Thêm loại mới thì sửa cả `Thrown`, `putBack`, `liveIds` và `TrashCard`.
- `src/finance/photo.ts`: ảnh hoá đơn, cất dạng base64 trong kv-store, khoá `anh-` + mã. `Transaction.photo` chỉ giữ mã. `src/account/photos.ts` gửi ảnh lên tài khoản, tách khỏi bản dữ liệu chính.

## Giao diện

- Mỗi màn hình chỉ có một nút chính. Phần ít dùng để thành một dòng trong tab Tài khoản, chạm vào mới mở.
- Cỡ chữ chỉ dùng 12 (nhãn nhỏ), 14 (chữ phụ), 16 (chữ chính), 18 (đầu mục), 26 và 34 (số tiền lớn), 30 (tên tab).
- Không hiện khung trống hay đoạn hướng dẫn dài.
- Mỗi tab có nhiều nhất một thẻ `Hero` (nền dải màu, chữ trắng) cho con số quan trọng nhất. Bóng, dải màu lấy từ `useColors`, không tự đặt.
- Đỏ chỉ dành cho tiền chi và cảnh báo, xanh lá cho tiền thu.

## Kiểm tra trước khi xong

Có thay đổi người dùng nhìn thấy thì ghi vào `CHANGELOG.md`. Mục đầu tiên hiện nguyên văn trong bảng "Đã có bản mới" (`app.config.js`, `src/UpdatePopup.tsx`), nên viết ngắn, chỉ kể thứ người dùng thấy.

```bash
npm run typecheck
npm test
npx expo start --web   # xem thử cả nền sáng và nền tối
```
