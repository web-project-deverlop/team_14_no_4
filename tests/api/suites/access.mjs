import { ADMIN, ApiClient, loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { dateFromToday, number, quote, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Phân quyền và phiên đăng nhập';

const WRONG_LOGIN = 'Tài khoản hoặc mật khẩu không đúng.';
const LOCKED = 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.';
const NEW_PASSWORD = 'Matkhau12';

export async function run({ t, environment }) {
  await checkLogin({ t, environment });
  await checkSessions({ t, environment });
  await checkLock({ t, environment });
  await checkUserDelete({ t, environment });
  await checkProfile({ t, environment });
  await checkPermissions({ t, environment });
}

const column = (email, name) => scalar(`SELECT ${name} FROM users WHERE email = ${quote(email)}`);

/** Thêm thẳng vào CSDL một bạn đọc có mật khẩu USER_PASSWORD, trả về id. */
function addUser(email, { status = 1 } = {}) {
  rows(`
    INSERT INTO users (type, name, email, password, status)
    SELECT 2, 'Bạn đọc thử', ${quote(email)}, password, ${status} FROM users ORDER BY id LIMIT 1`);
  return number(`SELECT id FROM users WHERE email = ${quote(email)}`);
}

function addLoan(userId, { returned = false } = {}) {
  rows(`
    INSERT INTO book_transactions
      (book_id, user_id, borrowed_date, return_plan_date, return_actual_date, lend_admin_id)
    SELECT MIN(id), ${userId}, CURDATE() - INTERVAL 1 DAY, CURDATE() + INTERVAL 5 DAY,
      ${returned ? 'CURDATE()' : 'NULL'}, 1
    FROM books`);
  return number(`SELECT MAX(id) FROM book_transactions WHERE user_id = ${userId}`);
}

/** Dấu vết nội dung mọi bảng, để biết một request bị từ chối có lỡ ghi gì không. */
const snapshot = () =>
  JSON.stringify(
    rows('CHECKSUM TABLE admins, loan_rules, users, categories, books, book_transactions'),
  );

/** Gửi request với cookie và CSRF token tùy ý (ApiClient luôn tự gắn token đúng). */
async function send(environment, { cookie, csrf }, method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  if (csrf) headers['X-CSRF-Token'] = csrf;
  const response = await fetch(`${environment.servers[0]}/app/controller/${path}`, {
    method,
    headers,
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  const newCookie = response.headers.getSetCookie().at(-1)?.split(';')[0];
  return { ...(await response.json()), status: response.status, cookie: newCookie ?? cookie };
}

/** Mở một phiên (đăng nhập nếu có tài khoản) và trả về cookie cùng CSRF token của nó. */
async function openSession(environment, login, password) {
  const guest = await send(environment, {}, 'GET', 'auth.php?action=me');
  const session = { cookie: guest.cookie, csrf: guest.data.csrf_token };
  if (!login) return session;
  const r = await send(environment, session, 'POST', 'auth.php?action=login', { login, password });
  if (r.status !== 200) throw new Error(`Đăng nhập ${login} thất bại: HTTP ${r.status}`);
  return { cookie: r.cookie, csrf: r.data.csrf_token };
}

async function checkLogin({ t, environment }) {
  const client = new ApiClient(environment);
  let r;

  for (const [label, login, password, field, message] of [
    ['để trống người dùng', '', 'Admin@123', 'login', 'Hãy nhập login id'],
    ['người dùng 3 ký tự', 'abc', 'Admin@123', 'login', 'Hãy nhập login id tối thiểu 4 ký tự'],
    ['để trống mật khẩu', 'admin001', '', 'password', 'Hãy nhập password'],
    ['mật khẩu 5 ký tự', 'admin001', 'abcde', 'password', 'Hãy nhập mật khẩu tối thiểu 6 ký tự'],
  ]) {
    r = await client.login(login, password);
    t.check(`đăng nhập ${label} bị từ chối`, r.status === 422 && r.errors?.[field] === message, r);
  }

  addUser('chuakichhoat@example.test', { status: 0 });
  addUser('bikhoa@example.test', { status: 2 });
  addUser('hoatdong@example.test');
  const lockedAdmin = scalar('SELECT login_id FROM admins WHERE actived_flag = 0 LIMIT 1');
  const wrong = 'Saimatkhau1';
  for (const [label, login, password, message] of [
    ['bạn đọc sai mật khẩu', 'hoatdong@example.test', wrong, WRONG_LOGIN],
    ['quản trị viên sai mật khẩu', ADMIN.login, wrong, WRONG_LOGIN],
    ['tài khoản không tồn tại', 'khongco@example.test', USER_PASSWORD, WRONG_LOGIN],
    ['quản trị viên bị khóa', lockedAdmin, ADMIN.password, WRONG_LOGIN],
    [
      'bạn đọc chưa kích hoạt',
      'chuakichhoat@example.test',
      USER_PASSWORD,
      'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.',
    ],
    ['bạn đọc bị khóa', 'bikhoa@example.test', USER_PASSWORD, LOCKED],
    ['bạn đọc bị khóa mà sai mật khẩu', 'bikhoa@example.test', wrong, WRONG_LOGIN],
  ]) {
    r = await client.login(login, password);
    const session = await client.get('auth.php?action=me');
    t.check(
      `${label}: đúng thông báo và không được đăng nhập`,
      [401, 403].includes(r.status) &&
        r.errors?.login === message &&
        session.data?.authenticated === false,
      r,
    );
  }

  t.equal('chưa đăng nhập thì chưa có last_login', column('hoatdong@example.test', 'last_login'), 'NULL');
  r = await client.login('hoatdong@example.test', USER_PASSWORD);
  t.check(
    'bạn đọc đăng nhập bằng email được quyền user',
    r.status === 200 && r.data?.role === 'user' && r.data.account?.email === 'hoatdong@example.test',
    r,
  );
  t.equal(
    'đăng nhập thì ghi last_login',
    number(`
      SELECT last_login > NOW() - INTERVAL 1 MINUTE FROM users
      WHERE email = 'hoatdong@example.test'`),
    1,
  );

  // Bạn đọc có email trùng login_id của quản trị viên: bảng users phải được tìm trước.
  addUser(ADMIN.login);
  r = await client.login(ADMIN.login, ADMIN.password);
  t.check(
    'có trong bảng users thì không thử tiếp bảng admins',
    r.status === 401 && r.errors?.login === WRONG_LOGIN,
    r,
  );
  r = await client.login(ADMIN.login, USER_PASSWORD);
  t.check('có trong bảng users thì đăng nhập với quyền user', r.data?.role === 'user', r);
  rows(`DELETE FROM users WHERE email = ${quote(ADMIN.login)}`);
  r = await client.login(ADMIN.login, ADMIN.password);
  t.check(
    'không có trong bảng users thì đăng nhập với quyền admin',
    r.status === 200 && r.data?.role === 'admin' && r.data.account?.login_id === ADMIN.login,
    r,
  );
}

async function checkSessions({ t, environment }) {
  const email = 'phien@example.test';
  addUser(email);
  const me = (session) => send(environment, session, 'GET', 'auth.php?action=me');
  let r;

  const before = await openSession(environment);
  r = await send(environment, before, 'POST', 'auth.php?action=login', {
    login: email,
    password: USER_PASSWORD,
  });
  t.check(
    'đăng nhập thì đổi mã phiên, mã cũ không dùng được',
    r.status === 200 &&
      r.cookie !== before.cookie &&
      (await me(before)).data?.authenticated === false &&
      (await me({ cookie: r.cookie })).data?.authenticated === true,
    r,
  );

  const client = await loginAdmin(environment);
  await client.login(email, USER_PASSWORD);
  r = await client.get('category.php');
  t.check('đăng nhập bạn đọc trên cùng trình duyệt thì mất quyền quản trị', r.status === 403, r);
  await client.login(ADMIN.login, ADMIN.password);
  r = await client.get('my_books.php');
  t.check('đăng nhập quản trị trên cùng trình duyệt thì mất quyền bạn đọc', r.status === 403, r);
}

async function checkLock({ t, environment }) {
  const admin = await loginAdmin(environment);
  const email = 'khoa@example.test';
  const id = addUser(email);
  const act = (action, userId = id) => admin.post(`user.php?action=${action}&id=${userId}`);
  const refused = (response) => response.status >= 400 && response.status < 500;
  const updateName = (client, fullName) =>
    client.post('profile.php?action=update', { name: fullName, avatar: '' });
  let r;

  const reader = await loginAs(environment, email, USER_PASSWORD);
  const writer = await loginAs(environment, email, USER_PASSWORD);
  r = await act('unlock');
  t.check('không mở khóa được tài khoản đang hoạt động', refused(r), r);
  r = await act('lock');
  t.check('khóa được tài khoản', r.status === 200 && column(email, 'status') === '2', r);
  r = await act('lock');
  t.check('không khóa lần hai', refused(r) && column(email, 'status') === '2', r);

  r = await reader.get('my_books.php');
  t.check('bị khóa thì phiên đang mở bị hủy ở request kế tiếp', r.status === 401, r);
  r = await updateName(writer, 'Tên sau khi khóa');
  t.check(
    'bị khóa thì phiên đang mở không ghi được gì',
    r.status === 401 && column(email, 'name') === 'Bạn đọc thử',
    r,
  );
  r = await new ApiClient(environment).login(email, USER_PASSWORD);
  t.check('bị khóa thì không đăng nhập lại được', r.status === 403 && r.errors?.login === LOCKED, r);

  r = await act('unlock');
  t.check('mở khóa được tài khoản', r.status === 200 && column(email, 'status') === '1', r);
  r = await reader.get('my_books.php');
  t.check('mở khóa rồi thì phiên đã hủy vẫn phải đăng nhập lại', r.status === 401, r);
  r = await reader.login(email, USER_PASSWORD);
  t.check('mở khóa rồi thì đăng nhập lại được', r.status === 200, r);

  const inactive = addUser('khoa0@example.test', { status: 0 });
  for (const action of ['lock', 'unlock']) {
    r = await act(action, inactive);
    t.check(
      `tài khoản chưa kích hoạt không ${action === 'lock' ? 'khóa' : 'mở khóa'} được`,
      refused(r) && column('khoa0@example.test', 'status') === '0',
      r,
    );
  }
}

async function checkUserDelete({ t, environment }) {
  const admin = await loginAdmin(environment);
  const remove = (id) => admin.delete(`user.php?id=${id}`);
  const exists = (id) => number(`SELECT COUNT(*) FROM users WHERE id = ${id}`) === 1;
  let r;

  const borrower = addUser('dangmuon@example.test');
  addLoan(borrower);
  r = await remove(borrower);
  t.check(
    'không xóa được người dùng đang mượn sách',
    r.status === 409 &&
      r.message === 'Người dùng đang mượn sách, không thể xóa. Hãy khóa tài khoản.' &&
      exists(borrower),
    r,
  );
  const pastBorrower = addUser('datra@example.test');
  addLoan(pastBorrower, { returned: true });
  r = await remove(pastBorrower);
  t.check(
    'không xóa được người dùng đã có lịch sử mượn',
    r.status === 409 && exists(pastBorrower),
    r,
  );

  const email = 'chuamuon@example.test';
  const avatar = await admin.upload('avatar');
  r = await admin.post('user.php', {
    name: 'Chưa Mượn',
    type: 2,
    user_code: 'XOA01',
    email,
    password: NEW_PASSWORD,
    description: 'd',
    avatar,
  });
  const id = r.data?.id;
  const reader = await loginAs(environment, email, NEW_PASSWORD);
  r = await remove(id);
  t.check(
    'xóa được người dùng chưa từng mượn, kèm tệp ảnh',
    r.status === 200 && !exists(id) && !environment.uploadExists('avatar', avatar),
    r,
  );
  r = await reader.get('my_books.php');
  t.check('người dùng đã bị xóa thì phiên đang mở bị hủy', r.status === 401, r);
}

async function checkProfile({ t, environment }) {
  const email = 'hoso@example.test';
  const id = addUser(email);
  const otherId = addUser('hosokhac@example.test');
  const client = await loginAs(environment, email, USER_PASSWORD);
  let r;

  r = await client.get(`profile.php?id=${otherId}`);
  t.check('hồ sơ chỉ trả về chính mình dù truyền id khác', r.data?.id === id, r);
  t.check(
    'hồ sơ không trả về mật khẩu và mã kích hoạt',
    r.data && !('password' in r.data) && !('activation_token' in r.data),
    r,
  );
  for (const [label, fullName, message] of [
    ['để trống', ' ', 'Hãy nhập họ và tên.'],
    ['101 ký tự', 'ộ'.repeat(101), 'Không nhập quá 100 ký tự.'],
  ]) {
    r = await client.post('profile.php?action=update', { name: fullName, avatar: '' });
    t.check(`họ tên ${label} bị từ chối`, r.status === 422 && r.errors?.name === message, r);
  }
  r = await client.post(`profile.php?action=update&id=${otherId}`, {
    id: otherId,
    name: 'Tên Mới',
    avatar: '',
    email: 'doi@example.test',
    type: 1,
    user_code: 'HACK01',
    status: 2,
  });
  t.check('cập nhật hồ sơ báo thành công', r.status === 200 && r.message === 'Đã cập nhật hồ sơ.', r);
  t.equal(
    'cập nhật hồ sơ chỉ đổi họ tên, không đổi email, phân loại, mã, trạng thái',
    rows(`SELECT name, email, type, user_code, status FROM users WHERE id = ${id}`)[0].join('|'),
    `Tên Mới|${email}|2|NULL|1`,
  );
  t.equal(
    'cập nhật hồ sơ không đụng tới người khác',
    column('hosokhac@example.test', 'name'),
    'Bạn đọc thử',
  );
  r = await client.get('auth.php?action=me');
  t.equal('tên mới hiện ngay ở phiên đang mở', r.data?.account?.name, 'Tên Mới');

  const passwords = (overrides) => ({
    current_password: USER_PASSWORD,
    new_password: NEW_PASSWORD,
    confirm_password: overrides.new_password ?? NEW_PASSWORD,
    ...overrides,
  });
  const changePassword = (overrides) =>
    client.post('profile.php?action=change_password', passwords(overrides));
  const hash = column(email, 'password');
  for (const [label, field, overrides, message] of [
    ['để trống mật khẩu hiện tại', 'current_password', { current_password: '' }, 'Hãy nhập mật khẩu hiện tại.'],
    ['sai mật khẩu hiện tại', 'current_password', { current_password: 'Saimatkhau1' }, 'Mật khẩu hiện tại không đúng.'],
    ['để trống mật khẩu mới', 'new_password', { new_password: '' }, 'Hãy nhập mật khẩu mới.'],
    ['mật khẩu mới 7 ký tự', 'new_password', { new_password: 'abcdef1' }, 'Mật khẩu từ 8 đến 32 ký tự.'],
    ['mật khẩu mới 33 ký tự', 'new_password', { new_password: `${'a'.repeat(32)}1` }, 'Mật khẩu từ 8 đến 32 ký tự.'],
    ['mật khẩu mới chỉ có chữ', 'new_password', { new_password: 'abcdefgh' }, 'Mật khẩu phải có cả chữ và số.'],
    ['mật khẩu mới chỉ có số', 'new_password', { new_password: '12345678' }, 'Mật khẩu phải có cả chữ và số.'],
    ['mật khẩu mới trùng mật khẩu cũ', 'new_password', { new_password: USER_PASSWORD }, 'Mật khẩu mới phải khác mật khẩu hiện tại.'],
    ['không nhập lại mật khẩu mới', 'confirm_password', { confirm_password: '' }, 'Hãy nhập lại mật khẩu mới.'],
    ['nhập lại mật khẩu mới không khớp', 'confirm_password', { confirm_password: 'Matkhau13' }, 'Mật khẩu nhập lại không khớp.'],
  ]) {
    r = await changePassword(overrides);
    t.check(
      `đổi mật khẩu: ${label} bị từ chối`,
      r.status === 422 && r.errors?.[field] === message,
      r,
    );
  }
  t.equal('các lần bị từ chối không đổi mật khẩu', column(email, 'password'), hash);

  const before = await openSession(environment, email, USER_PASSWORD);
  r = await send(environment, before, 'POST', 'profile.php?action=change_password', passwords({}));
  t.check('đổi mật khẩu thành công', r.status === 200 && r.message === 'Đã đổi mật khẩu.', r);
  const me = (cookie) => send(environment, { cookie }, 'GET', 'auth.php?action=me');
  t.check(
    'đổi mật khẩu thì đổi mã phiên và vẫn đang đăng nhập',
    r.cookie !== before.cookie &&
      (await me(before.cookie)).data?.authenticated === false &&
      (await me(r.cookie)).data?.authenticated === true,
  );
  r = await new ApiClient(environment).login(email, USER_PASSWORD);
  t.check('mật khẩu cũ không đăng nhập được nữa', r.status === 401, r);
  r = await new ApiClient(environment).login(email, NEW_PASSWORD);
  t.check('mật khẩu mới đăng nhập được', r.status === 200, r);
}

async function checkPermissions({ t, environment }) {
  const admin = await loginAdmin(environment);
  const guest = new ApiClient(environment);
  await guest.refreshCsrf(); // token đúng, để bị chặn vì quyền chứ không phải vì CSRF
  const readerEmail = 'quyen@example.test';
  const readerId = addUser(readerEmail);
  const readerLoan = addLoan(readerId);
  const reader = await loginAs(environment, readerEmail, USER_PASSWORD);

  // Dữ liệu riêng cho từng thao tác ghi, để mọi request bên dưới đều hợp lệ.
  const userToEdit = addUser('sua@example.test');
  const userToDelete = addUser('xoa@example.test');
  const userToLock = addUser('khoa1@example.test');
  const userToUnlock = addUser('khoa2@example.test', { status: 2 });
  const userToReset = addUser('reset@example.test');
  rows(`UPDATE users SET reset_requested = 1 WHERE id = ${userToReset}`);
  const loanToRenew = addLoan(userToEdit);
  const loanToReturn = addLoan(userToLock);
  rows(`
    INSERT INTO categories (code, name) VALUES ('QSUA', 'Quyền sửa'), ('QXOA', 'Quyền xóa');
    INSERT INTO books (category_id, name, author, quantity)
    SELECT id, name, 'x', 5 FROM categories WHERE code = 'QSUA';
    INSERT INTO books (category_id, name, author, quantity)
    SELECT id, 'Sách để xóa', 'x', 5 FROM categories WHERE code = 'QSUA'`);
  const categoryId = (code) => number(`SELECT id FROM categories WHERE code = '${code}'`);
  const bookId = (title) => number(`SELECT id FROM books WHERE name = '${title}'`);
  const category = { code: 'QMOI', name: 'Quyền mới', sort_order: 1 };
  const book = { category_id: categoryId('QSUA'), name: 'Sách mới', author: 'x', quantity: 1 };
  const user = {
    name: 'Người Mới',
    type: 2,
    user_code: 'QUYEN1',
    email: 'quyenmoi@example.test',
    password: NEW_PASSWORD,
    description: 'd',
  };
  const loan = {
    user_id: userToEdit,
    book_id: bookId('Quyền sửa'),
    return_plan_date: dateFromToday(3),
    description: '',
  };

  const adminReads = [
    ['danh sách thể loại', 'GET', 'category.php'],
    ['chi tiết thể loại', 'GET', `category.php?id=${categoryId('QSUA')}`],
    ['danh sách sách', 'GET', 'book.php'],
    ['chi tiết sách', 'GET', `book.php?id=${bookId('Quyền sửa')}`],
    ['danh sách người dùng', 'GET', 'user.php'],
    ['chi tiết người dùng', 'GET', `user.php?id=${userToEdit}`],
    ['chọn bạn đọc khi lập phiếu', 'GET', 'loan.php?action=readers'],
    ['chọn sách khi lập phiếu', 'GET', 'loan.php?action=books'],
    ['sổ mượn trả', 'GET', 'ledger.php'],
    ['lịch sử mượn', 'GET', 'ledger_history.php'],
    ['chi tiết lịch sử mượn', 'GET', `ledger_history.php?user_id=${userToEdit}`],
    ['bảng điều khiển', 'GET', 'dashboard.php'],
    ['xác nhận thể loại', 'POST', 'category.php?action=validate', category],
    ['xác nhận sách', 'POST', 'book.php?action=validate', book],
    ['xác nhận người dùng', 'POST', 'user.php?action=validate', { ...user, avatar_pending: true }],
    ['xác nhận phiếu mượn', 'POST', 'loan.php?action=validate', loan],
  ];
  const adminWrites = [
    ['thêm thể loại', 'POST', 'category.php', category],
    ['sửa thể loại', 'PUT', `category.php?id=${categoryId('QSUA')}`, { ...category, code: 'QSUA2', name: 'Đã sửa' }],
    ['xóa thể loại', 'DELETE', `category.php?id=${categoryId('QXOA')}`],
    ['thêm sách', 'POST', 'book.php', book],
    ['sửa sách', 'PUT', `book.php?id=${bookId('Quyền sửa')}`, { ...book, name: 'Đã sửa', quantity: 5 }],
    ['xóa sách', 'DELETE', `book.php?id=${bookId('Sách để xóa')}`],
    ['thêm người dùng', 'POST', 'user.php', user],
    ['sửa người dùng', 'PUT', `user.php?id=${userToEdit}`, { ...user, user_code: 'QUYEN2', email: 'sua@example.test' }],
    ['khóa người dùng', 'POST', `user.php?action=lock&id=${userToLock}`],
    ['mở khóa người dùng', 'POST', `user.php?action=unlock&id=${userToUnlock}`],
    ['cấp lại mật khẩu', 'POST', `user.php?action=reset_password&id=${userToReset}`],
    ['xóa người dùng', 'DELETE', `user.php?id=${userToDelete}`],
    ['lập phiếu mượn', 'POST', 'loan.php', loan],
    ['gia hạn phiếu mượn', 'POST', 'ledger.php?action=renew', { id: loanToRenew }],
    ['trả sách', 'POST', 'ledger.php?action=return', { id: loanToReturn }],
  ];
  /** Thêm người dùng bắt buộc có ảnh do chính phiên đó tải lên. */
  const withAvatar = async (client, method, path, body) =>
    method === 'POST' && path === 'user.php' ? { ...body, avatar: await client.upload('avatar') } : body;
  let r;

  let before = snapshot();
  for (const [label, client, status] of [
    ['khách', guest, 401],
    ['bạn đọc', reader, 403],
  ]) {
    for (const [action, method, path, body] of [...adminReads, ...adminWrites]) {
      r = await client.request(method, path, await withAvatar(client, method, path, body));
      t.check(`${label} không được: ${action} (${status})`, r.status === status && !r.data, r);
    }
    const form = new FormData();
    form.append('file', new Blob(['x']), 'a.png');
    r = await client.post('upload.php?target=cover', form);
    t.check(`${label} không được: tải ảnh bìa (${status})`, r.status === status, r);
    t.equal(`các request bị chặn của ${label} không đổi dữ liệu`, snapshot(), before);
  }
  t.equal(
    'cấp lại mật khẩu bị chặn thì không gửi thư',
    environment.mailsTo('reset@example.test').length,
    0,
  );

  // API riêng của bạn đọc
  const readerReads = [
    ['xem sách của tôi', 'GET', 'my_books.php'],
    ['xem hồ sơ', 'GET', 'profile.php'],
  ];
  const readerWrites = [
    ['tự gia hạn', 'POST', 'my_books.php?action=renew', { id: readerLoan }],
    ['cập nhật hồ sơ', 'POST', 'profile.php?action=update', { name: 'Đổi', avatar: '' }],
    [
      'đổi mật khẩu',
      'POST',
      'profile.php?action=change_password',
      {
        current_password: USER_PASSWORD,
        new_password: NEW_PASSWORD,
        confirm_password: NEW_PASSWORD,
      },
    ],
  ];
  for (const [label, client, status] of [
    ['khách', guest, 401],
    ['quản trị viên', admin, 403],
  ]) {
    for (const [action, method, path, body] of [...readerReads, ...readerWrites]) {
      r = await client.request(method, path, body);
      t.check(`${label} không được: ${action} (${status})`, r.status === status && !r.data, r);
    }
  }
  r = await reader.post('my_books.php?action=renew', { id: loanToRenew });
  t.check('bạn đọc không gia hạn được phiếu của người khác', r.status >= 400 && r.status < 500, r);
  t.equal('các request bị chặn ở API bạn đọc không đổi dữ liệu', snapshot(), before);

  // CSRF: phiên hợp lệ, dữ liệu hợp lệ, chỉ thiếu hoặc sai token.
  const adminSession = await openSession(environment, ADMIN.login, ADMIN.password);
  const readerSession = await openSession(environment, readerEmail, USER_PASSWORD);
  const guestSession = await openSession(environment);
  const logout = ['đăng xuất', 'POST', 'auth.php?action=logout'];
  const guestWrites = [
    ['quên mật khẩu', 'POST', 'auth.php?action=forgot_password', { email: readerEmail }],
    [
      'đăng ký',
      'POST',
      'register.php',
      {
        email: 'csrf@example.test',
        password: NEW_PASSWORD,
        password_confirm: NEW_PASSWORD,
        name: 'x',
        avatar: '',
      },
    ],
    ['tải ảnh đại diện', 'POST', 'upload.php?target=avatar'],
  ];
  before = snapshot();
  for (const [label, session, writes] of [
    ['quản trị viên', adminSession, [...adminWrites, ['tải ảnh bìa', 'POST', 'upload.php?target=cover'], logout]],
    ['bạn đọc', readerSession, [...readerWrites, logout]],
    ['khách', guestSession, guestWrites],
  ]) {
    for (const [action, method, path, body] of writes) {
      for (const [problem, csrf] of [
        ['thiếu', ''],
        ['sai', 'f'.repeat(64)],
      ]) {
        r = await send(environment, { cookie: session.cookie, csrf }, method, path, body);
        t.check(`${label} ${action} mà ${problem} CSRF token bị chặn`, r.status === 403, r);
      }
    }
  }
  t.equal('các request thiếu hoặc sai CSRF token không đổi dữ liệu', snapshot(), before);
  for (const [label, session] of [
    ['quản trị viên', adminSession],
    ['bạn đọc', readerSession],
  ]) {
    r = await send(environment, session, 'GET', 'auth.php?action=me');
    t.check(`${label} vẫn đăng nhập sau các request bị chặn`, r.data?.authenticated === true, r);
  }

  // Chính các request đó phải chạy được khi đúng quyền, nếu không phần trên chẳng chứng minh gì.
  for (const [label, client, requests] of [
    ['quản trị viên', admin, [...adminReads, ...adminWrites]],
    ['bạn đọc', reader, [...readerReads, ...readerWrites]],
  ]) {
    for (const [action, method, path, body] of requests) {
      r = await client.request(method, path, await withAvatar(client, method, path, body));
      t.check(`${label} được phép: ${action}`, [200, 201].includes(r.status), r);
    }
  }
}
