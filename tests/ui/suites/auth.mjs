import { ADMIN, READER, USER_PASSWORD } from '../lib/session.mjs';

export const name = 'Đăng nhập, đăng xuất';

export async function run({ open }) {
  await Promise.all([wrongLogin(await open()), reader(await open()), admin(await open())]);
}

async function wrongLogin(s) {
  await s.goto('/login');
  await s.button('Đăng nhập').click();
  await s.see('Bỏ trống người dùng thì báo lỗi', s.error('Hãy nhập login id'));
  await s.see('Bỏ trống mật khẩu thì báo lỗi', s.error('Hãy nhập password'));

  await s.submitLogin('abc', '12345');
  await s.see('Người dùng dưới 4 ký tự bị báo lỗi', s.error('Hãy nhập login id tối thiểu 4 ký tự'));
  await s.see('Mật khẩu dưới 6 ký tự bị báo lỗi', s.error('Hãy nhập mật khẩu tối thiểu 6 ký tự'));

  s.expectHttp(401);
  await s.submitLogin(READER.login, 'SaiMatKhau1');
  await s.see('Sai mật khẩu thì báo lỗi chung', s.error('Tài khoản hoặc mật khẩu không đúng.'));
  await s.equal('Giữ lại tên người dùng đã nhập', () => s.field('Người dùng').inputValue(), READER.login);
  await s.at('Sai mật khẩu thì ở lại màn hình đăng nhập', '/login');
  await s.clean('Sai mật khẩu chỉ gây đúng một HTTP 401');

  s.expectHttp(403);
  await s.submitLogin('user01@example.com', USER_PASSWORD);
  await s.see('Tài khoản chưa kích hoạt không đăng nhập được', s.error('Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.'));
  await s.clean('Tài khoản chưa kích hoạt chỉ gây đúng một HTTP 403');

  s.expectHttp(403);
  await s.submitLogin('user23@example.com', USER_PASSWORD);
  await s.see('Tài khoản bị khóa không đăng nhập được', s.error('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.'));
  await s.clean('Tài khoản bị khóa chỉ gây đúng một HTTP 403');
}

async function reader(s) {
  await s.goto('/login');
  await s.submitLogin(READER.login, READER.password);
  await s.at('Bạn đọc đăng nhập vào trang chủ USER', '/user');
  await s.see('Thấy trang chủ USER', s.heading('TRANG CHỦ (USER)'));
  await s.button(READER.name).click();
  await s.see('Menu của bạn đọc có My Profile', s.page.getByRole('menuitem', { name: 'My Profile' }));
  await logout(s, '/user', 'Bạn đọc');
}

async function admin(s) {
  await s.goto('/login');
  await s.submitLogin(ADMIN.login, ADMIN.password);
  await s.at('Thủ thư đăng nhập vào trang chủ ADMIN', '/admin');
  await s.see('Thấy trang chủ ADMIN', s.heading('TRANG CHỦ (ADMIN)'));
  await s.button(ADMIN.login).click();
  await s.see('Menu của thủ thư có thời gian đăng nhập', s.page.getByText(/Đăng nhập lúc: \d{4}-\d{2}-\d{2} \d{2}:\d{2}/));
  await s.equal('Menu của thủ thư chỉ có Logout', async () =>
    (await s.page.getByRole('menuitem').allTextContents()).map((text) => text.trim()).join(','), 'Logout');
  await logout(s, '/admin', 'Thủ thư');
}

async function logout(s, home, role) {
  await s.page.getByRole('menuitem', { name: 'Logout' }).click();
  await s.at(`${role} đăng xuất về màn hình đăng nhập`, '/login');
  await s.goto(home);
  await s.at(`${role} đã đăng xuất thì không mở lại được ${home}`, '/login');
  await s.see(`${role} thấy lại màn hình đăng nhập`, s.heading('ĐĂNG NHẬP'));
  await s.clean(`${role} không gặp lỗi trang, console hay API`);
}
