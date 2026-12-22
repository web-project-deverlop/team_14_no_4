import { ADMIN, ApiClient, loginAdmin } from '../lib/api_client.mjs';
import { dateFromToday, number, raceAgainstLock, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Lập phiếu mượn';

const DUPLICATE_BOOK = 'Bạn đọc đang mượn sách này.';

export async function run({ t, environment }) {
  const admin = new ApiClient(environment);
  let r = await admin.login(ADMIN.login, ADMIN.password);
  t.check('quản trị viên đăng nhập được', r.status === 200, r);

  // Một giáo viên và một sinh viên chưa mượn gì.
  const firstActive = (type) =>
    number(`SELECT id FROM users WHERE status = 1 AND type = ${type} ORDER BY id LIMIT 1`);
  const teacher = firstActive(1);
  const student = firstActive(2);
  rows(`
    DELETE FROM book_transactions
    WHERE return_actual_date IS NULL AND user_id IN (${teacher}, ${student})`);
  const [book, otherBook] = rows(`
    SELECT b.id FROM books b
    WHERE b.quantity > 1 + (
      SELECT COUNT(*) FROM book_transactions x
      WHERE x.book_id = b.id AND x.return_actual_date IS NULL)
    ORDER BY b.id LIMIT 2`).map(([id]) => Number(id));

  const loan = (userId, bookId, dueDate) => ({
    user_id: userId,
    book_id: bookId,
    return_plan_date: dueDate,
    description: '',
  });
  const validate = (body) => admin.post('loan.php?action=validate', body);
  const save = (body) => admin.post('loan.php', body);
  const steps = [
    ['xác nhận', validate],
    ['lưu', save],
  ];

  const invalidDueDates = [
    ['để trống', teacher, '', 'Hãy chọn hạn trả.'],
    ['null', teacher, null, 'Hãy chọn hạn trả.'],
    ['là hôm nay', teacher, dateFromToday(), 'Hạn trả phải sau ngày mượn.'],
    ['là hôm qua', teacher, dateFromToday(-1), 'Hạn trả phải sau ngày mượn.'],
    ['31 ngày với giáo viên', teacher, dateFromToday(31), 'Giáo viên được mượn tối đa 30 ngày.'],
    ['15 ngày với sinh viên', student, dateFromToday(15), 'Sinh viên được mượn tối đa 14 ngày.'],
  ];
  for (const [label, userId, dueDate, message] of invalidDueDates) {
    for (const [step, send] of steps) {
      r = await send(loan(userId, book, dueDate));
      t.check(
        `hạn trả ${label} bị từ chối khi ${step}`,
        r.status === 422 && r.errors?.return_plan_date === message,
        r,
      );
    }
  }

  r = await validate(loan(teacher, book, dateFromToday(30)));
  t.check('giáo viên mượn đúng 30 ngày: xác nhận được', r.status === 200, r);
  r = await save(loan(teacher, book, dateFromToday(30)));
  t.check('giáo viên mượn đúng 30 ngày: lưu được', r.status === 201, r);
  r = await save(loan(student, book, dateFromToday(1)));
  t.check('sinh viên mượn 1 ngày: lưu được', r.status === 201, r);

  for (const [step, send] of steps) {
    r = await send(loan(teacher, book, dateFromToday(5)));
    t.check(
      `mượn trùng đầu sách đang mượn bị từ chối khi ${step}`,
      [409, 422].includes(r.status) && Object.values(r.errors ?? {}).includes(DUPLICATE_BOOK),
      r,
    );
  }
  t.equal(
    'các lần bị từ chối không để lại phiếu thừa',
    number(`
      SELECT COUNT(*) FROM book_transactions
      WHERE user_id = ${teacher} AND return_actual_date IS NULL`),
    1,
  );

  // Hai máy chủ cùng lưu một phiếu: giữ khóa sách tới khi cả hai request cùng chờ.
  const secondAdmin = await loginAdmin(environment, 1);
  const samePayload = loan(teacher, otherBook, dateFromToday(5));
  const responses = await raceAgainstLock({
    lockSql: `SELECT id FROM books WHERE id = ${otherBook} FOR UPDATE`,
    requests: [admin, secondAdmin].map((client) => () => client.post('loan.php', samePayload)),
    waiters: 2,
  });
  t.check(
    'hai lần lưu đồng thời cùng bạn đọc và sách chỉ một lần thành công',
    responses.filter((response) => response.status === 201).length === 1,
    responses.map(({ status, message }) => ({ status, message })),
  );

  const email = scalar(`SELECT email FROM users WHERE id = ${teacher}`);
  r = await admin.get(`ledger.php?status=all&reader=${encodeURIComponent(email)}`);
  t.check('sổ mượn trả tìm được bạn đọc theo email', r.data?.pagination?.total > 0, r);
  r = await admin.get('ledger.php?status=all&reader=khongcoai');
  t.check('sổ mượn trả trả về rỗng khi không có bạn đọc khớp', r.data?.pagination?.total === 0, r);
  r = await admin.get('ledger_history.php');
  t.check('lịch sử mượn trả tải được', r.status === 200, r);

  // Ghi chú (tình trạng sách lúc mượn) hiện trong sổ mượn trả và chi tiết lịch sử.
  const note = 'sách còn mới tinh\n<b>rách bìa</b> & "ố" trang 5';
  const withNote = (description) => ({ ...loan(student, otherBook, dateFromToday(7)), description });
  for (const [step, send] of steps) {
    r = await send(withNote('ộ'.repeat(501)));
    t.check(
      `ghi chú 501 ký tự bị từ chối khi ${step}`,
      r.status === 422 && r.errors?.description === 'Không nhập quá 500 ký tự.',
      r,
    );
  }
  r = await validate(withNote('ộ'.repeat(500)));
  t.check('ghi chú đúng 500 ký tự: xác nhận được', r.status === 200, r);

  r = await save(withNote(note));
  t.check('phiếu có ghi chú nhiều dòng: lưu được', r.status === 201, r);
  const notedLoan = number(`
    SELECT id FROM book_transactions
    WHERE user_id = ${student} AND book_id = ${otherBook} AND return_actual_date IS NULL`);
  const studentEmail = encodeURIComponent(
    scalar(`SELECT email FROM users WHERE id = ${student}`),
  );
  const noteFrom = async (path) =>
    (await admin.get(path)).data?.items?.find((item) => item.id === notedLoan)?.description;
  const histories = [
    ['sách', `ledger_history.php?book_id=${otherBook}&per_page=20`],
    ['bạn đọc', `ledger_history.php?user_id=${student}&per_page=20`],
  ];
  t.equal(
    'sổ mượn trả giữ nguyên văn ghi chú',
    await noteFrom(`ledger.php?reader=${studentEmail}&per_page=20`),
    note,
  );
  for (const [label, path] of histories) {
    t.equal(`lịch sử theo ${label} giữ nguyên văn ghi chú`, await noteFrom(path), note);
  }

  r = await admin.post('ledger.php?action=return', { id: notedLoan });
  t.check('trả sách của phiếu có ghi chú thành công', r.status === 200, r);
  for (const [label, path] of histories) {
    t.equal(`lịch sử theo ${label} vẫn còn ghi chú sau khi trả sách`, await noteFrom(path), note);
  }

  // Giao diện xin 16 bạn đọc để biết có nhiều hơn 15 hay không.
  r = await admin.get('loan.php?action=readers&limit=16');
  t.equal('danh sách bạn đọc trả đủ 16 người khi limit=16', r.data?.items?.length, 16);
}
