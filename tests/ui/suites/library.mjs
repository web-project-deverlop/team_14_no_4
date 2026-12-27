import { dateFromToday, number, rows, scalar } from '../../api/lib/mysql.mjs';
import { ADMIN, USER_PASSWORD } from '../lib/session.mjs';

export const name = 'Tra cứu, sách của tôi và lịch sử';

// Nhóm này chỉ sửa một phiếu của SV014. Sách "tái bản" và các bạn đọc dưới đây không bị nhóm khác sửa.
const BORROWER = { id: 80, login: 'user14@example.com', password: USER_PASSWORD }; // 2 sách còn hạn, 15 sách đã trả
const LATE = { id: 30, login: 'user64@example.com', password: USER_PASSWORD }; // 1 sách quá hạn, 1 sách còn hạn

const OPEN_LOANS = '(SELECT COUNT(*) FROM book_transactions t WHERE t.book_id = b.id AND t.return_actual_date IS NULL)';
const STOCK = `IF(b.quantity > ${OPEN_LOANS},
  CONCAT('Còn ', b.quantity - ${OPEN_LOANS}, ' / ', b.quantity),
  CONCAT('Hết — dự kiến có lại ', (SELECT MIN(t.return_plan_date) FROM book_transactions t
    WHERE t.book_id = b.id AND t.return_actual_date IS NULL)))`;
const LOAN_STATUS = `CASE
  WHEN t.return_actual_date > t.return_plan_date
    THEN CONCAT('Trả muộn ', DATEDIFF(t.return_actual_date, t.return_plan_date), ' ngày')
  WHEN t.return_actual_date IS NOT NULL THEN 'Đã trả'
  WHEN t.return_plan_date < CURDATE() THEN CONCAT('Quá hạn ', DATEDIFF(CURDATE(), t.return_plan_date), ' ngày')
  ELSE 'Đang mượn' END`;
const TITLE = "CONCAT(b.name, COALESCE(CONCAT(' ISBN ', b.isbn), ''))"; // tên sách, dòng dưới là ISBN
const LAST_YEAR = 't.borrowed_date BETWEEN CURDATE() - INTERVAL 12 MONTH AND CURDATE()';

const lines = (query) => rows(query).map((row) => row.join(' | '));

/** So hai danh sách không kể thứ tự; khác nhau thì chỉ nêu dòng thừa và dòng thiếu. */
function compare(actual, expected) {
  const missing = [...expected];
  const extra = actual.filter((line) => {
    const index = missing.indexOf(line);
    if (index >= 0) missing.splice(index, 1);
    return index < 0;
  });
  return extra.length + missing.length === 0 ? 'khớp' : `thừa: ${extra.join('; ')} – thiếu: ${missing.join('; ')}`;
}

export async function run({ t, open }) {
  await Promise.all([
    catalogue({ t, s: await open() }),
    myBooks({ t, s: await open() }),
    lateReader(await open()),
    history({ t, s: await open() }),
    dashboard({ t, s: await open() }),
  ]);
}

/** Nội dung mọi dòng của bảng đọc trong một lượt, mỗi dòng nối các ô bằng " | ". */
const tableLines = (table) =>
  table.locator('tbody tr').evaluateAll((trs) => trs.map((tr) =>
    [...tr.cells].map((cell) => cell.innerText.trim().replace(/\s+/g, ' ')).join(' | ')));

const pageInfo = (s, text) => s.page.getByText(text, { exact: true });

// ---- Tra cứu công khai ----

async function catalogue({ t, s }) {
  const table = s.page.locator('table.lst');
  const names = async () => (await table.locator('tbody .book-title-link').allInnerTexts()).join('\n');

  await s.goto('/books');
  await s.see('Khách mở được Tra cứu sách', s.heading('TRA CỨU SÁCH'));
  await s.see('Khách thấy lối đăng nhập', s.link('Đăng nhập'));

  // Ba điều kiện cùng lúc; mỗi điều kiện đều phải loại bớt sách.
  const conditions = ["c.name = 'Công nghệ thông tin'", "b.name LIKE '%người mới bắt đầu%'", `b.quantity > ${OPEN_LOANS}`];
  const matching = (list) => lines(`SELECT ${TITLE}, b.author, c.name, CONCAT(b.publisher, ', ', b.publish_year), b.shelf, ${STOCK}
    FROM books b JOIN categories c ON c.id = b.category_id WHERE ${list.join(' AND ')} ORDER BY b.id DESC`);
  const expected = matching(conditions);
  t.check('Dữ liệu mẫu: bỏ điều kiện nào cũng ra nhiều sách hơn', expected.length > 0 && conditions.every((_, skipped) =>
    matching(conditions.filter((__, index) => index !== skipped)).length > expected.length), expected);
  await s.field('Thể loại').selectOption('Công nghệ thông tin');
  await s.field('Chỉ sách còn có thể mượn').check();
  await s.search('Từ khóa', 'người mới bắt đầu');
  await s.see('Lọc kết hợp đếm đúng số sách', pageInfo(s, `Số sách tìm thấy: ${expected.length}`));
  await s.equal('Lọc kết hợp ra đúng sách, sách mới nhập lên đầu', async () =>
    (await tableLines(table)).map((line) => line.split(' | ').slice(2).join(' | ')).join('\n'), expected.join('\n'));

  await s.field('Thể loại').selectOption('-- Tất cả --');
  await s.field('Chỉ sách còn có thể mượn').uncheck();
  for (const [field, keyword] of [['tác giả', 'Paulo Coelho'], ['nhà xuất bản', 'NXB Văn học'], ['ISBN', '9786049696807']]) {
    await s.search('Từ khóa', keyword);
    await s.equal(`Tìm được theo ${field}`, names,
      lines(`SELECT name FROM books WHERE '${keyword}' IN (author, publisher, isbn) ORDER BY id DESC`).join('\n'));
  }

  const reprints = lines("SELECT name FROM books WHERE name LIKE '%tái bản%' ORDER BY id DESC");
  const total = reprints.length;
  const pages = Math.ceil(total / 10);
  await s.search('Từ khóa', 'tái bản');
  await s.see('Mặc định 10 dòng một trang', pageInfo(s, `1–10 / ${total} dòng, trang 1/${pages}`));
  await s.equal('Trang 1 là 10 sách đầu', names, reprints.slice(0, 10).join('\n'));
  await s.button('2').click();
  await s.equal('Trang 2 là 10 sách tiếp theo', names, reprints.slice(10, 20).join('\n'));
  await s.equal('Trang 2 đánh số từ 11', () => table.locator('tbody td').first().innerText(), '11');

  // Sách 70 nằm ở trang 2 và đã được mượn hết.
  const [title, stock] = rows(`SELECT b.name, ${STOCK} FROM books b WHERE b.id = 70`)[0];
  t.check('Dữ liệu mẫu: sách 70 ở trang 2 và đã hết', reprints.slice(10, 20).includes(title) && stock.startsWith('Hết'), { title, stock });
  await s.see('Sách hết hiện ngày dự kiến có lại', s.row(title).getByText(stock, { exact: true }));
  await s.link(title).click();
  await s.see('Bấm tên sách thì mở popup chi tiết', s.dialog().getByText('CHI TIẾT SÁCH', { exact: true }));
  await s.see('Popup hiện tên sách', s.dialog().getByRole('heading', { name: title, exact: true }));
  await s.equal('Popup hiện sách đã hết', () => details(s.dialog(), 'Tình trạng'), stock);
  await s.at('Mở popup thì vẫn ở màn hình tra cứu', '/books');
  await closeThreeWays(s, 'Popup chi tiết sách', s.link(title));
  await s.equal('Đóng popup thì vẫn ở trang 2', names, reprints.slice(10, 20).join('\n'));

  await s.button('Trang cuối').click();
  await s.equal('Trang cuối còn đúng số sách lẻ', names, reprints.slice((pages - 1) * 10).join('\n'));
  await s.field('Số dòng mỗi trang').selectOption('20');
  await s.see('Chọn 20 dòng thì về trang 1', pageInfo(s, `1–20 / ${total} dòng, trang 1/${Math.ceil(total / 20)}`));
  await s.equal('Trang 1 có 20 sách', names, reprints.slice(0, 20).join('\n'));

  const [book] = rows(`SELECT b.name, b.author, b.isbn, c.name, b.publisher, b.publish_year, b.shelf, b.description
    FROM books b JOIN categories c ON c.id = b.category_id WHERE b.id = 93`);
  await s.search('Từ khóa', book[2]);
  await s.link(book[0]).click();
  await s.see('Chi tiết hiện tên sách', s.dialog().getByRole('heading', { name: book[0], exact: true }));
  const labels = ['Tác giả', 'ISBN', 'Thể loại', 'Nhà xuất bản', 'Năm xuất bản', 'Vị trí kệ', 'Mô tả'];
  await s.equal('Chi tiết hiện đủ thông tin sách', async () =>
    (await Promise.all(labels.map((label) => details(s.dialog(), label)))).join(' | '), book.slice(1).join(' | '));
  await s.clean('Khách tra cứu không gặp lỗi trang, console hay API');
}

const details = (popup, label) =>
  popup.locator('dl > div').filter({ has: popup.page().getByText(label, { exact: true }) }).locator('dd').innerText();

/** Popup đang mở: đóng bằng nút Đóng, nút ×, phím Esc rồi bấm ra ngoài; `opener` mở lại popup. */
async function closeThreeWays(s, label, opener) {
  const ways = [
    ['nút Đóng', () => s.button('Đóng', s.dialog()).click()],
    ['nút ×', () => s.dialog().locator('.dlg-h .x').click()],
    ['phím Esc', () => s.page.keyboard.press('Escape')],
    ['bấm ra ngoài', () => s.dialog().click({ position: { x: 5, y: 5 } })],
  ];
  for (const [index, [way, close]] of ways.entries()) {
    if (index > 0) await opener.click();
    await s.see(`${label} đang mở, thử ${way}`, s.dialog());
    await close();
    await s.gone(`${label} đóng được bằng ${way}`, s.dialog());
  }
}

// ---- Sách của tôi ----

const tableWith = (s, column) =>
  s.page.locator('table.lst').filter({ has: s.page.getByRole('columnheader', { name: column, exact: true }) });

const card = (s, label) => async () => {
  const box = s.page.locator('.kpi-card').filter({ has: s.page.getByText(label, { exact: true }) });
  return (await box.locator('.kpi-value').innerText()).trim();
};

async function myBooks({ t, s }) {
  const loans = rows(`SELECT t.id, b.name, t.borrowed_date, t.return_plan_date, t.return_plan_date + INTERVAL 7 DAY,
      DATEDIFF(t.return_plan_date, CURDATE())
    FROM book_transactions t JOIN books b ON b.id = t.book_id
    WHERE t.user_id = ${BORROWER.id} AND t.return_actual_date IS NULL AND t.renew_count = 0 ORDER BY t.return_plan_date`)
    .map(([id, title, borrowed, due, renewedDue, days]) => ({ id, title, borrowed, due, renewedDue, days: Number(days) }));
  const [first, second] = loans;
  t.check('Dữ liệu mẫu: gia hạn phiếu đầu thì nó xuống sau phiếu thứ hai',
    loans.length === 2 && first.days >= 0 && first.renewedDue > second.due, loans);

  await s.loginAs(BORROWER);
  await s.link('Sách của tôi').click();
  await s.see('Mở được Sách của tôi', s.heading('SÁCH CỦA TÔI'));
  const active = tableWith(s, 'Đã gia hạn');
  const activeLines = async () => (await tableLines(active)).join('\n');
  const line = (loan, { due, renewed, days, action }) => new RegExp(
    `^${RegExp.escape(loan.title)} .*\\| ${loan.borrowed} \\| ${due} \\| ${renewed} / 1 \\| Còn ${days} ngày \\| ${action}$`);
  const untouched = (loan) => line(loan, { due: loan.due, renewed: 0, days: loan.days, action: 'Gia hạn' });
  const shows = (...patterns) => async () => {
    const actual = (await activeLines()).split('\n');
    return actual.length === patterns.length && patterns.every((pattern, index) => pattern.test(actual[index]))
      ? 'đúng' : actual.join('\n');
  };

  await s.equal('Thẻ Đang mượn hiện số cuốn trên tối đa', card(s, 'Đang mượn'), '2 / 5');
  await s.equal('Thẻ Quá hạn là 0', card(s, 'Quá hạn'), '0');
  await s.equal('Thẻ Hạn trả gần nhất', card(s, 'Hạn trả gần nhất'), first.due);
  await s.equal('Phiếu đang mượn đúng dữ liệu, hạn gần lên đầu', shows(untouched(first), untouched(second)), 'đúng');

  const row = s.row(first.title);
  const question = s.dialog().getByText(`Gia hạn ${first.title} đến ${first.renewedDue}?`, { exact: true });
  await s.button('Gia hạn', row).click();
  await s.see('Hộp thoại gia hạn nêu sách và hạn mới', question);
  await s.button('Hủy', s.dialog()).click();
  await s.gone('Bấm Hủy thì đóng hộp thoại', s.dialog());
  await s.equal('Bấm Hủy thì phiếu giữ nguyên', shows(untouched(first), untouched(second)), 'đúng');

  await s.button('Gia hạn', row).click();
  await s.button('Gia hạn', s.dialog()).click();
  await s.see('Báo gia hạn thành công', s.message('Gia hạn phiếu mượn thành công.'));
  const renewed = line(first, { due: first.renewedDue, renewed: 1, days: first.days + 7, action: 'Đã gia hạn' });
  await s.equal('Gia hạn thì thêm 7 ngày, hết lượt, phiếu kia giữ nguyên', shows(untouched(second), renewed), 'đúng');
  await s.equal('Hạn trả gần nhất chuyển sang phiếu kia', card(s, 'Hạn trả gần nhất'), second.due);
  await s.goto('/user/my-books');
  await s.equal('Tải lại trang thì hạn mới vẫn còn', shows(untouched(second), renewed), 'đúng');

  await returnedLoans(s);
  await s.clean('Sách của tôi không có lỗi trang, console hay API');
}

async function returnedLoans(s) {
  const returned = tableWith(s, 'Ngày trả');
  const expected = lines(`SELECT b.name, t.borrowed_date, t.return_plan_date, t.return_actual_date,
      REPLACE(${LOAN_STATUS}, 'Đã trả', 'Đúng hạn')
    FROM book_transactions t JOIN books b ON b.id = t.book_id
    WHERE t.user_id = ${BORROWER.id} AND t.return_actual_date IS NOT NULL`);
  const pages = await readPages(s, returned, expected.length, 10);
  // Dòng dưới tên sách là ISBN, không so ở đây.
  const titles = rows(`SELECT DISTINCT b.name FROM book_transactions t JOIN books b ON b.id = t.book_id
    WHERE t.user_id = ${BORROWER.id}`).map(([title]) => title).sort((a, b) => b.length - a.length);
  const actual = pages.map((text) => {
    const [book, ...rest] = text.split(' | ');
    return [titles.find((title) => book.startsWith(title)) ?? book, ...rest].join(' | ');
  });
  await s.equal('Lịch sử đã trả đủ phiếu, đúng kết quả từng phiếu', () => compare(actual, expected), 'khớp');
  const dates = actual.map((text) => text.split(' | ')[3]);
  await s.equal('Lịch sử đã trả sắp ngày trả giảm dần', () => dates.join(), [...dates].sort().reverse().join());
}

/** Lật lần lượt mọi trang và gom các dòng của bảng. */
async function readPages(s, table, total, perPage, scope = s.page) {
  const pages = Math.ceil(total / perPage);
  const collected = [];
  for (let page = 1; page <= pages; page++) {
    if (page > 1) await s.button('Trang sau', scope).click();
    const range = `${(page - 1) * perPage + 1}–${Math.min(page * perPage, total)}`;
    // Số trang đổi ngay khi bấm; ô chọn số dòng chỉ mở lại khi dữ liệu của trang đã về.
    await s.equal(`Trang ${page}/${pages} hiện phiếu ${range} trong ${total}`, async () =>
      (await scope.getByText(`${range} / ${total} dòng, trang ${page}/${pages}`, { exact: true }).isVisible()) &&
      (await scope.getByLabel('Số dòng mỗi trang', { exact: true }).isEnabled()), true);
    collected.push(...(await tableLines(table)));
  }
  return collected;
}

async function lateReader(s) {
  const loans = rows(`SELECT b.name, DATEDIFF(CURDATE(), t.return_plan_date)
    FROM book_transactions t JOIN books b ON b.id = t.book_id
    WHERE t.user_id = ${LATE.id} AND t.return_actual_date IS NULL ORDER BY t.return_plan_date`);
  const [late, onTime] = loans;
  await s.loginAs(LATE);
  await s.goto('/user/my-books');
  await s.see('Phiếu quá hạn ghi rõ số ngày', s.row(late[0]).getByText(`Quá hạn ${late[1]} ngày`, { exact: true }));
  await s.gone('Phiếu quá hạn không có nút Gia hạn', s.button('Gia hạn', s.row(late[0])));
  await s.see('Phiếu còn hạn vẫn có nút Gia hạn', s.button('Gia hạn', s.row(onTime[0])));
  await s.equal('Thẻ Quá hạn đếm đúng', card(s, 'Quá hạn'), String(loans.filter(([, days]) => days > 0).length));
  await s.see('Thẻ Quá hạn nhắc trả sách', s.page.getByText('Hãy trả sách quá hạn để được mượn tiếp', { exact: true }));
  await s.clean('Bạn đọc quá hạn không gặp lỗi trang, console hay API');
}

// ---- Lịch sử mượn của thủ thư ----

const SUMMARY = `COUNT(*), SUM(t.return_actual_date IS NULL), COALESCE(SUM(t.return_actual_date > t.return_plan_date), 0)`;

async function history({ t, s }) {
  const isbn = '9786048043109';
  const [bookId, title] = rows(`SELECT id, name FROM books WHERE isbn = '${isbn}'`)[0];
  const reader = { id: 88, code: 'SV006' };
  const table = s.page.locator('table.lst');
  const mode = s.page.locator('#history-mode');

  await s.loginAs(ADMIN);
  await s.link('Xem lịch sử').click();
  await s.equal('Mặc định hiển thị theo sách, 12 tháng gần nhất', async () =>
    [await mode.inputValue(), await s.field('Ngày mượn từ').inputValue(), await s.field('Ngày mượn đến').inputValue()].join(),
  ['book', scalar('SELECT CURDATE() - INTERVAL 12 MONTH'), dateFromToday()].join());
  await s.equal('Sách được mượn nhiều nhất lên đầu', async () => {
    const counts = (await table.locator('tbody td:nth-child(3)').allInnerTexts()).map(Number);
    return counts.length === 10 && counts.every((count, index) => index === 0 || count <= counts[index - 1])
      ? 'giảm dần' : counts.join();
  }, 'giảm dần');

  const bookLine = lines(`SELECT CONCAT(b.name, ' ISBN: ', b.isbn), c.name, ${SUMMARY}, MAX(t.borrowed_date), 'Chi tiết'
    FROM book_transactions t JOIN books b ON b.id = t.book_id JOIN categories c ON c.id = b.category_id
    WHERE b.id = ${bookId} AND ${LAST_YEAR} GROUP BY b.id, b.name, b.isbn, c.name`)[0];
  const listed = async () => (await tableLines(table)).join('\n');
  await s.search('Sách', isbn);
  await s.equal('Theo sách: đúng số lượt, đang mượn, trả muộn, lần gần nhất', listed, bookLine);

  await s.link('Chi tiết', s.row(title)).click();
  await s.see('Bấm Chi tiết thì mở popup', s.dialog().getByText('CHI TIẾT LỊCH SỬ MƯỢN', { exact: true }));
  await s.see('Popup nêu tên sách', s.dialog().getByText(title, { exact: true }));
  await s.at('Mở popup thì vẫn ở màn hình lịch sử', '/admin/history');
  await compareDetail(s, `t.book_id = ${bookId}`, "CONCAT(u.user_code, ' – ', u.name, ' ', IF(u.type = 1, 'Giáo viên', 'Sinh viên'))", 'sách');
  await closeThreeWays(s, 'Popup lịch sử', s.link('Chi tiết', s.row(title)));
  await s.equal('Đóng popup vẫn giữ kết quả đang lọc', listed, bookLine);

  await s.page.evaluate(() => (window.__sameDocument = true));
  await mode.selectOption('Theo bạn đọc');
  const readers = number(`SELECT COUNT(DISTINCT t.user_id) FROM book_transactions t WHERE t.book_id = ${bookId} AND ${LAST_YEAR}`);
  await s.see('Đổi sang Theo bạn đọc thì đếm bạn đọc của sách', pageInfo(s, `Số bạn đọc có lượt mượn: ${readers}`));
  await s.equal('Đổi kiểu hiển thị không tải lại trang', () => s.page.evaluate(() => window.__sameDocument === true), true);

  await s.field('Sách').fill('');
  await s.search('Bạn đọc', reader.code);
  const readerLine = lines(`SELECT CONCAT(u.user_code, ' – ', u.name), 'Sinh viên', ${SUMMARY}, MAX(t.borrowed_date), 'Chi tiết'
    FROM book_transactions t JOIN users u ON u.id = t.user_id
    WHERE u.id = ${reader.id} AND ${LAST_YEAR} GROUP BY u.id, u.user_code, u.name`)[0];
  await s.equal('Theo bạn đọc: đúng số lượt, đang mượn, trả muộn, lần gần nhất', listed, readerLine);
  await s.link('Chi tiết', s.row(reader.code)).click();
  await s.see('Popup nêu đúng bạn đọc', s.dialog().getByText(new RegExp(`^${reader.code} – `)));
  const statuses = await compareDetail(s, `t.user_id = ${reader.id}`, "CONCAT(b.name, ' ', c.name)", 'bạn đọc');
  t.check('Dữ liệu mẫu có cả quá hạn, đã trả và trả muộn', /Quá hạn/.test(statuses) && /Đã trả/.test(statuses) && /Trả muộn/.test(statuses), statuses);
  await s.clean('Lịch sử mượn không có lỗi trang, console hay API');
}

async function compareDetail(s, target, who, label) {
  const expected = lines(`SELECT ${who}, t.borrowed_date, t.return_plan_date, COALESCE(t.return_actual_date, '—'),
      t.renew_count, ${LOAN_STATUS}
    FROM book_transactions t JOIN books b ON b.id = t.book_id JOIN categories c ON c.id = b.category_id
      JOIN users u ON u.id = t.user_id
    WHERE ${target} AND ${LAST_YEAR}`);
  const actual = await readPages(s, s.dialog().locator('table.lst'), expected.length, 10, s.dialog());
  await s.equal(`Chi tiết theo ${label} đủ phiếu, đúng ngày và tình trạng`, () => compare(actual, expected), 'khớp');
  return expected.join('\n');
}

// ---- Tổng quan hôm nay ----

/** Các số và bảng ở trang chủ thủ thư, tính lại từ CSDL. */
function dashboardFromSql() {
  const open = 'FROM book_transactions t WHERE t.return_actual_date IS NULL';
  const [kpi] = lines(`SELECT (SELECT COUNT(*) FROM books), (SELECT SUM(quantity) FROM books), (SELECT COUNT(*) ${open}),
    (SELECT COUNT(*) ${open} AND t.return_plan_date < CURDATE()),
    (SELECT COUNT(*) ${open} AND t.return_plan_date BETWEEN CURDATE() AND CURDATE() + INTERVAL 3 DAY)`);
  const overdue = lines(`SELECT CONCAT(u.user_code, ' – ', u.name, ' ', IF(u.type = 1, 'Giáo viên', 'Sinh viên')), ${TITLE},
      t.return_plan_date, CONCAT('Quá hạn ', DATEDIFF(CURDATE(), t.return_plan_date), ' ngày')
    FROM book_transactions t JOIN users u ON u.id = t.user_id JOIN books b ON b.id = t.book_id
    WHERE t.return_actual_date IS NULL AND t.return_plan_date < CURDATE() ORDER BY t.return_plan_date, t.id LIMIT 5`);
  return [kpi, ...overdue].join('\n');
}

async function dashboard({ t, s }) {
  await s.loginAs(ADMIN);
  const box = (label, part) =>
    s.page.locator('.kpi-card').filter({ has: s.page.getByText(label, { exact: true }) }).locator(part).innerText();
  const table = s.page.locator('table.lst');

  // Nhóm khác thêm sách, mượn và trả cùng lúc: chỉ so khi CSDL không đổi trong lúc mở trang.
  await s.equal('Tổng quan hôm nay và phiếu quá hạn lâu nhất khớp CSDL', async () => {
    const before = dashboardFromSql();
    await s.goto('/admin');
    await table.locator('.tg').first().waitFor();
    const kpi = [
      await box('Đầu sách', '.kpi-value'),
      (await box('Đầu sách', '.kpi-sub')).replace(/ cuốn$/, ''),
      await box('Đang được mượn', '.kpi-value'),
      await box('Quá hạn', '.kpi-value'),
      await box('Đến hạn trong 3 ngày', '.kpi-value'),
    ].join(' | ');
    const shown = [kpi, ...(await tableLines(table))].join('\n');
    if (dashboardFromSql() !== before) return 'CSDL đổi trong lúc đọc';
    return shown === before ? 'khớp' : `trang: ${shown}\nCSDL: ${before}`;
  }, 'khớp');

  await s.page.locator('.kpi-card').filter({ hasText: 'Quá hạn' }).click();
  await s.at('Bấm thẻ Quá hạn thì mở Sổ cái', '/admin/ledger');
  await s.equal('Sổ cái chỉ chọn tình trạng Quá hạn', async () => {
    const states = [];
    for (const label of [/^Đang mượn/, /^Quá hạn/, /^Đã trả/]) { // nhãn Quá hạn có kèm số phiếu
      states.push(await s.page.getByRole('checkbox', { name: label }).isChecked());
    }
    return states.join();
  }, 'false,true,false');
  await s.equal('Sổ cái chỉ hiện phiếu quá hạn', async () => {
    const statuses = await table.locator('tbody td .tg').allInnerTexts();
    return statuses.length === 10 && statuses.every((text) => /^Quá hạn \d+ ngày$/.test(text)) ? 'đúng' : statuses.join();
  }, 'đúng');
  await s.clean('Trang chủ thủ thư không có lỗi trang, console hay API');
}
