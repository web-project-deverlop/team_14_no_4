import { rows } from '../../api/lib/mysql.mjs';

/** Sinh viên còn mượn thêm được, ít sách đang mượn nhất; mỗi nhóm lấy một vị trí khác nhau. */
export function freeStudent(index) {
  const [id, code, name, open] = rows(`
    SELECT u.id, u.user_code, u.name, COUNT(t.id) AS open_loans
    FROM users u
    LEFT JOIN book_transactions t ON t.user_id = u.id AND t.return_actual_date IS NULL
    WHERE u.type = 2 AND u.status = 1 AND u.user_code IS NOT NULL
    GROUP BY u.id, u.user_code, u.name
    HAVING open_loans < 5 AND COALESCE(MIN(t.return_plan_date) >= CURDATE(), 1)
    ORDER BY open_loans, u.id LIMIT ${index}, 1`)[0];
  return { id, code, name, open: Number(open), display: `${code} – ${name}` };
}

/** Sách có ISBN (để tìm đúng một kết quả), còn cuốn và chưa ai đang mượn; mỗi nhóm một đầu sách. */
export function freeBook(index) {
  const [id, isbn, name, author] = rows(`
    SELECT b.id, b.isbn, b.name, b.author FROM books b
    WHERE b.isbn IS NOT NULL AND b.quantity > 0
      AND NOT EXISTS (SELECT 1 FROM book_transactions t WHERE t.book_id = b.id AND t.return_actual_date IS NULL)
    ORDER BY b.id LIMIT ${index}, 1`)[0];
  return { id, isbn, name, author };
}

async function pick(s, label, keyword, optionText) {
  await s.page.getByRole('combobox', { name: label, exact: true }).fill(keyword);
  await s.page.getByRole('option').filter({ hasText: optionText }).click();
}

/** Bước 1 của Mượn sách: chọn bạn đọc, sách và nhập ghi chú. */
export async function fillLoan(s, { student, book, note }) {
  await s.goto('/admin/loans/create');
  await pick(s, 'Bạn đọc', student.code, student.display);
  await pick(s, 'Sách', book.isbn, book.name);
  await s.field('Ghi chú').fill(note);
}

/** Mở Sổ cái, lọc theo mã bạn đọc và trả về dòng của cuốn sách. */
export async function findInLedger(s, { student, book }) {
  await s.goto('/admin/ledger');
  await s.search('Bạn đọc', student.code);
  return s.row(book.name).filter({ hasText: student.display });
}
