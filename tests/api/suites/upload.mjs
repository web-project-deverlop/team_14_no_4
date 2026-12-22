import fs from 'node:fs';
import path from 'node:path';
import { ApiClient, loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { quote, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Tải ảnh lên';

const AVATAR_TYPE = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
const AVATAR_SIZE = 'Avatar không vượt quá 2MB.';
const COVER_RULE = 'Ảnh bìa phải là jpg, jpeg, png và không quá 2MB.';
// Giới hạn của đề cũng là upload_max_filesize mặc định của PHP (2M, tính cả đúng 2MB). Vì vậy
// tệp quá cỡ có thể bị chặn bởi PHP (CI) hoặc bởi ứng dụng (XAMPP), kết quả phải như nhau.
const MAX_BYTES = 2 * 1024 * 1024;

// Ảnh 1x1 của từng định dạng.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
// Chỉ gồm phần đầu JFIF và khung kích thước, đủ để PHP nhận ra là JPEG.
const JPEG = Buffer.from(
  'ffd8ffe000104a46494600010100000100010000ffc0000b080001000101011100ffd9',
  'hex',
);
const BMP = Buffer.from(
  '424d3a0000000000000036000000280000000100000001000000010018000000000004000000' +
    '00000000000000000000000000000000ffffff00',
  'hex',
);
const PHP = Buffer.from('<?php echo "chay duoc"; ?>');
const HTML = Buffer.from('<!DOCTYPE html><html><body><script>alert(1)</script></body></html>');
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');

const padded = (size) => Buffer.concat([PNG, Buffer.alloc(size - PNG.length)]);

function formWith(content, filename, { field = 'file', type = 'image/png' } = {}) {
  const form = new FormData();
  form.append(field, new Blob([content], { type }), filename);
  return form;
}

const send = (client, target, content, filename, query = '') =>
  client.post(`upload.php?target=${target}${query}`, formWith(content, filename));

export async function run({ t, environment }) {
  const webDir = path.join(environment.apiDir, 'web');
  const context = {
    t,
    environment,
    admin: await loginAdmin(environment),
    /** Mọi tệp đang có trong web/, để biết một request có để lại tệp nào không. */
    storedFiles: () => fs.readdirSync(webDir, { recursive: true }).map(String).sort().join('\n'),
    storedPath: (target, filename) => path.join(webDir, target, filename),
  };
  await checkAccepted(context);
  await checkRejected(context);
  await checkSize(context);
  await checkNames(context);
  await checkRequest(context);
  await checkReplacedAvatar(context);
  await checkReplacedCover(context);
}

async function checkAccepted({ t, environment, admin, storedPath }) {
  for (const [target, filename, content, extension] of [
    ['avatar', 'anh.jpg', JPEG, 'jpg'],
    ['avatar', 'anh.jpeg', JPEG, 'jpeg'],
    ['avatar', 'anh.png', PNG, 'png'],
    ['avatar', 'anh.gif', GIF, 'gif'],
    ['avatar', 'ANH.PNG', PNG, 'png'],
    ['cover', 'bia.jpg', JPEG, 'jpg'],
    ['cover', 'bia.jpeg', JPEG, 'jpeg'],
    ['cover', 'bia.png', PNG, 'png'],
  ]) {
    const r = await send(admin, target, content, filename);
    const stored = r.data?.filename ?? '';
    t.check(
      `${target} nhận ${filename}, lưu nguyên nội dung với tên mới`,
      r.status === 200 &&
        new RegExp(`^[A-Za-z0-9_-]{13,}\\.${extension}$`).test(stored) &&
        environment.uploadExists(target, stored) &&
        fs.readFileSync(storedPath(target, stored)).equals(content),
      { ...r, message: `${r.message} ${stored}` },
    );
  }

  const names = [];
  for (let i = 0; i < 2; i++) names.push((await send(admin, 'avatar', PNG, 'trung.png')).data?.filename);
  t.check(
    'tải hai lần cùng một tên tệp được hai tên lưu khác nhau, không ghi đè',
    names[0] !== names[1] && names.every((file) => file && environment.uploadExists('avatar', file)),
    names,
  );

  const response = await fetch(`${environment.servers[0]}/web/avatar/${names[0]}`);
  const body = Buffer.from(await response.arrayBuffer());
  t.check(
    'ảnh đã lưu xem được tại web/avatar/{tên tệp}',
    response.status === 200 && response.headers.get('content-type') === 'image/png' && body.equals(PNG),
    { mã: response.status, kiểu: response.headers.get('content-type') },
  );
}

async function checkRejected({ t, admin, storedFiles }) {
  const cases = [
    ['mã PHP đổi tên thành .png', PHP, 'anh.png'],
    ['mã PHP đổi tên thành .jpg', PHP, 'anh.jpg'],
    ['HTML đổi tên thành .png', HTML, 'anh.png'],
    ['HTML đổi tên thành .jpg', HTML, 'anh.jpg'],
    ['SVG đổi tên thành .png', SVG, 'anh.png'],
    ['SVG đổi tên thành .jpg', SVG, 'anh.jpg'],
    ['BMP đổi tên thành .png', BMP, 'anh.png'],
    ['tệp rỗng', Buffer.alloc(0), 'anh.png'],
    ['ảnh thật mang đuôi .php', PNG, 'anh.php'],
    ['ảnh thật mang đuôi kép .png.php', PNG, 'anh.png.php'],
    ['ảnh thật mang đuôi .phtml', PNG, 'anh.phtml'],
    ['ảnh thật mang đuôi .svg', PNG, 'anh.svg'],
    ['ảnh thật mang đuôi .bmp', PNG, 'anh.bmp'],
    ['ảnh thật không có đuôi', PNG, 'anh'],
    ['ảnh thật có dấu chấm cuối', PNG, 'anh.png.'],
  ];
  const targets = [
    ['avatar', AVATAR_TYPE, cases],
    ['cover', COVER_RULE, [...cases, ['ảnh GIF', GIF, 'anh.gif'], ['GIF đổi tên thành .png', GIF, 'anh.png']]],
  ];
  const before = storedFiles();
  for (const [target, message, targetCases] of targets) {
    for (const [label, content, filename] of targetCases) {
      const responses = [
        await send(admin, target, content, filename, '&dry_run=1'),
        await send(admin, target, content, filename),
      ];
      const wrong = responses.find((r) => r.status !== 422 || r.errors?.[target] !== message);
      t.check(`${target} từ chối ${label} (cả khi xác nhận và khi lưu)`, !wrong, wrong);
    }
  }
  t.equal('các tệp bị từ chối không để lại gì trên đĩa', storedFiles(), before);
}

/**
 * Máy chủ có sẵn của PHP 8.6 tự trả 413 và ngắt kết nối trước khi chạy ứng dụng, nên client nhận
 * 413 hoặc lỗi kết nối. PHP cũ hơn vẫn chạy ứng dụng, và ứng dụng phải báo đúng câu của đề.
 */
async function sendOverPostMaxSize(client, target) {
  try {
    const r = await send(client, target, padded(9 * 1024 * 1024), 'qua-co.png');
    return r.message?.startsWith('HTTP 413') ? { ...r, status: 413 } : r;
  } catch (error) {
    const code = error.cause?.code;
    if (!['ECONNRESET', 'EPIPE', 'UND_ERR_SOCKET'].includes(code)) throw error;
    return { status: 413, message: `máy chủ ngắt kết nối (${code})` };
  }
}

async function checkSize({ t, environment, admin, storedFiles, storedPath }) {
  for (const [target, message] of [
    ['avatar', AVATAR_SIZE],
    ['cover', COVER_RULE],
  ]) {
    let r = await send(admin, target, padded(MAX_BYTES), 'vua-du.png');
    const filename = r.data?.filename ?? '';
    t.check(
      `${target} nhận ảnh đúng 2MB`,
      r.status === 200 &&
        environment.uploadExists(target, filename) &&
        fs.statSync(storedPath(target, filename)).size === MAX_BYTES,
      r,
    );
    const before = storedFiles();
    for (const [label, size] of [
      ['2MB + 1 byte', MAX_BYTES + 1],
      ['3MB', 3 * 1024 * 1024],
    ]) {
      const responses = [
        await send(admin, target, padded(size), 'qua-co.png', '&dry_run=1'),
        await send(admin, target, padded(size), 'qua-co.png'),
      ];
      const wrong = responses.find((r) => r.status !== 422 || r.errors?.[target] !== message);
      t.check(`${target} từ chối ảnh ${label}, không lưu gì`, !wrong && storedFiles() === before, wrong);
    }
    r = await sendOverPostMaxSize(admin, target);
    t.check(
      `${target} từ chối ảnh vượt cả post_max_size, không lưu gì`,
      (r.status === 413 || (r.status === 422 && r.errors?.[target] === message)) && storedFiles() === before,
      r,
    );
  }
}

async function checkNames({ t, environment, admin }) {
  for (const [label, filename] of [
    ['đuôi kép .php.png', 'thoatra.php.png'],
    ['../', '../../thoatra.png'],
    ['..\\', '..\\..\\thoatra.png'],
    ['đường dẫn tuyệt đối', '/thoatra.png'],
    ['ký tự HTML', '<b onclick=alert(1)>thoatra.png'],
    ['tiếng Việt và khoảng trắng', 'ảnh thoatra của tôi.png'],
  ]) {
    const r = await send(admin, 'avatar', PNG, filename);
    const stored = r.data?.filename ?? '';
    t.check(
      `tên tệp có ${label}: chỉ lưu tên mới trong web/avatar`,
      r.status === 200 && /^[A-Za-z0-9_-]+\.png$/.test(stored) && environment.uploadExists('avatar', stored),
      { ...r, message: `${r.message} ${stored}` },
    );
  }
  const leaked = fs
    .readdirSync(path.dirname(environment.apiDir), { recursive: true })
    .filter((file) => String(file).includes('thoatra'));
  t.equal('không tệp nào được ghi theo tên người dùng đặt', leaked.join(), '');
}

async function checkRequest({ t, environment, admin, storedFiles }) {
  const [[, email]] = rows('SELECT id, email FROM users WHERE status = 1 ORDER BY id LIMIT 1');
  const reader = await loginAs(environment, email, USER_PASSWORD);
  const guest = new ApiClient(environment);
  await guest.refreshCsrf();
  const withoutCsrf = new ApiClient(environment);
  const before = storedFiles();
  let r;

  for (const target of ['avatar', 'cover']) {
    r = await send(admin, target, PNG, 'a.png', '&dry_run=1');
    t.check(
      `${target}: bước xác nhận nhận ảnh hợp lệ nhưng không lưu`,
      r.status === 200 && !r.data?.filename && storedFiles() === before,
      r,
    );
  }

  const empty = new FormData();
  empty.append('khac', 'x');
  r = await admin.post('upload.php?target=avatar', empty);
  t.check('không gửi tệp avatar bị từ chối', r.status === 422 && r.errors?.avatar === 'Hãy chọn avatar.', r);
  r = await admin.post('upload.php?target=cover', empty);
  t.check('không gửi tệp ảnh bìa bị từ chối', r.status === 422 && Boolean(r.errors?.cover), r);
  r = await admin.post('upload.php?target=avatar', formWith(PNG, 'a.png', { field: 'file[]' }));
  t.check('gửi tệp dạng mảng bị từ chối', r.status === 422 && Boolean(r.errors?.avatar), r);

  for (const [label, query] of [
    ['thiếu', ''],
    ['rỗng', '?target='],
    ['lạ', '?target=book'],
    ['có ../', '?target=../avatar'],
    ['dạng mảng', '?target[]=avatar'],
  ]) {
    r = await admin.post(`upload.php${query}`, formWith(PNG, 'a.png'));
    t.check(`target ${label} bị từ chối`, r.status === 400, r);
  }

  for (const [label, client, target, status] of [
    ['khách không tải được ảnh bìa hợp lệ', guest, 'cover', 401],
    ['bạn đọc không tải được ảnh bìa hợp lệ', reader, 'cover', 403],
    ['thiếu CSRF token thì không tải được ảnh', withoutCsrf, 'avatar', 403],
  ]) {
    r = await send(client, target, PNG, 'a.png');
    t.check(`${label} (${status})`, r.status === status, r);
  }
  t.equal('mọi request trên không để lại tệp nào', storedFiles(), before);

  for (const [label, client] of [
    ['khách (để đăng ký)', guest],
    ['bạn đọc', reader],
  ]) {
    r = await send(client, 'avatar', PNG, 'a.png');
    t.check(`${label} tải được avatar`, r.status === 200, r);
  }
}

async function checkReplacedAvatar({ t, environment }) {
  const [[id, email]] = rows('SELECT id, email FROM users WHERE status = 1 ORDER BY id LIMIT 1');
  const reader = await loginAs(environment, email, USER_PASSWORD);
  const exists = (filename) => environment.uploadExists('avatar', filename);
  const saved = () => scalar(`SELECT avatar FROM users WHERE id = ${id}`);
  const save = (avatar) => reader.post('profile.php?action=update', { name: 'Đổi ảnh', avatar });

  const first = await reader.upload('avatar');
  await save(first);
  let r = await save('');
  t.check(
    'bạn đọc lưu hồ sơ mà không chọn ảnh thì giữ ảnh cũ',
    r.status === 200 && saved() === first && exists(first),
    r,
  );
  const second = await reader.upload('avatar');
  r = await save(second);
  t.check(
    'bạn đọc đổi ảnh đại diện thì tệp ảnh cũ bị xóa',
    r.status === 200 && saved() === second && exists(second) && !exists(first),
    r,
  );
}

async function checkReplacedCover({ t, environment, admin }) {
  const exists = (filename) => environment.uploadExists('cover', filename);
  const saved = (id) => scalar(`SELECT cover FROM books WHERE id = ${id}`);
  const book = {
    category_id: Number(scalar('SELECT MIN(id) FROM categories')),
    name: 'Sách thử ảnh bìa',
    author: 'Tác giả',
    quantity: 1,
  };

  const first = await admin.upload('cover');
  let r = await admin.post('book.php', { ...book, cover: first });
  if (r.status !== 201) throw new Error(`Không tạo được sách: HTTP ${r.status} ${r.message}`);
  const id = scalar(`SELECT id FROM books WHERE name = ${quote(book.name)}`);

  r = await admin.put(`book.php?id=${id}`, book);
  t.check(
    'sửa sách mà không chọn ảnh bìa thì giữ ảnh cũ',
    r.status === 200 && saved(id) === first && exists(first),
    r,
  );
  const second = await admin.upload('cover');
  r = await admin.put(`book.php?id=${id}`, { ...book, cover: second });
  t.check(
    'sửa sách với ảnh bìa mới thì lưu tên tệp mới và xóa tệp cũ',
    r.status === 200 && saved(id) === second && exists(second) && !exists(first),
    r,
  );
  r = await admin.delete(`book.php?id=${id}`);
  t.check('xóa sách thì xóa luôn tệp ảnh bìa', r.status === 200 && !exists(second), r);
}
