import { loadSeed, number, rows } from '../lib/mysql.mjs';

export const name = 'Dữ liệu mẫu';

const TABLES = ['admins', 'loan_rules', 'users', 'categories', 'books', 'book_transactions'];
const countAll = () =>
  Object.fromEntries(TABLES.map((table) => [table, number(`SELECT COUNT(*) FROM ${table}`)]));

export async function run({ t }) {
  const before = countAll();
  t.equal('có 93 bạn đọc', before.users, 93);
  t.equal('có 93 đầu sách', before.books, 93);
  t.equal('có 93 thể loại', before.categories, 93);
  t.equal('có 438 phiếu mượn', before.book_transactions, 438);

  const overLimit = rows(`
    SELECT u.id, u.type, COUNT(*) AS open_loans, r.max_books
    FROM book_transactions b
    JOIN users u ON u.id = b.user_id
    LEFT JOIN loan_rules r ON r.user_type = u.type
    WHERE b.return_actual_date IS NULL
    GROUP BY u.id, u.type, r.max_books
    HAVING r.max_books IS NULL OR COUNT(*) > r.max_books`);
  t.check('không bạn đọc nào mượn quá số sách tối đa của loại mình', overLimit.length === 0, overLimit);

  const overQuantity = rows(`
    SELECT b.id, b.quantity, COUNT(*) AS open_loans
    FROM book_transactions x
    JOIN books b ON b.id = x.book_id
    WHERE x.return_actual_date IS NULL
    GROUP BY b.id, b.quantity
    HAVING COUNT(*) > b.quantity`);
  t.check('không sách nào đang được mượn nhiều hơn số lượng', overQuantity.length === 0, overQuantity);

  loadSeed();
  const after = countAll();
  t.check(
    'chạy lại seed.sql không thêm bản ghi nào',
    TABLES.every((table) => after[table] === before[table]),
    { before, after },
  );
}
