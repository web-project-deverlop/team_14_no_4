import { ApiClient, loginAdmin, loginAs } from '../lib/api_client.mjs';
import { dateFromToday, number, quote, raceAgainstLock, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Quản trị bạn đọc: thêm và sửa';

const CREATED = 'Bạn đã đăng ký thành công người dùng.';
const UPDATED = 'Bạn đã cập nhật thành công người dùng.';
const DUPLICATE_CODE = 'ID đã tồn tại.';
const DUPLICATE_EMAIL = 'Email đã được đăng ký.';
const PASSWORD = 'Matkhau12';
const MISSING_ID = 999999;

const countUsers = () => number('SELECT COUNT(*) FROM users');
/** Các cột nhập từ biểu mẫu: "loại|họ tên|mã|email|mô tả|ảnh". */
const stored = (id) =>
  scalar(`
    SELECT CONCAT_WS('|', type, name, IFNULL(user_code, 'NULL'), email, IFNULL(description, 'NULL'), avatar)
    FROM users WHERE id = ${id}`);
const expectedRow = (data, avatar) =>
  [data.type, data.name, data.user_code, data.email, data.description, avatar].join('|');
const passwordHash = (id) => scalar(`SELECT password FROM users WHERE id = ${id}`);
/** Dấu vết mọi cột của các tài khoản khác. */
const checksum = (exceptId = 0) =>
  scalar(`
    SELECT SUM(CRC32(CONCAT_WS('|', id, type, name, IFNULL(user_code, 'NULL'), avatar,
      IFNULL(description, 'NULL'), email, password, status, activation_token, reset_requested)))
    FROM users WHERE id <> ${exceptId}`);

/** Email hợp lệ dài đúng `length` ký tự (phần trước @ tối đa 64 ký tự). */
const emailOfLength = (length) => `${'a'.repeat(60)}@${'b'.repeat(length - 66)}.test`;

export async function run({ t, environment }) {
  const admin = await loginAdmin(environment);
  const account = await checkCreate({ t, environment, admin });
  await checkInvalidInput({ t, environment, admin, ...account });
  await checkEdit({ t, environment, admin, ...account });
  await checkSelfRegistered({ t, environment, admin });
  await checkConcurrentSave({ t, environment, admin, ...account });
  await checkTypeChange({ t, admin });
  await checkMissing({ t, admin });
}

async function checkCreate({ t, environment, admin }) {
  // Độ dài đúng bằng giới hạn, toàn chữ có dấu để phát hiện đếm byte thay vì đếm ký tự.
  const data = {
    name: 'ộ'.repeat(100),
    type: 2,
    user_code: 'Abcde12345',
    email: emailOfLength(100),
    password: `a1${'x'.repeat(30)}`,
    description: 'ữ'.repeat(1000),
  };
  const before = checksum();
  let r = await admin.post('user.php?action=validate', { ...data, avatar_pending: true });
  t.check(
    'bước xác nhận dữ liệu ở giá trị biên hợp lệ và chưa lưu gì',
    r.status === 200 && checksum() === before,
    r,
  );
  t.check('bước xác nhận không trả lại mật khẩu', !JSON.stringify(r).includes(data.password), r.data);

  const avatar = await admin.upload('avatar');
  r = await admin.post('user.php', { ...data, avatar });
  const id = number(`SELECT id FROM users WHERE email = ${quote(data.email)}`);
  if (!id) throw new Error(`Không tạo được bạn đọc: HTTP ${r.status} ${r.message}`);
  t.check(
    'tạo được bạn đọc ở giá trị biên (họ tên 100, mã 10, email 100, mật khẩu 32, mô tả 1000 ký tự)',
    r.status === 201 && r.message === CREATED && stored(id) === expectedRow(data, avatar),
    r,
  );
  t.equal('thêm bạn đọc không đổi tài khoản khác', checksum(id), before);
  t.equal(
    'tài khoản do quản trị viên tạo hoạt động ngay, không có mã kích hoạt',
    rows(`SELECT status, activation_token, token_expired, reset_requested FROM users WHERE id = ${id}`)[0].join('|'),
    '1||NULL|0',
  );
  t.check('mật khẩu ban đầu được lưu dạng băm', /^\$2y\$/.test(passwordHash(id)));
  t.equal('tạo bạn đọc không gửi thư nào', environment.mailsTo(data.email).length, 0);
  r = await new ApiClient(environment).login(data.email, data.password);
  t.check('bạn đọc mới đăng nhập được ngay', r.status === 200 && r.data?.role === 'user', r);

  // Biên dưới của mật khẩu và phân loại còn lại.
  const shortest = { ...data, type: 1, user_code: '1', email: 'ngan@example.test', password: 'abcdefg1' };
  r = await admin.post('user.php', { ...shortest, avatar: await admin.upload('avatar') });
  t.check('tạo được giáo viên với mã 1 ký tự và mật khẩu 8 ký tự', r.status === 201 && r.data?.type === 1, r);
  return { id, data };
}

async function checkInvalidInput({ t, environment, admin, id }) {
  const [[takenCode, takenEmail]] = rows(
    `SELECT user_code, email FROM users WHERE user_code IS NOT NULL AND id <> ${id} ORDER BY id LIMIT 1`,
  );
  const badCode = 'Chỉ nhập không quá 10 ký tự chữ hoặc số tiếng Anh.';
  const badEmail = 'Email không đúng định dạng.';
  const badLength = 'Mật khẩu từ 8 đến 32 ký tự.';
  const badMix = 'Mật khẩu phải có cả chữ và số.';
  const cases = [
    ['họ tên để trống', 'name', '', 'Hãy nhập họ và tên.'],
    ['họ tên toàn khoảng trắng', 'name', '   ', 'Hãy nhập họ và tên.'],
    ['họ tên dài 101 ký tự', 'name', 'a'.repeat(101), 'Không nhập quá 100 ký tự.'],
    ['chưa chọn phân loại', 'type', '', 'Hãy chọn phân loại.'],
    ['phân loại 0', 'type', 0, 'Hãy chọn phân loại.'],
    ['phân loại 3', 'type', 3, 'Hãy chọn phân loại.'],
    ['mã để trống', 'user_code', '', 'Hãy nhập ID.'],
    ['mã dài 11 ký tự', 'user_code', 'A'.repeat(11), badCode],
    ['mã có dấu tiếng Việt', 'user_code', 'ĐT01', badCode],
    ['mã có ký tự đặc biệt', 'user_code', 'SV-01', badCode],
    ['mã có khoảng trắng ở giữa', 'user_code', 'SV 01', badCode],
    ['mã trùng', 'user_code', takenCode, DUPLICATE_CODE],
    ['email để trống', 'email', '', 'Hãy nhập email.'],
    ['email dài 101 ký tự', 'email', emailOfLength(101), 'Không nhập quá 100 ký tự.'],
    ['email thiếu @', 'email', 'abc.example.test', badEmail],
    ['email thiếu tên miền', 'email', 'abc@', badEmail],
    ['email có khoảng trắng', 'email', 'a b@example.test', badEmail],
    ['email trùng', 'email', takenEmail, DUPLICATE_EMAIL],
    ['email trùng nhưng khác chữ hoa', 'email', takenEmail.toUpperCase(), DUPLICATE_EMAIL],
    ['mật khẩu 7 ký tự', 'password', 'abcdef1', badLength],
    ['mật khẩu 33 ký tự', 'password', `a1${'x'.repeat(31)}`, badLength],
    ['mật khẩu không có số', 'password', 'abcdefgh', badMix],
    ['mật khẩu không có chữ', 'password', '12345678', badMix],
    ['mô tả để trống', 'description', '', 'Hãy nhập mô tả chi tiết.'],
    ['mô tả toàn khoảng trắng', 'description', ' \n ', 'Hãy nhập mô tả chi tiết.'],
    ['mô tả dài 1001 ký tự', 'description', 'a'.repeat(1001), 'Không nhập quá 1000 ký tự.'],
  ];
  const valid = {
    name: 'Tên mới',
    type: 1,
    user_code: 'MOI1',
    email: 'moi1@example.test',
    password: PASSWORD,
    description: 'Mô tả mới',
  };
  const validateCreate = (body) => admin.post('user.php?action=validate', body);
  const create = (body) => admin.post('user.php', body);
  const isOnlyError = (r, field, message) =>
    r.status === 422 && r.errors?.[field] === message && Object.keys(r.errors).length === 1;
  const before = checksum();
  const count = countUsers();

  const leftovers = [];
  for (const [label, field, value, message] of cases) {
    const body = { ...valid, [field]: value };
    const avatar = await admin.upload('avatar');
    const responses = [
      await validateCreate({ ...body, avatar_pending: true }),
      await create({ ...body, avatar }),
      await admin.post(`user.php?action=validate&id=${id}`, body),
      await admin.put(`user.php?id=${id}`, body),
    ];
    if (environment.uploadExists('avatar', avatar)) leftovers.push(label);
    const wrong = responses.find((r) => !isOnlyError(r, field, message));
    t.check(`${label} bị từ chối khi đăng ký và khi sửa (cả xác nhận và lưu)`, !wrong, wrong);
  }
  t.equal('đăng ký bị từ chối thì không giữ lại ảnh vừa tải lên', leftovers.join(), '');

  // Hai trường chỉ bắt buộc khi đăng ký.
  for (const [label, field, body, message] of [
    ['mật khẩu để trống', 'password', { ...valid, password: '' }, 'Hãy nhập mật khẩu ban đầu.'],
    ['chưa chọn avatar', 'avatar', valid, 'Hãy chọn avatar.'],
  ]) {
    const extra = field === 'avatar' ? { avatar: '' } : null;
    const responses = [
      await validateCreate({ ...body, ...(extra ?? { avatar_pending: true }) }),
      await create({ ...body, ...(extra ?? { avatar: await admin.upload('avatar') }) }),
    ];
    const wrong = responses.find((r) => !isOnlyError(r, field, message));
    t.check(`${label} bị từ chối khi đăng ký (cả xác nhận và lưu)`, !wrong, wrong);
  }

  const r = await create({ name: '', type: '', user_code: '', email: '', password: '', description: '', avatar: '' });
  t.equal(
    'để trống tất cả thì báo lỗi ở cả bảy trường',
    Object.keys(r.errors ?? {}).sort().join(),
    'avatar,description,email,name,password,type,user_code',
  );
  t.check(
    'các lần bị từ chối không thêm hay đổi tài khoản nào',
    checksum() === before && countUsers() === count,
    { trước: [before, count], sau: [checksum(), countUsers()] },
  );
}

async function checkEdit({ t, environment, admin, id, data }) {
  const avatar = scalar(`SELECT avatar FROM users WHERE id = ${id}`);
  const canLogin = async (email, password) =>
    (await new ApiClient(environment).login(email, password)).status === 200;

  let r = await admin.get(`user.php?id=${id}`);
  t.check(
    'màn sửa tải đúng dữ liệu đã lưu, không kèm mật khẩu',
    r.status === 200 &&
      expectedRow(r.data ?? {}, r.data?.avatar) === stored(id) &&
      !('password' in (r.data ?? {})),
    r,
  );

  // Giữ nguyên mã và email của chính tài khoản, để trống mật khẩu và ảnh.
  const kept = { ...data, name: 'Tên đã sửa', type: 1, description: 'Mô tả đã sửa', password: '', avatar: '' };
  const original = stored(id);
  const hash = passwordHash(id);
  const others = checksum(id);
  r = await admin.post(`user.php?action=validate&id=${id}`, kept);
  t.check(
    'bước xác nhận khi sửa nhận mã và email của chính tài khoản đó, chưa lưu gì',
    r.status === 200 && stored(id) === original,
    r,
  );
  r = await admin.put(`user.php?id=${id}`, kept);
  t.check(
    'sửa được bạn đọc; để trống avatar thì giữ ảnh cũ',
    r.status === 200 &&
      r.message === UPDATED &&
      stored(id) === expectedRow(kept, avatar) &&
      environment.uploadExists('avatar', avatar),
    r,
  );
  t.equal('để trống mật khẩu mới thì mật khẩu không đổi', passwordHash(id), hash);
  t.check('mật khẩu cũ vẫn đăng nhập được', await canLogin(data.email, data.password));

  const changed = { ...kept, user_code: 'MOI2', email: 'doi@example.test', password: 'Matkhaumoi9' };
  r = await admin.put(`user.php?id=${id}`, changed);
  t.check(
    'đổi được mã, email và mật khẩu',
    r.status === 200 && stored(id) === expectedRow(changed, avatar) && passwordHash(id) !== hash,
    r,
  );
  t.check('email và mật khẩu mới đăng nhập được', await canLogin(changed.email, changed.password));
  t.check('mật khẩu cũ không còn dùng được', !(await canLogin(changed.email, data.password)));
  t.check('email cũ không còn dùng được', !(await canLogin(data.email, changed.password)));
  t.equal('sửa bạn đọc không đổi tài khoản khác', checksum(id), others);
  t.equal('sửa bạn đọc không gửi thư nào', environment.mailsTo(changed.email).length, 0);
}

async function checkSelfRegistered({ t, environment, admin }) {
  const email = 'tudangky@example.test';
  const guest = new ApiClient(environment);
  await guest.refreshCsrf();
  let r = await guest.post('register.php', {
    email,
    password: PASSWORD,
    password_confirm: PASSWORD,
    name: 'Tự đăng ký',
    avatar: '',
  });
  if (r.status !== 201) throw new Error(`Không đăng ký được: HTTP ${r.status} ${r.message}`);
  rows(`UPDATE users SET status = 1, activation_token = '', token_expired = NULL WHERE email = ${quote(email)}`);
  const id = number(`SELECT id FROM users WHERE email = ${quote(email)}`);

  r = await admin.get(`user.php?id=${id}`);
  t.check('bạn đọc tự đăng ký chưa có mã trên màn sửa', r.status === 200 && r.data?.user_code === null, r);
  const data = { name: 'Tự đăng ký', type: 2, user_code: 'TDK01', email, description: 'Đã cấp mã' };
  r = await admin.put(`user.php?id=${id}`, { ...data, password: '', avatar: '' });
  t.check(
    'cấp được mã và phân loại cho bạn đọc tự đăng ký, không bắt buộc có ảnh',
    r.status === 200 && stored(id) === expectedRow(data, ''),
    r,
  );
  const reader = await loginAs(environment, email, PASSWORD);
  r = await reader.get('profile.php');
  t.check('bạn đọc thấy mã và phân loại vừa được cấp', r.data?.user_code === 'TDK01' && r.data?.type === 2, r.data);
}

async function checkConcurrentSave({ t, environment, admin, id }) {
  // Người khác lưu cùng mã hoặc email sau khi request này đã qua bước kiểm tra trùng.
  const insertOther = (code, email) => `
    INSERT INTO users (type, name, user_code, email, password, status)
    VALUES (1, 'Người lưu trước', ${quote(code)}, ${quote(email)}, 'x', 1)`;
  const data = { name: 'Người lưu sau', type: 2, password: PASSWORD, description: 'd' };

  for (const [index, [label, field, message]] of [
    ['mã', 'user_code', DUPLICATE_CODE],
    ['email', 'email', DUPLICATE_EMAIL],
  ].entries()) {
    for (const action of ['đăng ký', 'sửa']) {
      const key = `DUA${index}${action === 'sửa' ? 'S' : 'T'}`;
      const taken = { user_code: key, email: `${key.toLowerCase()}@example.test` };
      const body = {
        ...data,
        user_code: `${key}X`,
        email: `${key.toLowerCase()}x@example.test`,
        [field]: taken[field],
        avatar: await admin.upload('avatar'),
      };
      const before = stored(id);
      const [r] = await raceAgainstLock({
        lockSql: insertOther(taken.user_code, taken.email),
        requests: [
          () => (action === 'sửa' ? admin.put(`user.php?id=${id}`, body) : admin.post('user.php', body)),
        ],
      });
      t.check(
        `hai người lưu đồng thời cùng ${label}: người ${action} sau nhận lỗi trùng, không lưu gì`,
        r.status === 422 &&
          r.errors?.[field] === message &&
          Object.keys(r.errors).length === 1 &&
          number(`SELECT COUNT(*) FROM users WHERE ${field} = ${quote(taken[field])}`) === 1 &&
          stored(id) === before &&
          !environment.uploadExists('avatar', body.avatar),
        r,
      );
    }
  }
}

/** Đề chỉ xét số cuốn tối đa khi cho mượn, không cấm đổi phân loại khi đang mượn nhiều hơn. */
async function checkTypeChange({ t, admin }) {
  const max = number('SELECT max_books FROM loan_rules WHERE user_type = 2');
  const [[id, code, email]] = rows(
    'SELECT id, user_code, email FROM users WHERE type = 1 AND status = 1 AND user_code IS NOT NULL ORDER BY id LIMIT 1',
  );
  rows(`DELETE FROM book_transactions WHERE user_id = ${id}`);
  rows(`INSERT INTO books (category_id, name, author, quantity)
    SELECT (SELECT MIN(id) FROM categories), CONCAT('Đổi loại ', id), 'x', 9
    FROM users ORDER BY id LIMIT ${max + 2}`);
  const books = rows("SELECT id FROM books WHERE name LIKE 'Đổi loại %' ORDER BY id").map(([book]) => Number(book));
  const newBook = books.pop();
  rows(`INSERT INTO book_transactions
      (book_id, user_id, borrowed_date, return_plan_date, renew_count, lend_admin_id, description)
    VALUES ${books.map((book) => `(${book}, ${id}, CURDATE(), CURDATE() + INTERVAL 20 DAY, 0, 1, '')`).join()}`);
  const loans = () =>
    rows(`SELECT id, return_plan_date, return_actual_date FROM book_transactions WHERE user_id = ${id} ORDER BY id`).join(';');
  const before = loans();

  let r = await admin.put(`user.php?id=${id}`, {
    name: 'Thành sinh viên',
    type: 2,
    user_code: code,
    email,
    password: '',
    description: 'd',
    avatar: '',
  });
  t.check(
    `đổi giáo viên đang mượn ${max + 1} cuốn thành sinh viên được, phiếu mượn giữ nguyên`,
    r.status === 200 && scalar(`SELECT type FROM users WHERE id = ${id}`) === '2' && loans() === before,
    r,
  );
  const loan = { user_id: Number(id), book_id: newBook, return_plan_date: dateFromToday(1), description: '' };
  for (const [step, path] of [
    ['xác nhận', 'loan.php?action=validate'],
    ['lưu', 'loan.php'],
  ]) {
    r = await admin.post(path, loan);
    t.check(
      `sau khi thành sinh viên thì không mượn thêm được vì quá mức tối đa (${step})`,
      [409, 422].includes(r.status) &&
        r.errors?.user_id === `Bạn đọc đã mượn đủ ${max} cuốn.` &&
        loans() === before,
      r,
    );
  }
}

async function checkMissing({ t, admin }) {
  const data = {
    name: 'Không có',
    type: 1,
    user_code: 'KHONGCO',
    email: 'khongco@example.test',
    password: '',
    description: 'd',
    avatar: '',
  };
  const before = checksum();
  for (const [label, send] of [
    ['xem', () => admin.get(`user.php?id=${MISSING_ID}`)],
    ['xác nhận sửa', () => admin.post(`user.php?action=validate&id=${MISSING_ID}`, data)],
    ['sửa', () => admin.put(`user.php?id=${MISSING_ID}`, data)],
  ]) {
    const r = await send();
    t.check(`${label} người dùng không tồn tại trả về 404`, r.status === 404, r);
  }
  t.equal('sửa người dùng không tồn tại không lưu gì', checksum(), before);
}
