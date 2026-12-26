// Địa chỉ dự án Firebase. Các giá trị này không bí mật vì app nào cũng phải mang theo;
// dữ liệu được giữ bằng quy tắc trong firestore.rules. Để trống thì phần tài khoản không hiện.
export const FIREBASE = {
  apiKey: 'AIzaSyDwj62A10OsFEEr60-iAJOl9OsZqGG4zFo',
  projectId: 'quan-ly-5941e',
  /** Dùng cho nút Google trên iPhone. */
  googleClientId: '248882713078-dnk17f8smmepcaf9d41t8drfsqgcp4f3.apps.googleusercontent.com',
};
export const hasAccounts = () => FIREBASE.apiKey !== '';
