export const name = 'Đăng ký và kích hoạt qua email';

const EMAIL = 'ui.dangky@example.com';
const PASSWORD = 'MatKhau123';
const FULL_NAME = 'Bạn Đọc Giao Diện';

export async function run({ t, environment, site, open }) {
  const s = await open();
  await s.goto('/register');
  await s.field('Email').fill(EMAIL);
  await s.field('Mật khẩu').fill(PASSWORD);
  await s.field('Nhập lại mật khẩu').fill('KhongKhop123');
  await s.field('Họ và tên').fill(FULL_NAME);
  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.see('Mật khẩu nhập lại không khớp thì báo lỗi', s.error('Mật khẩu nhập lại không khớp.'));
  await s.clean('Dữ liệu sai chỉ gây đúng một HTTP 422');

  await s.field('Nhập lại mật khẩu').fill(PASSWORD);
  await s.button('Xác nhận').click();
  await s.see('Bước 2 là xác nhận thông tin', s.heading('2) XÁC NHẬN THÔNG TIN'));
  await s.equal('Bước 2 hiện lại email', () => s.field('Email').inputValue(), EMAIL);
  await s.equal('Bước 2 hiện lại họ tên', () => s.field('Họ và tên').inputValue(), FULL_NAME);
  t.equal('Chưa gửi email khi chưa bấm Đăng ký', environment.mailsTo(EMAIL).length, 0);

  await s.button('Đăng ký').click();
  await s.see('Bước 3 là hoàn tất', s.heading('3) HOÀN TẤT'));
  await s.see('Báo đã gửi email kích hoạt', s.message(`Đăng ký thành công. Email kích hoạt đã được gửi tới ${EMAIL}.`));

  const mails = environment.mailsTo(EMAIL);
  t.equal('Gửi đúng một email kích hoạt', mails.length, 1);
  t.equal('Tiêu đề email kích hoạt', mails[0]?.subject, '[Quản lý thư viện] Kích hoạt tài khoản');
  const link = /https?:\/\/\S+/.exec(mails[0]?.body)?.[0];
  if (!link) throw new Error('Email kích hoạt không có liên kết.');
  const { pathname, search } = new URL(link);

  s.expectHttp(403);
  await s.goto('/login');
  await s.submitLogin(EMAIL, PASSWORD);
  await s.see('Chưa kích hoạt thì chưa đăng nhập được', s.error('Tài khoản chưa được kích hoạt.'));

  // Email trỏ tới địa chỉ thật của frontend; ở đây chỉ đổi phần máy chủ.
  await s.page.goto(site.url + pathname + search);
  await s.see('Mở liên kết trong email thì kích hoạt được', s.message('Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.'));
  await s.link('Đăng nhập').click();
  await s.submitLogin(EMAIL, PASSWORD);
  await s.at('Tài khoản mới đăng nhập được', '/user');
  await s.see('Tên bạn đọc mới hiện ở góc phải', s.button(FULL_NAME));

  s.expectHttp(400);
  await s.page.goto(site.url + pathname + search);
  await s.see('Liên kết chỉ dùng được một lần', s.error('Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.'));
  await s.clean('Không có lỗi trang, console hay API');
}
