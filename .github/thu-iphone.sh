#!/bin/bash
# Chạy app trên iPhone giả lập: đăng nhập sẵn, mở từng tab, chụp ảnh, xem app có tự tắt không. $1 = Quanly.app bản giả lập.
set -euo pipefail
ID=com.quanlycanhan.app
OUT=${2:-anh}; mkdir -p "$OUT"
# Không gọi máy chủ thật.
echo "127.0.0.1 identitytoolkit.googleapis.com securetoken.googleapis.com firestore.googleapis.com" | sudo tee -a /etc/hosts > /dev/null

PHONE=$(xcrun simctl list devices available -j | jq -r '[.devices | to_entries[] | select(.key | contains("iOS-26")) | .value[] | select(.name | startswith("iPhone"))][0].udid')
xcrun simctl boot "$PHONE"; xcrun simctl bootstatus "$PHONE" -b > /dev/null
# Mở đường dẫn quanly:// mà không hỏi lại.
xcrun simctl spawn "$PHONE" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->quanly" -string "$ID"
xcrun simctl install "$PHONE" "$1"

shot() { sleep "${2:-6}"; xcrun simctl io "$PHONE" screenshot "$OUT/$1.png" > /dev/null; }
# Đọc hết danh sách rồi mới tìm: grep -q dừng sớm làm lệnh trước bị ngắt, với pipefail thì thành báo nhầm app đã tắt.
alive() { local ds; ds=$(xcrun simctl spawn "$PHONE" launchctl list); grep -q "$ID" <<< "$ds" || { echo "::error::App tự tắt ở bước $1"; find ~/Library/Logs/DiagnosticReports -name 'Quanly*' -exec head -c 6000 {} \; ; exit 1; }; }
start() { xcrun simctl launch "$PHONE" "$ID" > /dev/null; }

start; shot dang-nhap 25; alive "đăng nhập"
xcrun simctl terminate "$PHONE" "$ID"; sleep 2
DB=$(find "$(xcrun simctl get_app_container "$PHONE" "$ID" data)" -name ExpoSQLiteStorage | head -1)
# Phiên đăng nhập kiểu bản cũ, app phải tự chuyển sang Keychain.
sqlite3 "$DB" "INSERT OR REPLACE INTO storage VALUES('account', '{\"uid\":\"u\",\"email\":\"thu@gmail.com\",\"refreshToken\":\"ma-thu\"}');"
start; shot trang-chu 45; alive "Trang chủ"
for tab in lich thu-chi tong-ket tai-khoan; do
  xcrun simctl openurl "$PHONE" "quanly:///$tab"; shot "$tab" 10; alive "$tab"
done
xcrun simctl ui "$PHONE" appearance dark; shot toi 3
xcrun simctl terminate "$PHONE" "$ID"; sleep 2
KEPT=$(sqlite3 "$DB" "SELECT value FROM storage WHERE key='account';")
[ "$KEPT" = keychain ] || { echo "::error::Phiên đăng nhập chưa vào Keychain"; exit 1; }
start; shot mo-lai 45; alive "mở lại"
for page in trash backup; do
  xcrun simctl openurl "$PHONE" "quanly:///tai-khoan?mo=$page"; shot "$page" 10; alive "$page"
done
# Có việc gấp thì app phải hỏi quyền đặt báo thức, không được tắt ngang.
xcrun simctl terminate "$PHONE" "$ID"; sleep 2
sqlite3 "$(dirname "$DB")/quanly.db" "INSERT INTO schedule_tasks (title, day, time, repeat, urgent) VALUES ('Nộp bài', '$(date -v+1d +%F)', '08:00', 'none', 1);"
start; shot gap 45; alive "việc gấp"
echo "Đăng nhập đã nằm trong Keychain, các tab mở được."
