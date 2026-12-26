// Lời kể bản mới nằm trong `extra` và đổi mỗi lần, không thuộc phần gốc, nên không tính vào mã nền tảng.
// Danh sách này thay hẳn danh sách mặc định, nên phải kể lại đủ các mục mặc định, thiếu thì mã trong app lệch với mã của bản cập nhật.
/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  sourceSkips: [
    'ExpoConfigVersions', 'ExpoConfigRuntimeVersionIfString', 'PackageJsonAndroidAndIosScriptsIfNotContainRun',
    'EasJson', 'Easignore', 'AutolinkingConfigPaths', 'ExpoConfigExtraSection',
  ],
};
