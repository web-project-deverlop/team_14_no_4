import { ADMIN, ApiClient, loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { number, quote, raceAgainstLock, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Email, kích hoạt và cấp lại mật khẩu';

const PASSWORD = 'Matkhau12';
const NOT_ACTIVATED = 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.';
const WRONG_LOGIN = 'Tài khoản hoặc mật khẩu không đúng.';
const INVALID_LINK = 'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.';
const EXPIRED_LINK = 'Liên kết kích hoạt đã hết hạn. Vui lòng đăng ký lại.';
const EMAIL_TAKEN = 'Email đã được đăng ký.';

export async function run({ t, environment }) {
  await checkRegistration({ t, environment });
  await checkActivation({ t, environment });
  await checkReRegistration({ t, environment });
  await checkForgotPassword({ t, environment });
  await checkPasswordReset({ t, environment });
}

const column = (email, name) => scalar(`SELECT ${name} FROM users WHERE email = ${quote(email)}`);
const countUsers = (email) => number(`SELECT COUNT(*) FROM users WHERE email = ${quote(email)}`);
const tokenIn = (mail) => /token=([0-9a-f]{64})$/m.exec(mail?.body)?.[1];

/** Thêm thẳng vào CSDL một bạn đọc có mật khẩu USER_PASSWORD, trả về id. */
function addUser(email, { status = 1, resetRequested = 0 } = {}) {
  rows(`
    INSERT INTO users (type, name, email, password, status, reset_requested)
    SELECT 2, 'Bạn đọc thử', ${quote(email)}, password, ${status}, ${resetRequested}
    FROM users ORDER BY id LIMIT 1`);
  return number(`SELECT id FROM users WHERE email = ${quote(email)}`);
}

async function newGuest(environment) {
  const guest = new ApiClient(environment);
  await guest.refreshCsrf();
  return guest;
}

const registration = (email, overrides = {}) => ({
  email,
  password: PASSWORD,
  password_confirm: PASSWORD,
  name: 'Nguyễn Thử',
  avatar: '',
  ...overrides,
});

async function checkRegistration({ t, environment }) {
  const guest = await newGuest(environment);
  const email = 'moi@example.test';
  let r;

  const invalidFields = [
    ['email để trống', 'email', { email: '' }, 'Hãy nhập email.'],
    ['email 101 ký tự', 'email', { email: `${'a'.repeat(88)}@example.test` }, 'Không nhập quá 100 ký tự.'],
    ['email sai định dạng', 'email', { email: 'khong-phai-email' }, 'Email không đúng định dạng.'],
    ['mật khẩu để trống', 'password', { password: '' }, 'Hãy nhập mật khẩu.'],
    ['mật khẩu 7 ký tự', 'password', { password: 'abcdef1' }, 'Mật khẩu từ 8 đến 32 ký tự.'],
    ['mật khẩu 33 ký tự', 'password', { password: `${'a'.repeat(32)}1` }, 'Mật khẩu từ 8 đến 32 ký tự.'],
    ['mật khẩu chỉ có chữ', 'password', { password: 'abcdefgh' }, 'Mật khẩu phải có cả chữ và số.'],
    ['mật khẩu chỉ có số', 'password', { password: '12345678' }, 'Mật khẩu phải có cả chữ và số.'],
    ['không nhập lại mật khẩu', 'password_confirm', { password_confirm: '' }, 'Hãy nhập lại mật khẩu.'],
    [
      'mật khẩu nhập lại khác',
      'password_confirm',
      { password_confirm: 'Matkhau13' },
      'Mật khẩu nhập lại không khớp.',
    ],
    ['họ tên để trống', 'name', { name: ' ' }, 'Hãy nhập họ và tên.'],
    ['họ tên 101 ký tự', 'name', { name: 'ộ'.repeat(101) }, 'Không nhập quá 100 ký tự.'],
  ];
  const usersBefore = number('SELECT COUNT(*) FROM users');
  for (const [label, field, overrides, message] of invalidFields) {
    for (const [step, path] of [
      ['xác nhận', 'register.php?action=validate'],
      ['đăng ký', 'register.php'],
    ]) {
      r = await guest.post(path, registration(email, overrides));
      t.check(
        `${label} bị từ chối khi ${step}`,
        r.status === 422 && r.errors?.[field] === message,
        r,
      );
    }
  }
  r = await guest.post('register.php?action=validate', registration(email));
  t.check('dữ liệu hợp lệ: xác nhận được', r.status === 200, r);
  t.check(
    'bước xác nhận và các lần bị từ chối không tạo tài khoản, không gửi thư',
    number('SELECT COUNT(*) FROM users') === usersBefore && environment.mailsTo(email).length === 0,
  );

  r = await guest.post('register.php', registration(email));
  t.check(
    'đăng ký thành công báo đúng thông báo hoàn tất',
    r.status === 201 &&
      r.message ===
        `Đăng ký thành công. Email kích hoạt đã được gửi tới ${email}. ` +
          'Vui lòng bấm vào liên kết trong email trong vòng 24 giờ.',
    r,
  );
  const [[status, type, code, token, secondsLeft, hash]] = rows(`
    SELECT status, type, user_code, activation_token,
      TIMESTAMPDIFF(SECOND, NOW(), token_expired), password
    FROM users WHERE email = ${quote(email)}`);
  t.check(
    'tài khoản mới chưa kích hoạt, phân loại 1 và chưa có mã',
    status === '0' && type === '1' && code === 'NULL',
    { status, type, code },
  );
  t.check('mã kích hoạt gồm 64 ký tự hex', /^[0-9a-f]{64}$/.test(token), token);
  t.check(
    'mã kích hoạt hết hạn sau 24 giờ',
    Number(secondsLeft) > 86_400 - 60 && Number(secondsLeft) <= 86_400,
    secondsLeft,
  );
  t.check('mật khẩu được lưu dạng băm', /^\$2y\$/.test(hash), hash);
  t.check('mã kích hoạt không lộ trong phản hồi API', !JSON.stringify(r).includes(token), r);

  const mails = environment.mailsTo(email);
  t.equal('gửi đúng một thư kích hoạt', mails.length, 1);
  t.equal('tiêu đề thư kích hoạt', mails[0]?.subject, '[Quản lý thư viện] Kích hoạt tài khoản');
  const lines = mails[0]?.body.split('\n') ?? [];
  const link = lines.splice(2, 1)[0];
  t.equal(
    'nội dung thư kích hoạt',
    lines.join('\n'),
    'Xin chào Nguyễn Thử,\n' +
      'Bạn vừa đăng ký tài khoản bằng email này. Bấm vào liên kết sau để kích hoạt ' +
      '(hiệu lực 24 giờ; quá hạn tài khoản sẽ bị xóa):\n' +
      'Nếu bạn không đăng ký, hãy bỏ qua email này.',
  );
  t.check(
    'liên kết trong thư chứa đúng mã kích hoạt',
    /^http:\/\/\S+\?token=/.test(link) && link.endsWith(`token=${token}`),
    link,
  );

  r = await guest.post('register.php', registration('fail-moi@example.test'));
  t.check(
    'không gửi được thư kích hoạt: báo lỗi đúng và không giữ tài khoản',
    r.status === 500 &&
      r.message === 'Không gửi được email kích hoạt, vui lòng thử lại sau.' &&
      countUsers('fail-moi@example.test') === 0,
    r,
  );

  addUser('dadangnhap@example.test');
  const reader = await loginAs(environment, 'dadangnhap@example.test', USER_PASSWORD);
  r = await reader.post('register.php', registration('khac@example.test'));
  t.check(
    'bạn đọc đang đăng nhập không đăng ký thêm tài khoản',
    r.status === 403 && countUsers('khac@example.test') === 0,
    r,
  );
}

async function checkActivation({ t, environment }) {
  const guest = await newGuest(environment);
  const email = 'kichhoat@example.test';
  let r = await guest.post('register.php', registration(email));
  t.check('đăng ký tài khoản để kích hoạt', r.status === 201, r);
  const token = tokenIn(environment.mailsTo(email)[0]);

  r = await guest.login(email, PASSWORD);
  t.check(
    'chưa kích hoạt thì không đăng nhập được',
    r.status === 403 && r.errors?.login === NOT_ACTIVATED,
    r,
  );
  r = await guest.login(email, 'Saimatkhau1');
  t.check(
    'chưa kích hoạt mà sai mật khẩu thì không lộ trạng thái',
    r.status === 401 && r.errors?.login === WRONG_LOGIN,
    r,
  );

  const activate = (value) => guest.get(`activate.php?token=${value}`);
  for (const [label, path] of [
    ['không có mã', 'activate.php'],
    ['mã rỗng', 'activate.php?token='],
    ['mã sai', `activate.php?token=${'0'.repeat(64)}`],
    ['mã bị cắt bớt', `activate.php?token=${token.slice(0, 63)}`],
    ['mã dạng mảng', `activate.php?token[]=${token}`],
  ]) {
    r = await guest.get(path);
    t.check(`kích hoạt với ${label} bị từ chối`, r.status === 400 && r.message === INVALID_LINK, r);
  }
  t.equal('kích hoạt sai không đổi trạng thái tài khoản', column(email, 'status'), '0');

  r = await activate(token);
  t.check(
    'kích hoạt đúng mã thành công',
    r.status === 200 && r.message === 'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.',
    r,
  );
  const [state] = rows(`
    SELECT status, activation_token, token_expired FROM users WHERE email = ${quote(email)}`);
  t.equal('kích hoạt xong thì xóa mã và hạn', state.join('|'), '1||NULL');
  r = await activate(token);
  t.check('mã kích hoạt chỉ dùng được một lần', r.status === 400 && r.message === INVALID_LINK, r);
  r = await guest.login(email, PASSWORD);
  t.check('kích hoạt xong thì đăng nhập được', r.status === 200 && r.data?.role === 'user', r);

  const other = await newGuest(environment);
  const expiredEmail = 'hethan@example.test';
  await other.post('register.php', registration(expiredEmail));
  rows(`
    UPDATE users SET token_expired = NOW() - INTERVAL 1 MINUTE
    WHERE email = ${quote(expiredEmail)}`);
  r = await activate(column(expiredEmail, 'activation_token'));
  t.check(
    'mã kích hoạt hết hạn bị từ chối',
    r.status === 410 && r.message === EXPIRED_LINK && column(expiredEmail, 'status') === '0',
    r,
  );

  const lockedEmail = 'khoa-ma@example.test';
  addUser(lockedEmail, { status: 2 });
  rows(`
    UPDATE users
    SET activation_token = REPEAT('b', 64), token_expired = NOW() + INTERVAL 1 HOUR
    WHERE email = ${quote(lockedEmail)}`);
  r = await activate('b'.repeat(64));
  t.check(
    'liên kết kích hoạt không mở được tài khoản đã khóa',
    r.status === 400 && r.message === INVALID_LINK && column(lockedEmail, 'status') === '2',
    r,
  );
}

async function checkReRegistration({ t, environment }) {
  const guest = await newGuest(environment);
  const email = 'dangkylai@example.test';
  const avatar = await guest.upload('avatar');
  let r = await guest.post('register.php', registration(email, { avatar }));
  t.check('đăng ký lần đầu kèm ảnh', r.status === 201, r);
  const [oldId, oldToken] = rows(
    `SELECT id, activation_token FROM users WHERE email = ${quote(email)}`,
  )[0];
  const setAge = (hours) =>
    rows(`UPDATE users SET created = NOW() - INTERVAL ${hours} HOUR WHERE email = ${quote(email)}`);

  setAge(23);
  r = await guest.post('register.php', registration(email));
  t.check(
    'email chưa kích hoạt mới đăng ký 23 giờ bị báo trùng',
    r.status === 422 && r.errors?.email === EMAIL_TAKEN,
    r,
  );
  t.check(
    'tài khoản cũ dưới 1 ngày được giữ nguyên, không gửi thêm thư',
    column(email, 'id') === oldId &&
      column(email, 'activation_token') === oldToken &&
      environment.uploadExists('avatar', avatar) &&
      environment.mailsTo(email).length === 1,
  );

  setAge(25);
  r = await guest.post('register.php?action=validate', registration(email));
  t.check('email chưa kích hoạt quá 1 ngày: xác nhận được', r.status === 200, r);
  r = await guest.post('register.php', registration(email));
  const newToken = tokenIn(environment.mailsTo(email)[1]);
  t.check(
    'email chưa kích hoạt quá 1 ngày đăng ký lại được, tài khoản cũ bị thay',
    r.status === 201 && countUsers(email) === 1 && column(email, 'id') !== oldId,
    r,
  );
  t.check('đăng ký lại thì xóa ảnh của tài khoản cũ', !environment.uploadExists('avatar', avatar));
  r = await guest.get(`activate.php?token=${oldToken}`);
  t.check('mã kích hoạt cũ không còn dùng được', r.status === 400 && r.message === INVALID_LINK, r);
  r = await guest.get(`activate.php?token=${newToken}`);
  t.check('mã trong thư mới kích hoạt được', r.status === 200, r);

  setAge(48);
  r = await guest.post('register.php', registration(email));
  t.check(
    'email đã kích hoạt không đăng ký lại được dù quá 1 ngày',
    r.status === 422 && r.errors?.email === EMAIL_TAKEN && column(email, 'status') === '1',
    r,
  );
}

async function checkForgotPassword({ t, environment }) {
  const forgot = (client, email) => client.post('auth.php?action=forgot_password', { email });
  const cases = [
    ['không tồn tại', 'khongco@example.test', null],
    ['chưa kích hoạt', 'quen0@example.test', 0],
    ['bị khóa', 'quen2@example.test', 2],
    ['đang hoạt động', 'quen1@example.test', 1],
  ];
  const guest = await newGuest(environment);
  let r;

  for (const [label, email, message] of [
    ['để trống', '', 'Hãy nhập email.'],
    ['sai định dạng', 'abc', 'Email không đúng định dạng.'],
  ]) {
    r = await forgot(guest, email);
    t.check(
      `quên mật khẩu với email ${label} bị từ chối`,
      r.status === 422 && r.errors?.email === message,
      r,
    );
  }

  const responses = [];
  for (const [label, email, status] of cases) {
    if (status !== null) addUser(email, { status });
    r = await forgot(guest, email);
    responses.push(JSON.stringify(r));
    t.check(
      `quên mật khẩu với email ${label} báo đã ghi nhận`,
      r.status === 200 &&
        r.message ===
          'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email ' +
            'sau khi quản trị viên xác nhận.',
      r,
    );
    if (status !== null) {
      t.equal(
        `cờ yêu cầu của tài khoản ${label}`,
        column(email, 'reset_requested'),
        status === 1 ? '1' : '0',
      );
    }
  }
  t.equal('phản hồi giống hệt nhau, không lộ email có tồn tại', new Set(responses).size, 1);

  const active = 'quen1@example.test';
  rows(`
    UPDATE users SET reset_requested_at = NOW() - INTERVAL 1 DAY WHERE email = ${quote(active)}`);
  r = await forgot(guest, active);
  t.check(
    'yêu cầu lần nữa vẫn là 1 cờ và chỉ cập nhật thời điểm',
    r.status === 200 &&
      column(active, 'reset_requested') === '1' &&
      number(`
        SELECT reset_requested_at > NOW() - INTERVAL 1 MINUTE
        FROM users WHERE email = ${quote(active)}`) === 1,
    r,
  );
  t.equal(
    'quên mật khẩu không tự gửi thư nào',
    cases.flatMap(([, email]) => environment.mailsTo(email)).length,
    0,
  );
  r = await (await newGuest(environment)).login(active, USER_PASSWORD);
  t.check('yêu cầu cấp lại không làm đổi mật khẩu hiện tại', r.status === 200, r);

  const eager = await newGuest(environment);
  const statuses = [];
  for (let i = 0; i < 5; i++) statuses.push((await forgot(eager, active)).status);
  t.equal('5 yêu cầu trong một phiên đều được nhận', statuses.join(), '200,200,200,200,200');
  r = await forgot(eager, active);
  t.check(
    'yêu cầu thứ 6 trong 10 phút bị chặn',
    r.status >= 400 && r.message === 'Vui lòng thử lại sau.',
    r,
  );
}

async function checkPasswordReset({ t, environment }) {
  const admin = await loginAdmin(environment);
  const reset = (client, id) => client.post(`user.php?action=reset_password&id=${id}`);
  const refused = (response) => response.status >= 400 && response.status < 500;
  const login = async (email, password) => (await newGuest(environment)).login(email, password);
  let r;

  const email = 'caplai@example.test';
  const id = addUser(email);
  const originalHash = column(email, 'password');
  r = await reset(admin, id);
  t.check(
    'không cấp lại mật khẩu khi bạn đọc không yêu cầu',
    refused(r) &&
      column(email, 'password') === originalHash &&
      environment.mailsTo(email).length === 0,
    r,
  );

  await (await newGuest(environment)).post('auth.php?action=forgot_password', { email });
  r = await reset(admin, id);
  t.check(
    'cấp lại mật khẩu thành công',
    r.status === 200 && r.message === `Đã gửi mật khẩu mới tới ${email}.`,
    r,
  );
  t.equal('cấp lại xong thì tắt cờ yêu cầu', column(email, 'reset_requested'), '0');

  const mails = environment.mailsTo(email);
  t.equal('gửi đúng một thư mật khẩu mới', mails.length, 1);
  t.equal('tiêu đề thư mật khẩu mới', mails[0]?.subject, '[Quản lý thư viện] Mật khẩu mới của bạn');
  const password = /^Mật khẩu mới: (.*)$/m.exec(mails[0]?.body)?.[1] ?? '';
  t.check(
    'mật khẩu mới có 10 ký tự gồm chữ hoa, chữ thường và số',
    /^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])[A-Za-z0-9]{10}$/.test(password),
    password,
  );
  t.equal(
    'nội dung thư mật khẩu mới',
    mails[0]?.body,
    'Xin chào Bạn đọc thử,\n' +
      'Theo yêu cầu của bạn, quản trị viên đã cấp lại mật khẩu.\n' +
      `Mật khẩu mới: ${password}\n` +
      'Hãy đăng nhập và đổi mật khẩu ngay tại màn hình Hồ sơ.\n' +
      'Nếu bạn không yêu cầu, hãy liên hệ quản trị viên.',
  );
  t.check(
    'mật khẩu mới không lộ trong phản hồi API',
    password !== '' && !JSON.stringify(r).includes(password),
    r,
  );

  r = await login(email, password);
  t.check('mật khẩu mới đăng nhập được', r.status === 200, r);
  r = await login(email, USER_PASSWORD);
  t.check(
    'mật khẩu cũ không còn dùng được',
    r.status === 401 && r.errors?.login === WRONG_LOGIN,
    r,
  );
  const newHash = column(email, 'password');
  r = await reset(admin, id);
  t.check(
    'cấp lại lần thứ hai bị từ chối, không đổi mật khẩu và không gửi thư',
    refused(r) && column(email, 'password') === newHash && environment.mailsTo(email).length === 1,
    r,
  );

  const failEmail = 'fail-caplai@example.test';
  const failId = addUser(failEmail, { resetRequested: 1 });
  r = await reset(admin, failId);
  t.check(
    'gửi thư lỗi: báo không gửi được email',
    r.status === 500 && r.message === 'Không gửi được email, vui lòng thử lại.',
    r,
  );
  t.equal('gửi thư lỗi: giữ nguyên mật khẩu cũ', column(failEmail, 'password'), originalHash);
  t.equal('gửi thư lỗi: giữ nguyên cờ yêu cầu', column(failEmail, 'reset_requested'), '1');
  r = await login(failEmail, USER_PASSWORD);
  t.check('gửi thư lỗi: mật khẩu cũ vẫn đăng nhập được', r.status === 200, r);

  // Hai quản trị viên cùng bấm: giữ khóa bạn đọc tới khi cả hai request cùng chờ.
  const raceEmail = 'cunglucreset@example.test';
  const raceId = addUser(raceEmail, { resetRequested: 1 });
  const secondAdmin = await loginAs(environment, ADMIN.login, ADMIN.password, 1);
  const responses = await raceAgainstLock({
    lockSql: `SELECT id FROM users WHERE id = ${raceId} FOR UPDATE`,
    requests: [admin, secondAdmin].map((client) => () => reset(client, raceId)),
    waiters: 2,
  });
  t.check(
    'hai lần cấp lại đồng thời chỉ một lần thành công và gửi một thư',
    responses.filter((response) => response.status === 200).length === 1 &&
      responses.filter(refused).length === 1 &&
      environment.mailsTo(raceEmail).length === 1,
    responses.map(({ status, message }) => ({ status, message })),
  );
}
