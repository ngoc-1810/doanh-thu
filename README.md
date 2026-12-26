# Quản lý

App quản lý cá nhân cho Android và iPhone: lịch hằng ngày có nhắc việc, và thu chi cá nhân.

App có năm tab: **Lịch**, **Thu chi**, **Trang chủ**, **Tổng kết** và **Tài khoản**. Mở app là vào Trang chủ: tổng tiền, lịch đã hẹn, biểu đồ chi tuần này, khoản sắp tới hạn và các khoản vừa ghi. Chạm từng mục để xem chi tiết. Tab Tài khoản là chỗ quản lý các sổ thu chi, ví, mục tiêu tiết kiệm, khoản nhỏ, ngân sách mỗi tháng, khoản lặp lại, vay nợ, nhắc nhở, xuất file, màu app, cài đặt và cập nhật.

Ghi nhanh: trong màn hình Ghi khoản, gõ (hoặc đọc bằng micro của bàn phím) một câu như `cà phê 35k hôm qua`, app tự điền số tiền, mục, ghi chú và ngày. Bấm biểu tượng máy ảnh để chụp hoá đơn hoặc chọn ảnh từ thư viện: app đọc chữ ngay trên máy để điền số tiền và đính ảnh vào khoản.

## Vài khái niệm

- **React Native**: cách viết một bộ mã chạy được cả Android và iPhone. Mã viết bằng **TypeScript**, tức JavaScript có kiểm tra kiểu dữ liệu.
- **Expo**: bộ công cụ đi kèm React Native, giúp chạy app mà chưa cần cài Android Studio hay Xcode.
- **Expo Go**: một app có sẵn trên App Store và Google Play. Nó mở app của bạn bằng cách quét mã QR.
- **Node.js**: chương trình chạy các công cụ trên trong máy tính.

## Chạy app trên máy tính

1. Cài [Node.js](https://nodejs.org) bản 22.13 trở lên trong dòng 22, hoặc 24.3 trở lên trong dòng 24.
2. Tải mã về và cài thư viện (chỉ làm một lần):

   ```bash
   git clone https://github.com/ngoc-1810/doanh-thu.git
   cd doanh-thu
   npm install
   ```

3. Khởi động:

   ```bash
   npm start
   ```

   Cửa sổ lệnh hiện một mã QR. Giữ cửa sổ này mở trong lúc dùng app. Bấm phím `w` để xem trước giao diện trên trình duyệt; trình duyệt không chạy được phần nhắc.

## Thử trên iPhone thật

### Cách 1: Expo Go. Miễn phí, không cần máy Mac, không cần tài khoản Apple Developer

1. Cài **Expo Go** từ App Store.
2. Cho iPhone và máy tính dùng chung một mạng Wi-Fi.
3. Chạy `npm start`, mở Camera của iPhone, quét mã QR.
4. Vào tab **Lịch**, bấm **Thêm việc**, đặt giờ sau vài phút nữa, cho phép thông báo.
5. Khóa màn hình và chờ. Kiểm tra lần lượt:
   - [ ] Thông báo hiện đúng giờ, rồi hiện lại mỗi 5 phút.
   - [ ] Vuốt bỏ một thông báo thì 5 phút sau vẫn bị nhắc tiếp.
   - [ ] Nhấn giữ thông báo, bấm **Hoàn thành**: việc được tích và không còn nhắc nữa.
   - [ ] Thêm việc khác, tắt hẳn app rồi chờ: vẫn được nhắc.

Khi app đang tắt hẳn, bấm **Hoàn thành** có thể chỉ mở trang Home của Expo Go. Lúc đó hãy chọn **Quản lý** trong mục Recently opened, rồi kiểm tra việc đã được tích chưa.

Nếu quét mã không vào được, hai máy có thể không thấy nhau qua Wi-Fi. Thử `npx expo start --tunnel`.

Expo Go trên App Store chỉ chạy một phiên bản Expo SDK tại một thời điểm. App này dùng SDK 58, và Expo cho biết bản trên App Store [giữ SDK 58 đến đầu tháng 1 năm 2027](https://expo.dev/changelog/sdk-59-beta). Sau đó nếu Expo Go báo sai phiên bản thì cần nâng SDK của app.

Expo Go là app của Expo, không phải app của bạn, nên cách này **không kiểm tra được** thông báo có vượt chế độ Tập trung (Focus) hay không. Muốn thử điều đó cần cách 2 hoặc 3.

### Cách 2 và 3: cài thành app riêng

| | Máy Mac | Tài khoản Apple Developer trả phí (99 USD mỗi năm) |
|---|---|---|
| 1. Expo Go | Không cần | Không cần |
| 2. Tự dựng bằng Xcode | **Cần** | Không cần, nhưng app hết hạn sau 7 ngày và phải cài lại |
| 3. Dựng trên máy chủ Expo (EAS Build) | Không cần | **Cần** |
| Đưa lên App Store | Không cần | **Cần** |

- Cách 2, trên máy Mac đã cài Xcode: `npx expo run:ios --device`
- Cách 3, trên máy bất kỳ: `npx eas-cli@latest build --platform ios --profile preview` (công cụ sẽ hỏi đăng nhập Expo và Apple)

Nguồn: [Expo](https://docs.expo.dev/develop/development-builds/create-a-build/), [Apple](https://developer.apple.com/programs/), [thời hạn 7 ngày](https://developer.apple.com/help/account/basics/about-your-developer-account/).

Chưa rõ tài khoản Apple miễn phí có được dùng quyền Time Sensitive (giải thích bên dưới) không. Nếu Xcode báo lỗi về quyền này ở cách 2, tạm xóa mục `entitlements` trong `app.json`.

## Thử trên Android

Cài **Expo Go** từ Google Play, rồi làm như cách 1 (quét mã QR ngay trong Expo Go). Trên Android, thông báo được đặt ở chế độ không vuốt bỏ được, nhưng một số đời máy mới vẫn cho vuốt.

## Cập nhật ngay trong app

Mỗi khi mã mới vào nhánh `main`, GitHub tự kiểm thử rồi đưa bản mới lên [Expo Update](https://docs.expo.dev/eas-update/introduction/). Lúc mở app có mạng, app tự tải bản mới, xong thì hiện nút **Cập nhật**. Muốn tìm ngay thì vào **Tài khoản > Cập nhật app**. Không có mạng thì app vẫn mở bình thường. Dữ liệu trong máy không bị đụng tới.

Chỉ APK và IPA đóng gói từ khi có tính năng này mới tự cập nhật được, Expo Go thì không. Thêm quyền điện thoại, thêm thư viện có phần gốc hoặc nâng SDK thì phải đóng gói và cài file mới: app cũ sẽ không nhận bản cập nhật không hợp với nó.

## Phần nhắc hoạt động thế nào

iPhone không cho app ghim một thông báo đến khi hoàn thành. Vì vậy app **đặt sẵn một chuỗi thông báo** cách đều nhau. Khi bạn bấm Hoàn thành, app hủy các lần còn lại. Điện thoại tự giữ chuỗi này nên app bị tắt vẫn nhắc.

Các lựa chọn của Apple, tra ngày 25/12/2026:

| Lựa chọn | Làm được | Không làm được | Trong app |
|---|---|---|---|
| [Time Sensitive](https://developer.apple.com/documentation/usernotifications/unnotificationinterruptionlevel/timesensitive) (thông báo khẩn) | Hiện ngay, vượt chế độ Tập trung | Không vượt nút im lặng; người dùng tắt được | Đang dùng |
| [Critical Alerts](https://developer.apple.com/documentation/usernotifications/unauthorizationoptions/criticalalert) (cảnh báo nghiêm trọng) | Vượt cả nút im lặng | Phải được Apple cấp quyền riêng; app nhắc việc cá nhân khó được cấp (phỏng đoán) | Không dùng |
| [AlarmKit](https://developer.apple.com/documentation/alarmkit) (báo thức, từ iOS 26) | Reo như báo thức, vượt nút im lặng và Tập trung | [Vuốt hoặc bấm nút nguồn là tắt](https://developer.apple.com/forums/thread/797158), nên vẫn không giữ được đến khi hoàn thành; Expo chưa có sẵn, không thử được bằng Expo Go | Để dành cho việc quan trọng, nếu cần |

**Giới hạn 64 thông báo.** iPhone chỉ giữ [64 thông báo hẹn giờ gần nhất](https://developer.apple.com/documentation/uikit/uilocalnotification), phần dư bị bỏ. App dùng tối đa 46 cho nhắc việc, 7 cho tổng kết thu chi, 10 cho nợ, thẻ và hoá đơn, 1 cho nhắc ghi thu chi. Càng nhiều việc thì mỗi việc càng được ít lần nhắc. Hết chuỗi mà bạn chưa bấm Hoàn thành thì app cũng ngừng nhắc.

## Những chỗ đang tự đoán

- Nhắc cách nhau 5 phút, tối đa 12 lần mỗi việc.
- Tên app "Quản lý", mã app `com.quanlycanhan.app`. Mã app cần chốt trước khi đưa lên App Store hoặc Google Play.
- Phải đăng nhập mới dùng được app. Dữ liệu lưu trong điện thoại và trên Firebase (`src/account/`, quy tắc trong `firestore.rules`), các máy cùng tài khoản tự gộp với nhau. File CSV nhập lại được, nhưng chỉ có khoản thu chi.

## Cho người viết mã

```bash
npm test            # chạy kiểm thử
npm run typecheck   # kiểm tra kiểu dữ liệu
```

| Đường dẫn | Nội dung |
|---|---|
| `src/app/` | Mỗi tệp là một màn hình; `_layout.tsx` khai báo thanh tab |
| `src/reminders.ts` | Đặt, hủy, hoàn thành chuỗi nhắc |
| `src/notifications.ts` | Xin quyền, tạo kênh Android, xử lý khi chạm thông báo |
| `src/account/sheet.ts` | Nội dung bảng Google Trang tính; cần bật Google Sheets API trong dự án Google Cloud của Firebase |
| `modules/receipt-ocr/` | Mã gốc đọc chữ trong ảnh hoá đơn, chạy ngay trên máy; Expo Go và trình duyệt không có phần này |
| `src/db.ts` | Mở file dữ liệu SQLite dùng chung |
| `__mocks__/` | Bản giả của phần thông báo, dùng khi kiểm thử |

Repository này công khai: không đưa mật khẩu, khóa hay dữ liệu thu chi thật lên đây.
