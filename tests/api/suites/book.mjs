import { loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { dateFromToday, number, quote, raceAgainstLock, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Sách';

export async function run({ t, environment }) {
  const admin = await loginAdmin(environment);
  const [[teacher, teacherEmail]] = rows(
    'SELECT id, email FROM users WHERE status = 1 AND type = 1 ORDER BY id LIMIT 1',
  );
  const student = scalar('SELECT id FROM users WHERE status = 1 AND type = 2 ORDER BY id LIMIT 1');
  const reader = await loginAs(environment, teacherEmail, USER_PASSWORD);
  let r;

  const publisher = scalar("SELECT publisher FROM books WHERE publisher <> '' ORDER BY id LIMIT 1");
  const published = number(`SELECT COUNT(*) FROM books WHERE publisher = ${quote(publisher)}`);
  for (const [label, client, page] of [
    ['quản trị viên', admin, 'book.php'],
    ['bạn đọc', reader, 'opac.php'],
  ]) {
    r = await client.get(`${page}?q=${encodeURIComponent(publisher)}`);
    t.check(
      `${label} tìm được sách theo nhà xuất bản`,
      published > 0 && r.data?.pagination?.total >= published,
      r,
    );
  }

  const category = number('SELECT id FROM categories ORDER BY id LIMIT 1');
  const currentYear = Number(dateFromToday().slice(0, 4));
  const bookData = (overrides = {}) => ({
    category_id: category,
    isbn: '',
    name: 'x',
    author: 'y',
    publisher: '',
    publish_year: '',
    shelf: '',
    quantity: 1,
    description: '',
    ...overrides,
  });

  const badYear = 'Năm xuất bản không hợp lệ.';
  const badQuantity = 'Số lượng phải là số nguyên từ 1 đến 999.';
  const invalidFields = [
    ['năm xuất bản 1899', 'publish_year', 1899, badYear],
    ['năm xuất bản là năm sau', 'publish_year', currentYear + 1, badYear],
    ['số lượng 1000', 'quantity', 1000, badQuantity],
    ['số lượng 0', 'quantity', 0, badQuantity],
    ['ISBN 3 chữ số', 'isbn', '123', 'ISBN phải gồm 10 hoặc 13 chữ số.'],
    ['thể loại không tồn tại', 'category_id', 99999, 'Thể loại không hợp lệ.'],
    ['tên dài 251 ký tự', 'name', 'a'.repeat(251), 'Không nhập quá 250 ký tự.'],
    ['kệ dài 21 ký tự', 'shelf', 'a'.repeat(21), 'Không nhập quá 20 ký tự.'],
    ['tên để trống', 'name', '', 'Hãy nhập tên sách.'],
  ];
  for (const [label, field, value, message] of invalidFields) {
    r = await admin.post('book.php?action=validate', bookData({ [field]: value }));
    t.check(`${label} bị từ chối`, r.status === 422 && r.errors?.[field] === message, r);
  }

  r = await admin.post('book.php', bookData({ publish_year: 1900, quantity: 999 }));
  t.check(
    'tạo được sách ở giá trị biên (năm 1900, số lượng 999)',
    r.status === 201 && r.message === 'Bạn đã đăng ký thành công sách.',
    r,
  );
  const bookId = r.data?.book?.id;
  if (!bookId) throw new Error('Không tạo được sách, không thể kiểm tra tiếp.');

  r = await admin.put(`book.php?id=${bookId}`, bookData({ publish_year: currentYear, quantity: 1 }));
  t.check(
    'sửa được sách',
    r.status === 200 && r.message === 'Bạn đã cập nhật thành công sách.',
    r,
  );

  // Trong lúc quản trị viên giảm số lượng, hai phiếu mượn mới được ghi cho đúng sách đó.
  rows(`UPDATE books SET quantity = 2 WHERE id = ${bookId}`);
  const newLoan = (userId) =>
    `(${bookId}, ${userId}, CURDATE(), CURDATE() + INTERVAL 5 DAY, 0, 1, '')`;
  [r] = await raceAgainstLock({
    lockSql: `SELECT id FROM books WHERE id = ${bookId} FOR UPDATE`,
    beforeCommit: `
      INSERT INTO book_transactions
        (book_id, user_id, borrowed_date, return_plan_date, renew_count, lend_admin_id, description)
      VALUES ${newLoan(teacher)}, ${newLoan(student)}`,
    requests: [() => admin.put(`book.php?id=${bookId}`, bookData({ quantity: 1 }))],
  });
  t.check(
    'không giảm được số lượng xuống dưới số cuốn vừa được mượn đồng thời',
    r.status === 422 &&
      r.errors?.quantity === 'Đang có 2 cuốn được mượn, số lượng không được nhỏ hơn 2.' &&
      number(`SELECT quantity FROM books WHERE id = ${bookId}`) === 2,
    r,
  );

  r = await admin.delete(`book.php?id=${bookId}`);
  t.check(
    'không xóa được sách đã có lịch sử mượn',
    r.status === 409 && r.message === 'Sách đã có lịch sử mượn, không thể xóa.',
    r,
  );

  const cover = await admin.upload('cover');
  r = await admin.post('book.php', bookData({ cover }));
  t.check(
    'tạo được sách có ảnh bìa',
    r.status === 201 && environment.uploadExists('cover', cover),
    r,
  );
}
