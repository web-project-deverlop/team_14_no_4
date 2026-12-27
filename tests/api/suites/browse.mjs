import { ApiClient, loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { dateFromToday, number, quote, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Tra cứu, lịch sử và bảng điều khiển';

const OPEN = 'return_actual_date IS NULL';
const BORROWED = `(SELECT COUNT(*) FROM book_transactions x WHERE x.book_id = b.id AND x.${OPEN})`;
const LATE = 'bt.return_actual_date > bt.return_plan_date';
const LAST_12_MONTHS = 'bt.borrowed_date BETWEEN CURDATE() - INTERVAL 12 MONTH AND CURDATE()';
// Tình trạng phiếu theo mục "Đối chiếu nghiệp vụ" của đề.
const STATUS = `CASE
  WHEN bt.${OPEN} AND CURDATE() <= bt.return_plan_date THEN 'Đang mượn'
  WHEN bt.${OPEN} THEN CONCAT('Quá hạn ', DATEDIFF(CURDATE(), bt.return_plan_date), ' ngày')
  WHEN ${LATE} THEN CONCAT('Trả muộn ', DATEDIFF(bt.return_actual_date, bt.return_plan_date), ' ngày')
  ELSE 'Đã trả' END`;

/** Chứa nguyên văn từ khóa ở ít nhất một cột (LOCATE không có ký tự đại diện như LIKE). */
const contains = (keyword, ...columns) =>
  `(${columns.map((column) => `COALESCE(LOCATE(${quote(keyword)}, ${column}), 0) > 0`).join(' OR ')})`;
const bookHas = (keyword) => contains(keyword, 'b.name', 'b.author', 'b.isbn', 'b.publisher');
const userHas = (keyword) => contains(keyword, 'u.name', 'u.email', 'u.user_code', 'u.description');

/** Chuyển về dạng mysql in ra, để so trực tiếp với kết quả của rows(). */
const asRow = (values) => values.map((value) => (value === null ? 'NULL' : String(value)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameSet = (a, b) => same([...a.map(String)].sort(), [...b.map(String)].sort());
const isSorted = (values, inOrder) => values.every((v, i) => i === 0 || inOrder(values[i - 1], v));
const ascending = (a, b) => a <= b;
const descending = (a, b) => a >= b;

/** Đọc hết các trang của một danh sách. */
async function readAll(client, path, query = {}, perPage = 20) {
  const items = [];
  let page = 1;
  let r;
  do {
    r = await client.get(`${path}?${new URLSearchParams({ ...query, per_page: perPage, page })}`);
    items.push(...(r.data?.items ?? []));
  } while (page++ < (r.data?.pagination?.total_pages ?? 0));
  return { items, last: r, total: r.data?.pagination?.total, pages: r.data?.pagination?.total_pages };
}

export async function run({ t, environment }) {
  const guest = new ApiClient(environment); // không đăng nhập
  const admin = await loginAdmin(environment);
  const fixtures = addFixtures();

  await checkBookSearch(t, guest, admin, fixtures);
  await checkBookDetail(t, guest, fixtures);
  await checkPaging(t, guest, admin);
  await checkUserSearch(t, admin);
  await checkHistory(t, admin, fixtures);
  await checkDashboard(t, admin);
  await checkMyBooks(t, environment, fixtures); // có gia hạn, nên chạy sau cùng
}

/** Thêm dữ liệu có đủ các trường hợp biên mà dữ liệu mẫu không bảo đảm. */
function addFixtures() {
  const [[categoryId]] = rows('SELECT id FROM categories ORDER BY id LIMIT 1');
  rows(`INSERT INTO books (category_id, isbn, name, author, publisher, quantity, description) VALUES
    (${categoryId}, '9990000000017', 'Giảm 50% chi phí', 'Trần Thử', 'NXB Thử', 3, 'Mô tả thử'),
    (${categoryId}, NULL, 'Giảm 50 phần trăm chi phí', 'Trần Thử', 'NXB Thử', 1, NULL),
    (${categoryId}, NULL, 'Biến snake_case', 'O''Brien', 'NXB Thử', 2, NULL),
    (${categoryId}, NULL, 'Biến snakeXcase', 'Lê Thử', 'NXB Thử', 2, NULL)`);
  const bookNamed = (title) => number(`SELECT id FROM books WHERE name = ${quote(title)}`);
  const partlyLent = bookNamed('Giảm 50% chi phí');
  const soldOut = bookNamed('Biến snakeXcase');

  const [[readerId, readerEmail]] = rows(
    'SELECT id, email FROM users WHERE status = 1 AND type = 2 ORDER BY id DESC LIMIT 1',
  );
  const otherId = number(
    `SELECT id FROM users WHERE status = 1 AND type = 2 AND id <> ${readerId} ORDER BY id LIMIT 1`,
  );
  const loan = (book, user, borrowed, due, returned = null, renewed = 0) =>
    `(${book}, ${user}, CURDATE() + INTERVAL ${borrowed} DAY, CURDATE() + INTERVAL ${due} DAY,
      ${returned === null ? 'NULL' : `CURDATE() + INTERVAL ${returned} DAY`}, ${renewed}, 1)`;
  const filler = bookNamed('Biến snake_case');
  rows(`INSERT INTO book_transactions
      (book_id, user_id, borrowed_date, return_plan_date, return_actual_date, renew_count, lend_admin_id)
    VALUES ${[
      loan(partlyLent, readerId, -14, 0), // đến hạn hôm nay: chưa quá hạn
      loan(partlyLent, otherId, -15, -1), // quá hạn đúng 1 ngày
      loan(soldOut, readerId, -40, -26),
      loan(soldOut, otherId, -5, 16, null, 1), // hết lượt gia hạn
      loan(soldOut, readerId, -60, -46, -46), // trả đúng hạn
      loan(soldOut, readerId, -90, -76, -75), // trả muộn 1 ngày
      loan(filler, readerId, -5, 16, null, 1),
      loan(soldOut, readerId, -500, -486, -480), // ngoài 12 tháng gần nhất
      // Đủ nhiều phiếu đã trả để lịch sử có hơn một trang.
      ...Array.from({ length: 11 }, (_, i) => loan(filler, readerId, -200 + i, -186 + i, -190 + i)),
    ].join(', ')}`);
  return { categoryId, partlyLent, soldOut, readerId, readerEmail, otherId };
}

async function checkBookSearch(t, guest, admin, { categoryId }) {
  const available = `b.quantity > ${BORROWED}`;
  const inCategory = `b.category_id = ${categoryId}`;
  const phpCategory = scalar("SELECT category_id FROM books WHERE name LIKE 'Lập trình PHP%' LIMIT 1");
  const keyword = (label, q) => [`từ khóa ${label}`, { q }, bookHas(q)];
  const common = [
    ['không lọc', {}, 'TRUE'],
    ['theo thể loại', { category_id: categoryId }, inCategory],
    keyword('là tên sách tiếng Việt', 'Tiếng Nhật'),
    keyword('là tác giả', 'Nguyễn Nhật Ánh'),
    keyword('là ISBN', '9990000000017'),
    keyword('là nhà xuất bản', 'NXB Trẻ'),
    keyword('có ký tự %', '50% chi'),
    keyword('có ký tự _', 'snake_case'),
    keyword('có dấu nháy đơn', "O'Brien"),
    keyword('kiểu SQL injection', "' OR '1'='1"),
    keyword('kiểu SQL injection có chú thích', "x') OR 1=1 -- "),
    [
      'thể loại và từ khóa',
      { category_id: phpCategory, q: 'Lập trình' },
      `b.category_id = ${phpCategory} AND ${bookHas('Lập trình')}`,
    ],
  ];
  const suites = [
    [
      'khách',
      guest,
      'opac.php',
      [
        ...common,
        ['chỉ sách còn mượn được', { available_only: 1 }, available],
        [
          'thể loại, từ khóa và còn mượn được',
          { category_id: categoryId, q: 'snake', available_only: 1 },
          `${inCategory} AND ${bookHas('snake')} AND ${available}`,
        ],
      ],
    ],
    [
      'quản trị viên',
      admin,
      'book.php',
      [
        ...common,
        ['còn sách', { status: 'available' }, available],
        ['hết sách', { status: 'out_of_stock' }, `NOT (${available})`],
        ['còn sách và hết sách', { status: 'available,out_of_stock' }, 'TRUE'],
        [
          'thể loại, từ khóa và hết sách',
          { category_id: categoryId, q: 'snake', status: 'out_of_stock' },
          `${inCategory} AND ${bookHas('snake')} AND NOT (${available})`,
        ],
      ],
    ],
  ];
  for (const [who, client, path, cases] of suites) {
    for (const [label, query, where] of cases) {
      const expected = rows(`
        SELECT b.id, b.isbn, b.name, b.author, b.publisher, b.publish_year, b.shelf,
          c.name, b.quantity, b.quantity - ${BORROWED}
        FROM books b JOIN categories c ON c.id = b.category_id
        WHERE ${where} ORDER BY b.id DESC`);
      const { items, total, last } = await readAll(client, path, query);
      const actual = items.map((b) =>
        asRow([b.id, b.isbn, b.name, b.author, b.publisher, b.publish_year, b.shelf,
          b.category_name, b.quantity, b.available_count]),
      );
      t.check(
        `${who} tìm sách: ${label} (${expected.length} kết quả)`,
        last.status === 200 && total === expected.length && same(actual, expected),
        { status: last.status, tổng: total, nhận: actual.slice(0, 2), mong_đợi: expected.slice(0, 2) },
      );
    }
    const r = await client.get(`${path}?category_id=${encodeURIComponent('1 OR 1=1')}`);
    t.check(`${who} tìm sách: mã thể loại không phải số bị từ chối`, r.status === 422, r);
  }
}

async function checkBookDetail(t, guest, { partlyLent, soldOut }) {
  let r = await guest.get(`opac.php?id=${partlyLent}`);
  const book = r.data?.book;
  t.check(
    'khách xem được chi tiết sách với số còn lại đúng (3 cuốn, đang mượn 2)',
    r.status === 200 &&
      book?.name === 'Giảm 50% chi phí' &&
      book.isbn === '9990000000017' &&
      book.description === 'Mô tả thử' &&
      book.quantity === 3 &&
      book.available_count === 1,
    book ?? r,
  );
  r = await guest.get(`opac.php?id=${soldOut}`);
  t.check(
    'sách đã hết báo ngày dự kiến có lại là hạn trả sớm nhất của phiếu chưa trả',
    r.data?.book?.available_count === 0 && r.data.book.expected_return_date === dateFromToday(-26),
    r.data?.book ?? r,
  );
  r = await guest.get('opac.php?id=999999');
  t.check('chi tiết sách không tồn tại trả về 404', r.status === 404, r);
}

async function checkPaging(t, guest, admin) {
  for (const [label, client, path, table] of [
    ['tra cứu sách', guest, 'opac.php', 'books'],
    ['quản lý sách', admin, 'book.php', 'books'],
    ['quản lý người dùng', admin, 'user.php', 'users'],
  ]) {
    const ids = rows(`SELECT id FROM ${table} ORDER BY id DESC`).map(([id]) => Number(id));
    for (const perPage of [10, 20]) {
      const { items, total, pages } = await readAll(client, path, {}, perPage);
      t.check(
        `${label}: ${perPage} dòng mỗi trang, đủ bản ghi và không trùng giữa các trang`,
        total === ids.length &&
          pages === Math.ceil(ids.length / perPage) &&
          same(items.map((item) => item.id), ids),
        { tổng: total, trang: pages, số_dòng: items.length, mong_đợi: ids.length },
      );
    }
    const first = await client.get(path);
    const rejected = [];
    for (const perPage of [0, 5, 15, 100]) {
      rejected.push((await client.get(`${path}?per_page=${perPage}`)).status);
    }
    t.check(
      `${label}: mặc định 10 dòng, chỉ nhận 10 hoặc 20 dòng mỗi trang`,
      first.data?.items?.length === 10 && rejected.every((status) => status === 422),
      { mặc_định: first.data?.items?.length, mã_lỗi: rejected },
    );
  }
}

async function checkUserSearch(t, admin) {
  const [[userId, email, code]] = rows(
    'SELECT id, email, user_code FROM users WHERE user_code IS NOT NULL ORDER BY id LIMIT 1',
  );
  rows(`UPDATE users SET description = 'Đạt 100% chuyên_cần' WHERE id = ${userId};
    UPDATE users SET description = 'Đạt 100 điểm chuyên cần' WHERE id = ${userId} + 1`);
  const keyword = (label, q) => [`từ khóa ${label}`, { q }, userHas(q)];
  const cases = [
    ['giáo viên', { type: 1 }, 'u.type = 1'],
    ['sinh viên', { type: 2 }, 'u.type = 2'],
    ['chưa kích hoạt', { status: 0 }, 'u.status = 0'],
    ['hoạt động', { status: 1 }, 'u.status = 1'],
    ['bị khóa', { status: 2 }, 'u.status = 2'],
    ['có yêu cầu reset', { reset_requested: 1 }, 'u.reset_requested = 1'],
    keyword('là tên', 'Nguyễn'),
    keyword('là email', email),
    keyword('là mã', code),
    keyword('là mô tả, có ký tự %', '100% chuyên'),
    keyword('có ký tự _', '_'),
    keyword('kiểu SQL injection', "' OR '1'='1"),
    [
      'loại, trạng thái, yêu cầu reset và từ khóa',
      { type: 1, status: 1, reset_requested: 1, q: 'GV' },
      `u.type = 1 AND u.status = 1 AND u.reset_requested = 1 AND ${userHas('GV')}`,
    ],
  ];
  for (const [label, query, where] of cases) {
    const expected = rows(`
      SELECT u.id, u.user_code, u.name, u.email, u.type, u.status, u.reset_requested
      FROM users u WHERE ${where} ORDER BY u.id DESC`);
    const { items, total, last } = await readAll(admin, 'user.php', query);
    const actual = items.map((u) =>
      asRow([u.id, u.user_code, u.name, u.email, u.type, u.status, u.reset_requested]),
    );
    t.check(
      `tìm người dùng: ${label} (${expected.length} kết quả)`,
      last.status === 200 && total === expected.length && same(actual, expected),
      { status: last.status, tổng: total, nhận: actual.slice(0, 2), mong_đợi: expected.slice(0, 2) },
    );
  }

  const { items } = await readAll(admin, 'user.php');
  t.check(
    'danh sách người dùng không lộ mật khẩu hay token kích hoạt',
    items.length > 0 && items.every((u) => !('password' in u) && !('activation_token' in u)),
  );
}

async function checkHistory(t, admin, { partlyLent, soldOut, readerId }) {
  const [[code, readerName, readerEmail]] = rows(
    `SELECT user_code, name, email FROM users WHERE id = ${readerId}`,
  );
  const from = dateFromToday(-45);
  const to = dateFromToday(-10);
  const bookIs = (q) => contains(q, 'b.name', 'b.isbn');
  const readerIs = (q) => contains(q, 'u.user_code', 'u.name');
  const cases = [
    ['mặc định 12 tháng gần nhất', {}, LAST_12_MONTHS],
    ['trong khoảng ngày', { from_date: from, to_date: to }, `bt.borrowed_date BETWEEN '${from}' AND '${to}'`],
    ['theo tên sách', { book: 'Lập trình PHP' }, `${LAST_12_MONTHS} AND ${bookIs('Lập trình PHP')}`],
    ['theo ISBN', { book: '9990000000017' }, `${LAST_12_MONTHS} AND ${bookIs('9990000000017')}`],
    ['tên sách có ký tự _', { book: 'snake_case' }, `${LAST_12_MONTHS} AND ${bookIs('snake_case')}`],
    ['theo mã bạn đọc', { reader: code }, `${LAST_12_MONTHS} AND ${readerIs(code)}`],
    [
      'theo tên bạn đọc, sách và khoảng ngày',
      { reader: readerName, book: 'snake', from_date: from, to_date: to },
      `${readerIs(readerName)} AND ${bookIs('snake')} AND bt.borrowed_date BETWEEN '${from}' AND '${to}'`,
    ],
    ['không có kết quả', { reader: readerEmail }, `${LAST_12_MONTHS} AND ${readerIs(readerEmail)}`],
  ];
  const totals = `COUNT(*), SUM(bt.${OPEN}), SUM(COALESCE(${LATE}, 0)), MAX(bt.borrowed_date)`;
  const modes = [
    ['sách', 'book', 'b.id, b.name, c.name', (i) => [i.book_id, i.book_name, i.category_name]],
    ['bạn đọc', 'user', 'u.id, u.user_code, u.name, u.type', (i) => [i.user_id, i.user_code, i.user_name, i.user_type]],
  ];
  const source = `FROM book_transactions bt
    JOIN books b ON b.id = bt.book_id
    JOIN categories c ON c.id = b.category_id
    JOIN users u ON u.id = bt.user_id`;

  for (const [who, mode, columns, identity] of modes) {
    for (const [label, query, where] of cases) {
      const expected = rows(`SELECT ${columns}, ${totals} ${source} WHERE ${where} GROUP BY ${columns}`);
      const { items, total, last } = await readAll(admin, 'ledger_history.php', { ...query, mode });
      const actual = items.map((i) =>
        asRow([...identity(i), i.borrow_count, i.borrowing_count, i.late_return_count, i.last_borrowed_date]),
      );
      t.check(
        `lịch sử theo ${who}: ${label} (${expected.length} dòng, đúng số lượt)`,
        last.status === 200 && total === expected.length && sameSet(actual, expected),
        { status: last.status, tổng: total, nhận: actual.slice(0, 2), mong_đợi: expected.slice(0, 2) },
      );
    }
  }

  let r = await admin.get('ledger_history.php');
  t.equal('lịch sử mặc định hiển thị theo sách', r.data?.mode, 'book');
  const { items: byBook } = await readAll(admin, 'ledger_history.php');
  t.check(
    'lịch sử theo sách xếp số lượt mượn giảm dần',
    byBook.length > 20 && isSorted(byBook.map((i) => i.borrow_count), descending),
  );
  r = await admin.get(`ledger_history.php?from_date=${to}&to_date=${from}`);
  t.check('lịch sử từ chối khoảng ngày ngược', r.status === 422, r);

  for (const [label, key, id, other, otherName] of [
    ['sách', 'book_id', soldOut, 'u.name', (i) => i.user_name],
    ['sách còn cuốn', 'book_id', partlyLent, 'u.name', (i) => i.user_name],
    ['bạn đọc', 'user_id', readerId, 'b.name', (i) => i.book_name],
  ]) {
    for (const [range, query, where] of cases.slice(0, 2)) {
      const target = `bt.${key} = ${id} AND ${where}`;
      const expected = rows(`
        SELECT bt.id, ${other}, bt.borrowed_date, bt.return_plan_date, bt.return_actual_date,
          bt.renew_count, ${STATUS} ${source} WHERE ${target}`);
      const { items, total, last } = await readAll(admin, 'ledger_history.php', { ...query, [key]: id }, 10);
      const actual = items.map((i) =>
        asRow([i.id, otherName(i), i.borrowed_date, i.return_plan_date, i.return_actual_date,
          i.renew_count, i.status_label]),
      );
      t.check(
        `chi tiết lịch sử của ${label}, ${range}: đúng phiếu và tình trạng (${expected.length} phiếu)`,
        expected.length > 0 &&
          last.status === 200 &&
          total === expected.length &&
          sameSet(actual, expected),
        { status: last.status, nhận: actual, mong_đợi: expected },
      );
    }
  }
  for (const key of ['book_id', 'user_id']) {
    r = await admin.get(`ledger_history.php?${key}=999999`);
    t.check(`chi tiết lịch sử với ${key} không tồn tại trả về 404`, r.status === 404, r);
  }
}

async function checkDashboard(t, admin) {
  const count = (where) =>
    number(`SELECT COUNT(*) FROM book_transactions WHERE ${OPEN} AND ${where}`);
  const { data } = await admin.get('dashboard.php');
  const expected = {
    book_titles: number('SELECT COUNT(*) FROM books'),
    book_copies: number('SELECT SUM(quantity) FROM books'),
    borrowing_count: count('TRUE'),
    overdue_count: count('return_plan_date < CURDATE()'),
    due_soon_count: count('return_plan_date BETWEEN CURDATE() AND CURDATE() + INTERVAL 3 DAY'),
  };
  for (const [label, key] of [
    ['số đầu sách', 'book_titles'],
    ['tổng số cuốn', 'book_copies'],
    ['số cuốn đang được mượn', 'borrowing_count'],
    ['số phiếu quá hạn', 'overdue_count'],
    ['số phiếu đến hạn trong 3 ngày tới', 'due_soon_count'],
  ]) {
    t.equal(`bảng điều khiển: ${label}`, data?.kpis?.[key], expected[key]);
  }

  const overdue = rows(`
    SELECT bt.id, u.name, b.name, bt.return_plan_date, DATEDIFF(CURDATE(), bt.return_plan_date)
    FROM book_transactions bt
    JOIN books b ON b.id = bt.book_id
    JOIN users u ON u.id = bt.user_id
    WHERE bt.${OPEN} AND bt.return_plan_date < CURDATE()
    ORDER BY bt.return_plan_date`);
  const top = (data?.top_overdue ?? []).map((i) =>
    asRow([i.id, i.user_name, i.book_name, i.return_plan_date, i.overdue_days]),
  );
  t.check(
    'bảng điều khiển: 5 phiếu quá hạn lâu nhất, lâu nhất trước',
    top.length === 5 &&
      new Set(top.map(([id]) => id)).size === 5 &&
      top.every((row) => overdue.some((candidate) => same(candidate, row))) &&
      same(top.map((row) => row[3]), overdue.slice(0, 5).map((row) => row[3])),
    { nhận: top, mong_đợi: overdue.slice(0, 5) },
  );
}

async function checkMyBooks(t, environment, { readerId, readerEmail, otherId }) {
  const reader = await loginAs(environment, readerEmail, USER_PASSWORD);
  let r = await reader.get('my_books.php');
  const [[maxBooks, renewDays, maxRenew]] = rows(
    'SELECT max_books, renew_days, max_renew FROM loan_rules WHERE user_type = 2',
  );
  const mine = (where) => number(`SELECT COUNT(*) FROM book_transactions WHERE user_id = ${readerId} AND ${where}`);
  const { summary, active_loans: active = [] } = r.data ?? {};
  t.check(
    'sách của tôi: số đang mượn, tối đa và quá hạn đúng',
    summary?.borrowing_count === mine(OPEN) &&
      summary.max_books === Number(maxBooks) &&
      summary.overdue_count === mine(`${OPEN} AND return_plan_date < CURDATE()`),
    summary ?? r,
  );

  const canRenew = `(bt.return_plan_date >= CURDATE() AND bt.renew_count < ${maxRenew})`;
  const expected = rows(`
    SELECT bt.id, b.name, bt.borrowed_date, bt.return_plan_date, bt.renew_count,
      GREATEST(0, DATEDIFF(CURDATE(), bt.return_plan_date)), ${canRenew},
      IF(${canRenew}, bt.return_plan_date + INTERVAL ${renewDays} DAY, NULL)
    FROM book_transactions bt JOIN books b ON b.id = bt.book_id
    WHERE bt.user_id = ${readerId} AND bt.${OPEN}`);
  const actual = active.map((i) =>
    asRow([i.id, i.book_name, i.borrowed_date, i.return_plan_date, i.renew_count, i.days_diff,
      Number(i.can_renew), i.new_return_plan_date]),
  );
  t.check(
    'sách của tôi: chỉ gồm phiếu chưa trả của mình, đúng số ngày quá hạn và quyền gia hạn',
    sameSet(actual, expected),
    { nhận: actual, mong_đợi: expected },
  );
  t.check(
    'sách của tôi: phiếu chưa trả xếp hạn trả tăng dần',
    active.length > 1 && isSorted(active.map((i) => i.return_plan_date), ascending),
    active.map((i) => i.return_plan_date),
  );

  const returned = rows(`
    SELECT bt.id, b.name, bt.borrowed_date, bt.return_plan_date, bt.return_actual_date, ${STATUS}
    FROM book_transactions bt JOIN books b ON b.id = bt.book_id
    WHERE bt.user_id = ${readerId} AND bt.return_actual_date IS NOT NULL`);
  const history = [];
  for (let page = 1; page <= Math.ceil(returned.length / 10); page++) {
    r = await reader.get(`my_books.php?history_page=${page}`);
    history.push(...(r.data?.returned_history?.items ?? []));
  }
  const historyRows = history.map((i) =>
    asRow([i.id, i.book_name, i.borrowed_date, i.return_plan_date, i.return_actual_date, i.status_label]),
  );
  t.check(
    'sách của tôi: lịch sử đã trả phân trang 10, đủ phiếu, đúng hạn hay trả muộn, mới trả trước',
    returned.length > 10 &&
      r.data?.returned_history?.pagination?.total === returned.length &&
      r.data.returned_history.pagination.per_page === 10 &&
      sameSet(historyRows, returned) &&
      isSorted(history.map((i) => i.return_actual_date), descending),
    { nhận: historyRows, mong_đợi: returned },
  );

  const renew = (id) => reader.post('my_books.php?action=renew', { id });
  const loanOf = (id) =>
    rows(`SELECT return_plan_date, renew_count FROM book_transactions WHERE id = ${id}`)[0];
  const dueToday = number(`
    SELECT id FROM book_transactions
    WHERE user_id = ${readerId} AND ${OPEN} AND return_plan_date = CURDATE() AND renew_count = 0 LIMIT 1`);
  r = await renew(dueToday);
  t.check(
    'bạn đọc tự gia hạn được phiếu đến hạn hôm nay thêm 7 ngày',
    r.status === 200 && same(loanOf(dueToday), [dateFromToday(7), '1']),
    { status: r.status, phiếu: loanOf(dueToday) },
  );
  const othersLoan = number(`
    SELECT id FROM book_transactions
    WHERE user_id <> ${readerId} AND ${OPEN} AND return_plan_date >= CURDATE() AND renew_count = 0
    ORDER BY id LIMIT 1`);
  const before = loanOf(othersLoan);
  r = await renew(othersLoan);
  t.check(
    'bạn đọc không gia hạn được phiếu của người khác',
    r.status >= 400 && same(loanOf(othersLoan), before),
    r,
  );

  // Bạn đọc chưa từng mượn: danh sách rỗng chứ không lỗi.
  rows(`DELETE FROM book_transactions WHERE user_id = ${otherId}`);
  const newcomer = await loginAs(
    environment,
    scalar(`SELECT email FROM users WHERE id = ${otherId}`),
    USER_PASSWORD,
  );
  r = await newcomer.get('my_books.php');
  t.check(
    'bạn đọc chưa mượn sách nào nhận danh sách rỗng',
    r.status === 200 &&
      r.data.active_loans.length === 0 &&
      r.data.returned_history.items.length === 0 &&
      r.data.summary.nearest_due_date === null,
    r,
  );
}
