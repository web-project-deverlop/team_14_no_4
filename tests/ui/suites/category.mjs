import { ADMIN } from '../lib/session.mjs';
import { noScript } from './note.mjs';

export const name = 'Thể loại: thêm, sửa, xóa';

const CODE = 'UITEST';
const PAYLOAD = '<img src=x onerror=window.__xss=1>';
const NEW_NAME = 'Thể loại giao diện';

export async function run({ open }) {
  const s = await open();
  await s.loginAs(ADMIN);

  await s.goto('/admin/categories/create');
  s.expectHttp(422);
  await s.field('Mã thể loại').fill('chuthuong');
  await s.field('Tên thể loại').fill(PAYLOAD);
  await s.field('Thứ tự hiển thị').fill('7');
  await s.button('Xác nhận').click();
  await s.see('Mã chữ thường bị báo lỗi', s.error('Mã chỉ gồm chữ in hoa và số.'));
  await s.equal('Báo lỗi thì giữ tên đã nhập', () => s.field('Tên thể loại').inputValue(), PAYLOAD);

  await s.field('Mã thể loại').fill(CODE);
  await s.button('Xác nhận').click();
  await s.see('Bước 2 là xác nhận thông tin', s.heading('2) XÁC NHẬN THÔNG TIN'));
  await s.equal('Bước 2 hiện mã', () => s.field('Mã thể loại').inputValue(), CODE);
  await s.button('Sửa lại').click();
  await s.equal('Sửa lại thì giữ giá trị', () => s.page.locator('#category-code').inputValue(), CODE);
  await s.button('Xác nhận').click();
  await s.button('Đăng ký').click();
  await s.see('Thêm thành công', s.message('Bạn đã đăng ký thành công thể loại.'));

  await s.goto('/admin/categories');
  await s.search('Từ khóa', CODE);
  const row = s.row(CODE);
  await s.see('Tên có thẻ HTML hiện dạng chữ', row.getByText(PAYLOAD, { exact: true }));
  await noScript(s, 'Danh sách thể loại');

  await s.link('Sửa', row).click();
  await s.equal('Màn hình sửa nạp đúng dữ liệu', () => s.field('Tên thể loại').inputValue(), PAYLOAD);
  await s.field('Tên thể loại').fill(NEW_NAME);
  await s.field('Thứ tự hiển thị').fill('8');
  await s.button('Xác nhận').click();
  await s.see('Sửa cũng có bước xác nhận', s.heading('2) XÁC NHẬN THÔNG TIN'));
  await s.button('Cập nhật').click();
  await s.see('Sửa thành công', s.message('Bạn đã cập nhật thành công thể loại.'));

  await s.goto('/admin/categories');
  await s.search('Từ khóa', CODE);
  await s.equal('Danh sách hiện dữ liệu mới', async () =>
    (await row.locator('td').allInnerTexts()).slice(1, 5).join(' | '), `${CODE} | ${NEW_NAME} | 8 | 0`);

  await s.button('Xóa', row).click();
  await s.see('Hộp thoại hỏi trước khi xóa', s.dialog().getByText(/^Bạn có chắc chắn muốn xóa thể loại .*UITEST.*\?$/));
  await s.button('Hủy', s.dialog()).click();
  await s.gone('Bấm Hủy thì đóng hộp thoại', s.dialog());
  await s.see('Bấm Hủy thì thể loại vẫn còn', row);
  await s.button('Xóa', row).click();
  await s.button('Xóa', s.dialog()).click();
  await s.see('Xóa xong thì danh sách không còn thể loại', s.page.getByText('Không tìm thấy thể loại nào.', { exact: true }));
  await s.gone('Dòng đã xóa biến mất', row);

  await s.search('Từ khóa', 'Công nghệ thông tin');
  const used = s.row(/^\d+CNTT(?!\d)/);
  await s.see('Tìm thấy thể loại đang có sách', used);
  s.expectHttp(409);
  await s.button('Xóa', used).click();
  await s.button('Xóa', s.dialog()).click();
  await s.see('Không xóa được thể loại đang có sách', s.error('Thể loại đang có sách, không thể xóa.'));
  await s.see('Thể loại đang có sách vẫn còn', used);
  await s.button('Đặt lại').click();
  await s.equal('Đặt lại thì xóa từ khóa', () => s.field('Từ khóa').inputValue(), '');
  await s.equal('Đặt lại thì hiện lại trang đầu', () => s.button('Xóa').count(), 10);
  await s.clean('Không có lỗi trang, console hay API');
}
