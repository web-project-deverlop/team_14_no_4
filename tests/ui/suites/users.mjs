import { number } from '../../api/lib/mysql.mjs';
import { ADMIN } from '../lib/session.mjs';

export const name = 'Tìm kiếm người dùng';

export async function run({ t, open }) {
  // Không nhóm nào khác khóa hay mở khóa tài khoản, nên số này không đổi trong lúc chạy.
  const lockedTeachers = number('SELECT COUNT(*) FROM users WHERE type = 1 AND status = 2');
  t.check('Dữ liệu mẫu có giáo viên bị khóa, vừa một trang', lockedTeachers > 0 && lockedTeachers <= 10, lockedTeachers);

  const s = await open();
  await s.loginAs(ADMIN);
  await s.goto('/admin/users');
  const rows = s.page.locator('table.lst tbody tr');
  await s.equal('Mở ra có 10 dòng', () => s.button('Xóa').count(), 10);

  let requests = 0;
  s.page.on('request', (request) => {
    if (request.url().includes('/user.php')) requests++;
  });
  const before = await rows.allInnerTexts();
  await s.field('Phân loại').selectOption('Giáo viên');
  await s.field('Trạng thái').selectOption('Bị khóa');
  await s.field('Từ khóa').fill('example.com');
  await s.equal('Chọn bộ lọc mà chưa bấm thì danh sách giữ nguyên', async () =>
    (await rows.allInnerTexts()).join() === before.join(), true);

  await s.button('Tìm kiếm').click();
  await s.see('Bấm Tìm kiếm thì đếm đúng số kết quả', s.page.getByText(`Số người dùng tìm thấy: ${lockedTeachers}`, { exact: true }));
  await s.equal('Chỉ có một lần gọi API, do nút Tìm kiếm', () => requests, 1);
  await s.equal('Mọi dòng đều là giáo viên bị khóa', async () => {
    const texts = await rows.allInnerTexts();
    return texts.filter((text) => text.includes('Giáo viên') && text.includes('Bị khóa')).length;
  }, lockedTeachers);

  await s.search('Từ khóa', 'khong-co-ai-ten-nay');
  await s.see('Không có kết quả thì báo rõ', s.page.getByText('Không tìm thấy người dùng nào.', { exact: true }));
  const [request] = await Promise.all([
    s.page.waitForRequest((sent) => sent.url().includes('/user.php')),
    s.button('Đặt lại').click(),
  ]);
  t.equal('Đặt lại thì tải danh sách không kèm bộ lọc',
    [...new URL(request.url()).searchParams.keys()].sort().join(), 'page,per_page');
  await s.equal('Đặt lại thì lại có 10 dòng', () => s.button('Xóa').count(), 10);
  await s.equal('Đặt lại thì xóa hết bộ lọc', async () =>
    (await Promise.all(['Phân loại', 'Trạng thái', 'Từ khóa'].map((label) => s.field(label).inputValue()))).join(''), '');
  await s.clean('Không có lỗi trang, console hay API');
}
