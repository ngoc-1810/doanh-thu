// Địa chỉ dự án Firebase. Hai giá trị này không bí mật vì app nào cũng phải mang theo;
// dữ liệu được giữ bằng quy tắc trong firestore.rules. Để trống thì phần tài khoản không hiện.
export const FIREBASE = { apiKey: '', projectId: '' };
export const hasAccounts = () => FIREBASE.apiKey !== '';
