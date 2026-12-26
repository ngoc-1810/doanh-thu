Pod::Spec.new do |s|
  s.name           = 'UrgentAlarm'
  s.version        = '1.0.0'
  s.summary        = 'Việc gấp thì reo như báo thức, dùng AlarmKit của iOS 26'
  s.author         = 'doanh-thu'
  s.homepage       = 'https://github.com/ngoc-1810/doanh-thu'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/ngoc-1810/doanh-thu.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.weak_frameworks = 'AlarmKit' # iPhone cũ hơn iOS 26 không có
  s.source_files = '**/*.swift'
end
