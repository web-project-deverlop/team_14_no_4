import { rows, scalar } from '../../api/lib/mysql.mjs';
import { ADMIN } from '../lib/session.mjs';
import { cells, fakePng, fieldError, imageLoaded, png } from './books.mjs';

export const name = 'Quản lý bạn đọc';

const EMAIL = 'ui.bandoc@example.com';
const PASSWORD = 'BanDau123';
const NEW_PASSWORD = 'DaDoi4567';
const NEW_NAME = 'Bạn Đọc Đã Sửa';
const READER = {
  'Họ và tên': 'Bạn Đọc Quầy',
  'Mã người dùng': 'UIDOC1',
  Email: EMAIL,
  'Mô tả chi tiết': 'Sinh viên do thủ thư thêm.',
};
const BORROWING = 'ui.dangmuon@example.com';
const RETURNED = 'ui.datra@example.com';

/** Hai bạn đọc riêng của nhóm này: một người đang mượn, một người đã trả hết. */
function createBorrowers() {
  rows(`INSERT INTO users (type, name, user_code, email, password, status)
    SELECT 2, 'Bạn Đọc Đang Mượn', 'UIDOC2', '${BORROWING}', password, 1 FROM users WHERE id = 1
    UNION ALL SELECT 2, 'Bạn Đọc Đã Trả', 'UIDOC3', '${RETURNED}', password, 1 FROM users WHERE id = 1`);
  rows(`INSERT INTO books (category_id, name, author, quantity) VALUES (93, 'Sách của bạn đọc (UI)', 'Tác giả', 2)`);
  rows(`INSERT INTO book_transactions
      (book_id, user_id, borrowed_date, return_plan_date, return_actual_date, lend_admin_id, return_admin_id)
    SELECT b.id, u.id, CURDATE() - INTERVAL 5 DAY, CURDATE() + INTERVAL 9 DAY,
      IF(u.user_code = 'UIDOC3', CURDATE(), NULL), 1, IF(u.user_code = 'UIDOC3', 1, NULL)
    FROM books b, users u WHERE b.name = 'Sách của bạn đọc (UI)' AND u.user_code IN ('UIDOC2', 'UIDOC3')`);
}

async function find(s, email) {
  await s.search('Từ khóa', email);
  await s.page.getByText('Số người dùng tìm thấy: 1', { exact: true }).waitFor();
  return s.row(email);
}

const actions = (row) => async () => (await row.locator('td.act').locator('a, button').allInnerTexts()).join(' / ');

export async function run({ t, environment, open }) {
  createBorrowers();
  const [admin, reader, viewer] = [await open(), await open(), await open()];
  await Promise.all([lifecycle({ t, environment, admin, reader }), buttonsAndRefusals({ t, s: viewer })]);
}

async function lifecycle({ t, environment, admin: s, reader }) {
  await s.loginAs(ADMIN);
  await s.goto('/admin/users/create');
  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.equal('Chưa nhập họ tên', fieldError(s, 'Họ và tên'), 'Hãy nhập họ và tên.');
  await s.equal('Chưa chọn phân loại', fieldError(s, 'Sinh viên'), 'Hãy chọn phân loại.');
  await s.equal('Chưa nhập mã', fieldError(s, 'Mã người dùng'), 'Hãy nhập ID.');
  await s.equal('Chưa nhập email', fieldError(s, 'Email'), 'Hãy nhập email.');
  await s.equal('Chưa nhập mật khẩu', fieldError(s, 'Mật khẩu ban đầu'), 'Hãy nhập mật khẩu ban đầu.');
  await s.equal('Chưa nhập mô tả', fieldError(s, 'Mô tả chi tiết'), 'Hãy nhập mô tả chi tiết.');
  await s.equal('Chưa chọn avatar', fieldError(s, 'Avatar'), 'Hãy chọn avatar.');

  for (const [label, value] of Object.entries(READER)) await s.field(label).fill(value);
  await s.field('Sinh viên').check();
  await s.field('Mã người dùng').fill('SV001');
  await s.field('Email').fill('sv001@example.com');
  await s.field('Mật khẩu ban đầu').fill('chicochu');
  await s.field('Avatar').setInputFiles(fakePng);
  s.expectHttp(422); // thông tin bạn đọc
  s.expectHttp(422); // avatar
  await s.button('Xác nhận').click();
  await s.equal('Mã đã có người dùng', fieldError(s, 'Mã người dùng'), 'ID đã tồn tại.');
  await s.equal('Email đã có người dùng', fieldError(s, 'Email'), 'Email đã được đăng ký.');
  await s.equal('Mật khẩu thiếu chữ số', fieldError(s, 'Mật khẩu ban đầu'), 'Mật khẩu phải có cả chữ và số.');
  await s.equal('Avatar không phải ảnh thật', fieldError(s, 'Avatar'), 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.');

  await s.field('Mã người dùng').fill(READER['Mã người dùng']);
  await s.field('Email').fill(EMAIL);
  await s.field('Mật khẩu ban đầu').fill(PASSWORD);
  await s.field('Avatar').setInputFiles(png('chan-dung.png'));
  await s.button('Xác nhận').click();
  await s.see('Bước 2 là xác nhận thông tin', s.heading('2) XÁC NHẬN THÔNG TIN'));
  const values = async () => {
    const entries = [];
    for (const label of Object.keys(READER)) entries.push([label, await s.field(label).inputValue()]);
    return JSON.stringify(Object.fromEntries(entries));
  };
  await s.equal('Bước 2 hiện đúng các giá trị đã nhập', values, JSON.stringify(READER));
  await s.equal('Bước 2 hiện phân loại', () => s.field('Sinh viên').isChecked(), true);
  await imageLoaded(s, 'Bước 2 hiện avatar', s.page.getByAltText('Avatar đã chọn'));
  await s.button('Sửa lại').click();
  await s.see('Sửa lại thì về bước 1', s.heading('1) NHẬP THÔNG TIN'));
  await s.equal('Sửa lại thì giữ các giá trị', values, JSON.stringify(READER));
  await s.equal('Sửa lại thì giữ phân loại', () => s.field('Sinh viên').isChecked(), true);
  await s.see('Sửa lại thì giữ avatar', s.page.getByText('chan-dung.png', { exact: true }));
  await s.button('Xác nhận').click();
  await s.button('Đăng ký').click();
  await s.see('Thêm bạn đọc thành công', s.message('Bạn đã đăng ký thành công người dùng.'));
  t.equal('Thủ thư thêm thì không gửi email', environment.mailsTo(EMAIL).length, 0);

  await s.goto('/admin/users');
  let row = await find(s, EMAIL);
  await s.equal('Danh sách có bạn đọc mới, hoạt động ngay', cells(row),
    `1 | UIDOC1 | Bạn Đọc Quầy | ${EMAIL} | Sinh viên | Hoạt động`);
  await imageLoaded(s, 'Danh sách hiện avatar', row.locator('img'));

  await s.link('Sửa', row).click();
  await s.equal('Màn hình sửa nạp đúng dữ liệu', values, JSON.stringify(READER));
  await s.equal('Màn hình sửa để trống mật khẩu', () => s.field('Mật khẩu mới').inputValue(), '');
  await s.field('Họ và tên').fill(NEW_NAME);
  await s.field('Mật khẩu mới').fill(NEW_PASSWORD);
  await s.button('Xác nhận').click();
  await s.see('Sửa cũng có bước xác nhận', s.heading('2) XÁC NHẬN THÔNG TIN'));
  await s.equal('Bước xác nhận hiện tên mới', () => s.field('Họ và tên').inputValue(), NEW_NAME);
  await s.button('Cập nhật').click();
  await s.see('Sửa bạn đọc thành công', s.message('Bạn đã cập nhật thành công người dùng.'));

  await reader.goto('/login');
  reader.expectHttp(401);
  await reader.submitLogin(EMAIL, PASSWORD);
  await reader.see('Mật khẩu ban đầu không dùng được nữa', reader.error('Tài khoản hoặc mật khẩu không đúng.'));
  await reader.submitLogin(EMAIL, NEW_PASSWORD);
  await reader.at('Bạn đọc đăng nhập bằng mật khẩu thủ thư đặt', '/user');
  await reader.see('Tên đã sửa hiện ở góc phải', reader.button(NEW_NAME));

  await s.goto('/admin/users');
  row = await find(s, EMAIL);
  await s.see('Danh sách hiện tên mới', row.getByText(NEW_NAME, { exact: true }));
  await imageLoaded(s, 'Không chọn avatar mới thì giữ ảnh cũ', row.locator('img'));

  await s.button('Khóa', row).click();
  await s.see('Hộp thoại khóa nêu email', s.dialog().getByText(`Bạn có chắc chắn muốn khóa tài khoản ${EMAIL}?`, { exact: true }));
  await s.button('Hủy', s.dialog()).click();
  await s.gone('Bấm Hủy thì đóng hộp thoại khóa', s.dialog());
  t.equal('Bấm Hủy thì chưa khóa', scalar(`SELECT status FROM users WHERE email = '${EMAIL}'`), '1');
  await s.button('Khóa', row).click();
  await s.button('Khóa', s.dialog()).click();
  await s.equal('Khóa xong thì đổi trạng thái', cells(row),
    `1 | UIDOC1 | ${NEW_NAME} | ${EMAIL} | Sinh viên | Bị khóa`);
  await s.equal('Khóa xong thì đổi thành nút Mở khóa', actions(row), 'Sửa / Mở khóa / Xóa');

  reader.expectHttp(401);
  await reader.link('Sách của tôi').click();
  await reader.at('Bạn đọc bị khóa thì bị đăng xuất ở request kế tiếp', '/login');
  reader.expectHttp(403);
  await reader.submitLogin(EMAIL, NEW_PASSWORD);
  await reader.see('Bạn đọc bị khóa không đăng nhập lại được', reader.error('Tài khoản đã bị khóa.'));

  await s.button('Mở khóa', row).click();
  await s.see('Hộp thoại mở khóa nêu email', s.dialog().getByText(`Mở khóa tài khoản ${EMAIL}?`, { exact: true }));
  await s.button('Mở khóa', s.dialog()).click();
  await s.equal('Mở khóa xong thì có lại nút Khóa', actions(row), 'Sửa / Khóa / Xóa');
  await reader.submitLogin(EMAIL, NEW_PASSWORD);
  await reader.at('Mở khóa thì đăng nhập lại được', '/user');

  const avatar = scalar(`SELECT avatar FROM users WHERE email = '${EMAIL}'`);
  t.check('Tệp avatar được lưu', environment.uploadExists('avatar', avatar), avatar);
  await s.button('Xóa', row).click();
  await s.see('Hộp thoại xóa nêu email', s.dialog().getByText(`Bạn có chắc chắn muốn xóa tài khoản ${EMAIL}?`, { exact: true }));
  await s.button('Hủy', s.dialog()).click();
  await s.gone('Bấm Hủy thì đóng hộp thoại xóa', s.dialog());
  await s.see('Bấm Hủy thì bạn đọc vẫn còn', row);
  await s.button('Xóa', row).click();
  await s.button('Xóa', s.dialog()).click();
  await s.see('Xóa xong thì không tìm thấy bạn đọc', s.page.getByText('Không tìm thấy người dùng nào.', { exact: true }));
  await s.gone('Dòng bạn đọc đã xóa biến mất', row);
  t.check('Xóa bạn đọc thì xóa luôn tệp avatar', avatar !== '' && !environment.uploadExists('avatar', avatar), avatar);

  await reader.goto('/login');
  await reader.at('Tài khoản đã xóa thì phiên cũ hết hiệu lực', '/login');
  reader.expectHttp(401);
  await reader.submitLogin(EMAIL, NEW_PASSWORD);
  await reader.see('Tài khoản đã xóa không đăng nhập được', reader.error('Tài khoản hoặc mật khẩu không đúng.'));
  await s.clean('Thủ thư không gặp lỗi trang, console hay API');
  await reader.clean('Bạn đọc không gặp lỗi trang, console hay API');
}

async function buttonsAndRefusals({ t, s }) {
  await s.loginAs(ADMIN);
  await s.goto('/admin/users');
  // Tài khoản mẫu, chỉ đọc.
  for (const [status, email, expected] of [
    ['chưa kích hoạt', 'user01@example.com', 'Sửa / Xóa'],
    ['hoạt động', 'user06@example.com', 'Sửa / Khóa / Xóa'],
    ['hoạt động và có yêu cầu reset', 'user07@example.com', 'Sửa / Reset mật khẩu / Khóa / Xóa'],
    ['bị khóa', 'user23@example.com', 'Sửa / Mở khóa / Xóa'],
  ]) {
    await s.equal(`Nút của tài khoản ${status}`, actions(await find(s, email)), expected);
  }

  await s.field('Yêu cầu reset').check();
  await s.search('Từ khóa', 'user07@example.com');
  await s.see('Lọc yêu cầu reset vẫn thấy người có yêu cầu', s.row('user07@example.com'));
  await s.search('Từ khóa', 'user06@example.com');
  await s.see('Lọc yêu cầu reset bỏ người không có yêu cầu', s.page.getByText('Không tìm thấy người dùng nào.', { exact: true }));
  await s.field('Yêu cầu reset').uncheck();

  for (const [status, email, message] of [
    ['đang mượn sách', BORROWING, 'Người dùng đang mượn sách, không thể xóa. Hãy khóa tài khoản.'],
    ['đã có lịch sử mượn', RETURNED, 'không thể xóa'],
  ]) {
    const row = await find(s, email);
    await s.button('Xóa', row).click();
    s.expectHttp(409);
    await s.button('Xóa', s.dialog()).click();
    await s.see(`Không xóa được bạn đọc ${status}`, s.error(message));
    t.equal(`Bạn đọc ${status} vẫn còn`, scalar(`SELECT COUNT(*) FROM users WHERE email = '${email}'`), '1');
  }
  await s.clean('Nút theo trạng thái: không có lỗi trang, console hay API');
}
