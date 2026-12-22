import { ADMIN, READER } from '../lib/session.mjs';
import { screens } from './routes.mjs';

export const name = 'Chặn sai quyền';

const address = (screen) => screen.path ?? screen.route;

export async function run({ open }) {
  const { reader, admin } = screens();

  const asGuest = async () => {
    const s = await open();
    for (const screen of [...admin, ...reader]) {
      await s.goto(address(screen));
      await s.at(`Khách mở ${address(screen)} bị chuyển về đăng nhập`, '/login');
    }
    for (const path of ['/', '/duong-dan-khong-co']) {
      await s.goto(path);
      await s.at(`Khách mở ${path} được đưa về đăng nhập`, '/login');
    }
    await s.see('Màn hình đăng nhập hiện ra', s.heading('ĐĂNG NHẬP'));
    await s.clean('Khách không gặp lỗi trang, console hay API');
  };

  // Vẫn đang đăng nhập, nên màn hình đăng nhập phải nói rõ lý do và có lối quay về.
  const asWrongRole = async (role, account, forbidden, home) => {
    const s = await open();
    await s.loginAs(account);
    for (const screen of forbidden) {
      await s.goto(address(screen));
      await s.at(`${role} mở ${address(screen)} bị chuyển về đăng nhập`, '/login');
    }
    await s.see(`${role} thấy màn hình đăng nhập`, s.heading('ĐĂNG NHẬP'));
    await s.see(`${role} được báo là không có quyền`, s.error('Bạn không có quyền truy cập màn hình này.'));
    await s.link('về trang chủ của bạn').click();
    await s.at(`${role} quay về được trang chủ của mình`, home);
    await s.goto('/login');
    await s.at(`${role} tự mở /login khi đang đăng nhập thì về trang chủ`, home);
    return s;
  };

  await Promise.all([
    asGuest(),
    (async () => {
      const s = await asWrongRole('Bạn đọc', READER, admin, '/user');
      await s.goto('/');
      await s.at('Bạn đọc mở / được đưa về trang chủ của mình', '/user');
      await s.goto('/register');
      await s.at('Bạn đọc đang đăng nhập mở /register được đưa về Hồ sơ', '/user/profile');
      await s.see('Màn hình Hồ sơ hiện ra', s.heading('1) THÔNG TIN TÀI KHOẢN'));
      await s.goto('/admin/users');
      await s.submitLogin(ADMIN.login, ADMIN.password);
      await s.at('Bị chặn rồi đăng nhập bằng tài khoản thủ thư thì vào được', '/admin');
      await s.clean('Bạn đọc không gặp lỗi trang, console hay API');
    })(),
    (async () => {
      const s = await asWrongRole('Thủ thư', ADMIN, reader, '/admin');
      await s.goto('/');
      await s.at('Thủ thư mở / được đưa về trang chủ của mình', '/admin');
      await s.see('Trang chủ thủ thư hiện ra', s.heading('TRANG CHỦ (ADMIN)'));
      await s.clean('Thủ thư không gặp lỗi trang, console hay API');
    })(),
  ]);
}
