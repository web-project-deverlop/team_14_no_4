import { ADMIN, USER_PASSWORD } from '../lib/session.mjs';

export const name = 'Quên mật khẩu, thủ thư cấp lại';

// SV020: đang hoạt động, chưa có yêu cầu cấp lại mật khẩu trong dữ liệu mẫu.
const EMAIL = 'user20@example.com';
const RESET = 'Reset mật khẩu';

export async function run({ t, environment, open }) {
  const admin = await open();
  const reader = await open();

  await admin.loginAs(ADMIN);
  await admin.goto('/admin/users');
  await admin.search('Từ khóa', EMAIL);
  await admin.see('Thủ thư tìm thấy bạn đọc', admin.page.getByText('Số người dùng tìm thấy: 1', { exact: true }));
  const row = admin.row(EMAIL);
  await admin.see('Dòng bạn đọc hiện ra', row);
  await admin.gone('Chưa có yêu cầu thì không có nút Reset', admin.button(RESET, row));

  await reader.goto('/login');
  await reader.link('Quên mật khẩu').click();
  await reader.field('Email').fill(EMAIL);
  await reader.button('Gửi yêu cầu').click();
  await reader.see('Bạn đọc gửi được yêu cầu', reader.message('Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.'));
  t.equal('Gửi yêu cầu thì chưa có email nào', environment.mailsTo(EMAIL).length, 0);

  await admin.button('Tìm kiếm').click();
  await admin.see('Có yêu cầu thì hiện nút Reset', admin.button(RESET, row));
  await admin.button(RESET, row).click();
  await admin.see('Hộp thoại nêu đúng email', admin.dialog().getByText(`Cấp lại mật khẩu cho ${EMAIL}? Mật khẩu mới sẽ được gửi qua email.`, { exact: true }));
  await admin.button('Hủy', admin.dialog()).click();
  await admin.gone('Bấm Hủy thì đóng hộp thoại', admin.dialog());
  await admin.see('Bấm Hủy thì yêu cầu vẫn còn', admin.button(RESET, row));
  t.equal('Bấm Hủy thì không gửi email', environment.mailsTo(EMAIL).length, 0);

  await admin.button(RESET, row).click();
  await admin.button('Cấp lại mật khẩu', admin.dialog()).click();
  await admin.see('Báo đã gửi mật khẩu mới', admin.message(`Đã gửi mật khẩu mới tới ${EMAIL}.`));
  await admin.gone('Cấp lại xong thì nút Reset biến mất', admin.button(RESET, row));
  await admin.see('Dòng bạn đọc vẫn còn trong danh sách', row);

  const mails = environment.mailsTo(EMAIL);
  t.equal('Gửi đúng một email mật khẩu mới', mails.length, 1);
  t.equal('Tiêu đề email mật khẩu mới', mails[0]?.subject, '[Quản lý thư viện] Mật khẩu mới của bạn');
  const newPassword = /^Mật khẩu mới: ([A-Za-z0-9]{10})$/m.exec(mails[0]?.body)?.[1];
  if (!newPassword) throw new Error('Email không có mật khẩu mới gồm 10 chữ và số.');
  await admin.equal('Mật khẩu mới không hiện cho thủ thư', async () =>
    (await admin.page.locator('body').innerText()).includes(newPassword), false);

  await reader.goto('/login');
  reader.expectHttp(401);
  await reader.submitLogin(EMAIL, USER_PASSWORD);
  await reader.see('Mật khẩu cũ không dùng được nữa', reader.error('Tài khoản hoặc mật khẩu không đúng.'));
  await reader.submitLogin(EMAIL, newPassword);
  await reader.at('Đăng nhập được bằng mật khẩu trong email', '/user');
  await reader.see('Trang chủ bạn đọc hiện ra', reader.heading('TRANG CHỦ (USER)'));

  await admin.clean('Thủ thư không gặp lỗi trang, console hay API');
  await reader.clean('Bạn đọc không gặp lỗi trang, console hay API');
}
