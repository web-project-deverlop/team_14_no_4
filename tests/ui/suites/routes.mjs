import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../../api/lib/config.mjs';
import { scalar } from '../../api/lib/mysql.mjs';
import { ADMIN, READER } from '../lib/session.mjs';

export const name = 'Mọi màn hình mở được với đúng vai';

const row = (s) => s.page.locator('table.lst tbody tr td:nth-child(2)').first();

/**
 * route: đường dẫn khai báo trong router; path: địa chỉ mở thật;
 * ready: phần tử chỉ có khi dữ liệu của màn hình đã tải xong.
 */
export function screens() {
  const book = scalar('SELECT name FROM books WHERE id = 93');
  const category = scalar('SELECT name FROM categories WHERE id = 93');
  const user = scalar('SELECT name FROM users WHERE id = 89');
  const text = (value) => (s) => s.page.locator('main').getByText(value, { exact: true }).first();

  return {
    guest: [
      { route: '/login', heading: 'ĐĂNG NHẬP', ready: (s) => s.field('Mật khẩu') },
      { route: '/forgot-password', heading: 'QUÊN MẬT KHẨU (USER)', ready: (s) => s.field('Email') },
      { route: '/register', heading: 'USER > ĐĂNG KÝ TÀI KHOẢN', ready: (s) => s.field('Họ và tên') },
      {
        route: '/activate',
        heading: 'LIÊN KẾT KHÔNG HỢP LỆ',
        ready: (s) => s.error('Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.'),
      },
      { route: '/books', heading: 'TRA CỨU SÁCH', ready: row },
      { route: '/books/:id', path: '/books/93', heading: 'TRA CỨU SÁCH > CHI TIẾT SÁCH', ready: (s) => s.heading(book) },
    ],
    reader: [
      { route: '/user', heading: 'TRANG CHỦ (USER)', ready: (s) => s.link('Sách của tôi') },
      { route: '/user/profile', heading: '1) THÔNG TIN TÀI KHOẢN', value: ['Họ và tên', READER.name] },
      { route: '/user/my-books', heading: 'SÁCH CỦA TÔI', ready: (s) => s.page.getByText(/^\d+ \/ 5$/) },
    ],
    admin: [
      { route: '/admin', heading: 'TRANG CHỦ (ADMIN)', ready: row },
      { route: '/admin/categories', heading: 'THỂ LOẠI > TÌM KIẾM', ready: row },
      { route: '/admin/categories/create', heading: 'THỂ LOẠI > ĐĂNG KÝ', ready: (s) => s.field('Mã thể loại') },
      {
        route: '/admin/categories/:id/edit',
        path: '/admin/categories/93/edit',
        heading: 'THỂ LOẠI > SỬA',
        value: ['Tên thể loại', category],
      },
      { route: '/admin/users', heading: 'NGƯỜI DÙNG > TÌM KIẾM', ready: row },
      { route: '/admin/users/create', heading: 'NGƯỜI DÙNG > ĐĂNG KÝ', ready: (s) => s.field('Email') },
      {
        route: '/admin/users/:id/edit',
        path: '/admin/users/89/edit',
        heading: 'NGƯỜI DÙNG > SỬA',
        value: ['#user-edit-name', user],
      },
      { route: '/admin/books', heading: 'SÁCH > TÌM KIẾM', ready: row },
      {
        route: '/admin/books/create',
        heading: 'SÁCH > ĐĂNG KÝ',
        ready: (s) => s.page.locator('option', { hasText: category }).first(),
        attached: true,
      },
      {
        route: '/admin/books/:id/edit',
        path: '/admin/books/93/edit',
        heading: 'SÁCH > SỬA',
        value: ['#book-edit-name', book],
      },
      { route: '/admin/loans/create', heading: 'MƯỢN SÁCH', ready: (s) => s.page.getByText(/^\d{4}-\d{2}-\d{2}$/) },
      { route: '/admin/ledger', heading: 'SỔ CÁI MƯỢN – TRẢ', ready: row },
      { route: '/admin/history', heading: 'LỊCH SỬ MƯỢN', ready: row },
      {
        route: '/admin/history/book/:bookId',
        path: '/admin/history/book/93',
        heading: 'CHI TIẾT LỊCH SỬ MƯỢN',
        ready: text(book),
      },
      {
        route: '/admin/history/user/:userId',
        path: '/admin/history/user/89',
        heading: 'CHI TIẾT LỊCH SỬ MƯỢN',
        ready: text(`GV005 – ${user}`),
      },
    ],
  };
}

async function openAll(s, role, list) {
  for (const screen of list) {
    const address = screen.path ?? screen.route;
    await s.check(`${role} mở ${address}`, async () => {
      await s.goto(address);
      await s.heading(screen.heading).waitFor();
      if (screen.ready) await screen.ready(s).waitFor({ state: screen.attached ? 'attached' : 'visible' });
    });
    if (screen.value) {
      const [target, expected] = screen.value;
      const input = target.startsWith('#') ? s.page.locator(target) : s.field(target);
      await s.equal(`${role} thấy dữ liệu ở ${address}`, () => input.inputValue(), expected);
    }
    await s.at(`${address} không bị chuyển đi`, address);
    await s.clean(`${address} không có lỗi trang, console hay API`);
  }
}

export async function run({ t, open }) {
  const list = screens();

  const source = fs.readFileSync(path.join(ROOT, 'final-frontend/src/router/index.js'), 'utf8');
  const declared = [...source.matchAll(/\bpath:\s*'([^']+)'/g)].map((match) => match[1]);
  const special = ['/', '/:pathMatch(.*)*']; // chỉ chuyển hướng, kiểm tra ở nhóm guards
  const covered = new Set([...special, ...Object.values(list).flat().map((screen) => screen.route)]);
  t.equal('Router không có màn hình nào bị bỏ sót', declared.filter((route) => !covered.has(route)).join(', '), '');
  t.check('Đọc được danh sách route', declared.length >= covered.size, { declared });

  const openBooks = list.guest.filter((screen) => screen.route.startsWith('/books'));
  await Promise.all([
    (async () => openAll(await open(), 'Khách', list.guest))(),
    (async () => {
      const s = await open();
      await s.loginAs(READER);
      await openAll(s, 'Bạn đọc', [...list.reader, ...openBooks]);
    })(),
    (async () => {
      const s = await open();
      await s.loginAs(ADMIN);
      await openAll(s, 'Thủ thư', list.admin);
    })(),
  ]);
}
