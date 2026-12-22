import path from 'node:path';
import { scalar } from '../../api/lib/mysql.mjs';
import { USER_PASSWORD } from '../lib/session.mjs';
import { fakePng, fieldError, imageLoaded, png } from './books.mjs';

export const name = 'Hồ sơ của bạn đọc';

// GV009: giáo viên đang hoạt động, chỉ nhóm này dùng.
const EMAIL = 'user09@example.com';
const OLD_NAME = 'Đỗ Minh Bình';
const NEW_NAME = 'Đỗ Minh Bình <b>Mới</b>';
const NEW_PASSWORD = 'MatKhauMoi9';
const LABELS = { current: 'Mật khẩu hiện tại', next: 'Mật khẩu mới', confirm: 'Nhập lại mật khẩu mới' };

export async function run({ t, environment, open }) {
  const s = await open();
  await s.loginAs({ login: EMAIL, password: USER_PASSWORD });
  await s.button(OLD_NAME).click();
  await s.page.getByRole('menuitem', { name: 'My Profile' }).click();
  await s.at('My Profile mở màn hình Hồ sơ', '/user/profile');

  await changeInfo({ t, environment, s });
  await changePassword(s);
  await loginAgain(await open());
}

async function changeInfo({ t, environment, s }) {
  for (const [label, value] of [['Email', EMAIL], ['Mã', 'GV009'], ['Phân loại', 'Giáo viên']]) {
    await s.equal(`${label} hiện đúng và không sửa được`, async () =>
      `${await s.field(label).inputValue()} ${await s.field(label).isEditable()}`, `${value} false`);
  }
  await s.equal('Họ và tên điền sẵn tên hiện tại', () => s.field('Họ và tên').inputValue(), OLD_NAME);

  await s.field('Họ và tên').fill('   ');
  s.expectHttp(422);
  await s.button('Cập nhật').click();
  await s.equal('Bỏ trống họ tên thì báo lỗi', fieldError(s, 'Họ và tên'), 'Hãy nhập họ và tên.');
  await s.see('Cập nhật lỗi thì góc phải vẫn là tên cũ', s.button(OLD_NAME));

  await s.field('Họ và tên').fill(NEW_NAME);
  await s.field('Avatar').setInputFiles(fakePng);
  s.expectHttp(422);
  await s.button('Cập nhật').click();
  await s.equal('Tệp không phải ảnh thì báo lỗi', fieldError(s, 'Avatar'), 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.');

  const avatar = s.page.locator('.app-header .av img');
  const first = await saveAvatar(s, 'mot.png');
  await s.see('Báo cập nhật thành công', s.message('Đã cập nhật hồ sơ.'));
  await s.see('Góc phải đổi sang tên mới, thẻ HTML hiện dạng chữ', s.button(NEW_NAME));
  await imageLoaded(s, 'Góc phải hiện avatar mới', avatar);
  t.check('Tệp avatar được lưu', environment.uploadExists('avatar', first), first);

  const second = await saveAvatar(s, 'hai.png');
  t.check('Đổi avatar lần nữa thì lưu tệp mới', second !== first && environment.uploadExists('avatar', second), { first, second });
  t.check('Đổi avatar thì xóa tệp cũ', !environment.uploadExists('avatar', first), first);

  await s.button('Cập nhật').click();
  await s.see('Không chọn ảnh vẫn cập nhật được', s.message('Đã cập nhật hồ sơ.'));
  await s.goto('/user/profile');
  await s.equal('Tải lại trang thì tên mới vẫn còn', () => s.field('Họ và tên').inputValue(), NEW_NAME);
  await s.see('Tải lại trang thì góc phải vẫn là tên mới', s.button(NEW_NAME));
  await s.equal('Không chọn ảnh thì giữ avatar cũ', async () => path.posix.basename(await avatar.getAttribute('src')), second);
  await imageLoaded(s, 'Tải lại trang thì avatar vẫn hiện', avatar);
  await s.clean('Đổi thông tin không gây lỗi trang, console hay API');
}

/** Chọn ảnh, bấm Cập nhật và trả về tên tệp trong CSDL sau khi góc phải đã đổi ảnh. */
async function saveAvatar(s, filename) {
  const image = s.page.locator('.app-header .av img');
  const before = (await image.count()) > 0 ? await image.getAttribute('src') : null;
  await s.field('Avatar').setInputFiles(png(filename));
  await s.see(`Chọn ${filename} thì hiện tên ảnh mới`, s.page.getByText(`Ảnh mới: ${filename}`, { exact: true }));
  await s.button('Cập nhật').click();
  await s.equal(`Lưu ${filename} thì góc phải đổi ảnh`, async () =>
    (await image.count()) > 0 && (await image.getAttribute('src')) !== before, true);
  return scalar(`SELECT avatar FROM users WHERE email = '${EMAIL}'`);
}

async function submitPassword(s, current, next, confirm = next) {
  await s.field(LABELS.current).fill(current);
  await s.field(LABELS.next).fill(next);
  await s.field(LABELS.confirm).fill(confirm);
  await s.button('Đổi mật khẩu').click();
}

async function changePassword(s) {
  await s.field('Avatar').setInputFiles({ name: 'qua-nang.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
  await s.button('Cập nhật').click();
  await s.equal('Avatar quá 2MB bị báo đúng câu', fieldError(s, 'Avatar'), 'Avatar không vượt quá 2MB.');

  s.expectHttp(422);
  await s.button('Đổi mật khẩu').click();
  await s.equal('Chưa nhập mật khẩu hiện tại', fieldError(s, LABELS.current), 'Hãy nhập mật khẩu hiện tại.');
  await s.equal('Chưa nhập mật khẩu mới', fieldError(s, LABELS.next), 'Hãy nhập mật khẩu mới.');
  await s.equal('Chưa nhập lại mật khẩu mới', fieldError(s, LABELS.confirm), 'Hãy nhập lại mật khẩu mới.');

  s.expectHttp(422);
  await submitPassword(s, 'SaiMatKhau1', NEW_PASSWORD);
  await s.equal('Sai mật khẩu hiện tại', fieldError(s, LABELS.current), 'Mật khẩu hiện tại không đúng.');

  s.expectHttp(422);
  await submitPassword(s, USER_PASSWORD, 'chicochu', 'khackhac1');
  await s.equal('Mật khẩu mới thiếu số', fieldError(s, LABELS.next), 'Mật khẩu phải có cả chữ và số.');
  await s.equal('Nhập lại không khớp', fieldError(s, LABELS.confirm), 'Mật khẩu nhập lại không khớp.');

  s.expectHttp(422);
  await submitPassword(s, USER_PASSWORD, USER_PASSWORD);
  await s.equal('Mật khẩu mới trùng mật khẩu hiện tại', fieldError(s, LABELS.next), 'Mật khẩu mới phải khác mật khẩu hiện tại.');

  await submitPassword(s, USER_PASSWORD, NEW_PASSWORD);
  await s.see('Đổi mật khẩu thành công', s.message('Đã đổi mật khẩu.'));
  await s.goto('/user/my-books');
  await s.see('Đổi mật khẩu xong vẫn đang đăng nhập', s.heading('SÁCH CỦA TÔI'));
  await s.clean('Đổi mật khẩu không gây lỗi trang, console hay API');
}

async function loginAgain(s) {
  await s.goto('/login');
  s.expectHttp(401);
  await s.submitLogin(EMAIL, USER_PASSWORD);
  await s.see('Mật khẩu cũ không đăng nhập được nữa', s.error('Tài khoản hoặc mật khẩu không đúng.'));
  await s.submitLogin(EMAIL, NEW_PASSWORD);
  await s.at('Mật khẩu mới đăng nhập được', '/user');
  await s.see('Đăng nhập lại thì góc phải là tên mới', s.button(NEW_NAME));
  await s.clean('Đăng nhập lại không gây lỗi trang, console hay API');
}
