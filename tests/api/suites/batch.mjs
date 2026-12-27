import fs from 'node:fs';
import path from 'node:path';
import { quote, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Batch xóa tài khoản chưa kích hoạt';

const SCRIPT = 'batch/delete_inactive_users.php';
const AVATAR = 'batch_test.png';

/** Thêm tài khoản được tạo cách đây `hours` giờ. */
function addUser(email, status, hours, avatar = '') {
  rows(`INSERT INTO users (type, name, email, password, status, avatar, created)
    VALUES (2, 'Tài khoản thử', ${quote(email)}, 'x', ${status}, ${quote(avatar)}, NOW() - INTERVAL ${hours} HOUR)`);
}

const remaining = () =>
  rows("SELECT email FROM users WHERE email LIKE 'batch-%' ORDER BY email").map(([email]) => email).join(', ');

export async function run({ t, environment }) {
  const logFile = path.join(environment.apiDir, 'batch/log/delete_inactive_users.log');
  const lastLine = () => fs.readFileSync(logFile, 'utf8').trimEnd().split(/\r?\n/).at(-1);
  const avatarFile = path.join(environment.apiDir, 'web/avatar', AVATAR);

  rows('DELETE FROM users WHERE status = 0'); // chỉ còn các tài khoản thêm bên dưới
  fs.writeFileSync(avatarFile, 'ảnh');
  addUser('batch-cu@example.com', 0, 25, AVATAR);
  addUser('batch-moi@example.com', 0, 23);
  addUser('batch-hoat-dong@example.com', 1, 25);
  addUser('batch-bi-khoa@example.com', 2, 25);

  const response = await fetch(`${environment.servers[0]}/${SCRIPT}`);
  t.check('gọi batch qua trình duyệt bị từ chối, không xóa gì',
    response.status === 403 && (await response.text()) === '' && remaining().includes('batch-cu@example.com'), remaining());

  let result = await environment.runPhp(SCRIPT);
  t.equal('batch chạy xong thoát với mã 0', result.code, 0);
  t.equal('chỉ xóa tài khoản chưa kích hoạt đã quá 24 giờ', remaining(),
    'batch-bi-khoa@example.com, batch-hoat-dong@example.com, batch-moi@example.com');
  t.check('xóa luôn tệp avatar', !fs.existsSync(avatarFile));
  t.check('nhật ký ghi số tài khoản đã xóa', /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d  deleted 1 users$/.test(lastLine()), lastLine());

  result = await environment.runPhp(SCRIPT);
  t.check('chạy lại khi không còn gì để xóa thì ghi 0', result.code === 0 && lastLine().endsWith('  deleted 0 users'), lastLine());

  // Khóa ngoại chặn xóa tài khoản có phiếu mượn: cả lượt phải được hoàn lại.
  fs.writeFileSync(avatarFile, 'ảnh');
  addUser('batch-cu@example.com', 0, 25, AVATAR);
  addUser('batch-co-phieu@example.com', 0, 25);
  rows(`INSERT INTO book_transactions (book_id, user_id, borrowed_date, return_plan_date, lend_admin_id)
    SELECT 1, id, CURDATE(), CURDATE() + INTERVAL 14 DAY, 1 FROM users WHERE email = 'batch-co-phieu@example.com'`);
  result = await environment.runPhp(SCRIPT);
  t.equal('gặp lỗi CSDL thì thoát với mã 1', result.code, 1);
  t.check('nhật ký ghi ERROR trên một dòng', /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d  ERROR .+/.test(lastLine()), lastLine());
  t.equal('gặp lỗi thì không xóa tài khoản nào',
    scalar("SELECT COUNT(*) FROM users WHERE email IN ('batch-cu@example.com', 'batch-co-phieu@example.com')"), '2');
  t.check('gặp lỗi thì giữ tệp avatar', fs.existsSync(avatarFile));
}
