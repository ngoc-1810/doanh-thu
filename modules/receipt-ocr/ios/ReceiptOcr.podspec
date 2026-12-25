Pod::Spec.new do |s|
  s.name           = 'ReceiptOcr'
  s.version        = '1.0.0'
  s.summary        = 'Đọc chữ trong ảnh hóa đơn, chạy ngay trên máy'
  s.author         = 'doanh-thu'
  s.homepage       = 'https://github.com/ngoc-1810/doanh-thu'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/ngoc-1810/doanh-thu.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
