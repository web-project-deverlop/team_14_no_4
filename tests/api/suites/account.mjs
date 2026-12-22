import { ApiClient, loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { number, raceAgainstLock, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Tài khoản và ảnh đại diện';

export async function run({ t, environment }) {
  const avatarExists = (filename) => environment.uploadExists('avatar', filename);
  const firstActive = (type) =>
    rows(`SELECT id, email FROM users WHERE status = 1 AND type = ${type} ORDER BY id LIMIT 1`)[0];
  const [, ownerEmail] = firstActive(1);
  const [otherId, otherEmail] = firstActive(2);
  let r;

  // Ảnh chỉ được gắn hoặc xóa bởi phiên đã tải nó lên.
  const owner = await loginAs(environment, ownerEmail, USER_PASSWORD);
  const updateProfile = (client, fullName, avatar) =>
    client.post('profile.php?action=update', { name: fullName, avatar });

  const ownerAvatar = await owner.upload('avatar');
  r = await updateProfile(owner, 'Tên Mới', ownerAvatar);
  t.check('chủ tài khoản đổi được ảnh đại diện', r.status === 200 && avatarExists(ownerAvatar), r);

  const other = await loginAs(environment, otherEmail, USER_PASSWORD);
  r = await updateProfile(other, '', ownerAvatar);
  t.check(
    'cập nhật lỗi với ảnh của người khác không xóa ảnh đó',
    r.status === 422 && avatarExists(ownerAvatar),
    r,
  );
  r = await updateProfile(other, 'X', ownerAvatar);
  t.check(
    'không gắn được ảnh của người khác',
    r.status === 422 &&
      avatarExists(ownerAvatar) &&
      scalar(`SELECT avatar FROM users WHERE id = ${otherId}`) !== ownerAvatar,
    r,
  );
  const unusedAvatar = await other.upload('avatar');
  r = await updateProfile(other, '', unusedAvatar);
  t.check(
    'cập nhật lỗi thì dọn ảnh vừa tải lên của chính mình',
    r.status === 422 && !avatarExists(unusedAvatar),
    r,
  );

  // Đăng ký
  const guest = new ApiClient(environment);
  await guest.refreshCsrf();
  const register = (email, avatar) =>
    guest.post('register.php', {
      email,
      password: 'Matkhau12',
      password_confirm: 'Matkhau12',
      name: 'Test',
      avatar,
    });

  r = await register('fail@example.test', ownerAvatar);
  t.check(
    'đăng ký bằng ảnh của người khác bị từ chối',
    r.status === 422 && avatarExists(ownerAvatar),
    r,
  );
  let avatar = await guest.upload('avatar');
  r = await register('fail@example.test', avatar);
  t.check(
    'gửi thư kích hoạt lỗi thì thu hồi tài khoản và ảnh',
    r.status === 500 &&
      !avatarExists(avatar) &&
      number("SELECT COUNT(*) FROM users WHERE email = 'fail@example.test'") === 0,
    r,
  );
  avatar = await guest.upload('avatar');
  r = await register('ok1@example.test', avatar);
  t.check('đăng ký thành công', r.status === 201 && avatarExists(avatar), r);

  // Email đã được người khác ghi nhưng chưa commit khi request bắt đầu kiểm tra.
  avatar = await guest.upload('avatar');
  [r] = await raceAgainstLock({
    lockSql: `
      INSERT INTO users
        (type, email, password, name, avatar, status, activation_token, reset_requested)
      VALUES (1, 'race@example.test', 'x', 'r', '', 0, 'tok', 0)`,
    requests: [() => register('race@example.test', avatar)],
  });
  t.check(
    'hai người đăng ký đồng thời cùng email: người sau bị từ chối và dọn ảnh',
    r.status === 422 && r.errors?.email === 'Email đã được đăng ký.' && !avatarExists(avatar),
    r,
  );

  // Quản trị bạn đọc
  const admin = await loginAdmin(environment);
  const account = {
    name: 'Người Mới',
    type: 2,
    user_code: 'TST01',
    email: 'tst@example.test',
    password: 'Matkhau12',
    description: 'd',
  };
  r = await admin.post('user.php', { ...account, avatar: ownerAvatar });
  t.check(
    'quản trị viên không tạo được bạn đọc bằng ảnh của người khác',
    r.status === 422 && avatarExists(ownerAvatar),
    r,
  );
  const firstAvatar = await admin.upload('avatar');
  r = await admin.post('user.php', { ...account, avatar: firstAvatar });
  t.check('quản trị viên tạo được bạn đọc', r.status === 201 && avatarExists(firstAvatar), r);

  const accountId = scalar("SELECT id FROM users WHERE user_code = 'TST01'");
  const secondAvatar = await admin.upload('avatar');
  const update = { ...account, password: '', avatar: secondAvatar };
  r = await admin.put(`user.php?id=${accountId}`, update);
  t.check(
    'quản trị viên đổi ảnh bạn đọc thì ảnh cũ bị xóa',
    r.status === 200 && avatarExists(secondAvatar) && !avatarExists(firstAvatar),
    r,
  );
  r = await admin.put(`user.php?id=${accountId}`, update);
  t.check(
    'quản trị viên lưu lại với ảnh hiện có thì ảnh được giữ',
    r.status === 200 && avatarExists(secondAvatar),
    r,
  );

  // Phân quyền và đăng xuất
  r = await owner.get('user.php');
  t.check('bạn đọc gọi API quản trị bị chặn (403)', r.status === 403, r);
  r = await owner.post('auth.php?action=logout');
  t.check('đăng xuất được', r.status === 200, r);
  r = await owner.get('my_books.php');
  t.check('sau khi đăng xuất phải đăng nhập lại (401)', r.status === 401, r);
}
