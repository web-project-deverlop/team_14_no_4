import { quote, rows, scalar } from '../../api/lib/mysql.mjs';
import { ADMIN } from '../lib/session.mjs';

export const name = 'Sách: thêm, sửa, xóa';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
export const png = (name) => ({ name, mimeType: 'image/png', buffer: PNG });
/** Đuôi png nhưng nội dung là chữ. */
export const fakePng = { name: 'gia-mao.png', mimeType: 'image/png', buffer: Buffer.from('không phải ảnh') };

/** Lỗi hiện ngay tại trường có nhãn `label`. */
export const fieldError = (s, label) => () =>
  s.page.locator('.fr').filter({ has: s.field(label) }).getByRole('alert').innerText();

/** Ảnh đã tải và giải mã được, không phải ảnh vỡ. */
export const imageLoaded = (s, name, image) =>
  s.equal(name, () => image.evaluate((element) => element.complete && element.naturalWidth > 0), true);

/** Chữ trong các ô của một dòng, trừ ô chỉ có ảnh và ô thao tác. */
export const cells = (row) => async () =>
  (await row.locator('td:not(.act)').allInnerTexts())
    .map((text) => text.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .join(' | ');

const BOOK = {
  'Tên sách': 'Kiểm thử giao diện từ đầu',
  'Tác giả': 'Lê Thử, Trần Nghiệm',
  'Nhà xuất bản': 'NXB Kiểm Thử',
  'Năm xuất bản': '2024',
  'Vị trí kệ': 'Z9-01',
  'Số lượng': '3',
  'Mô tả': 'Dòng một.\nDòng hai.',
};
const TITLE = BOOK['Tên sách'];
const ISBN = '9786040099994';
const NEW_TITLE = 'Kiểm thử giao diện, bản sửa';
const OLD_BOOK = 'Sách đã từng cho mượn (UI)';
const FOUND_ONE = 'Số sách tìm thấy: 1';

/** Sách và bạn đọc riêng của nhóm này; phiếu duy nhất đã trả xong. */
function createBorrowedBook() {
  rows(`INSERT INTO users (type, name, user_code, email, password, status)
    SELECT 2, 'Bạn Đọc Của Sách', 'UIBOOK', 'ui.sach@example.com', password, 1 FROM users WHERE id = 1`);
  rows(`INSERT INTO books (category_id, name, author, quantity) VALUES (93, ${quote(OLD_BOOK)}, 'Tác giả cũ', 3)`);
  addLoan('CURDATE() - INTERVAL 10 DAY');
}

function addLoan(returned) {
  rows(`INSERT INTO book_transactions
      (book_id, user_id, borrowed_date, return_plan_date, return_actual_date, lend_admin_id, return_admin_id)
    SELECT b.id, u.id, CURDATE() - INTERVAL 12 DAY, CURDATE() + INTERVAL 2 DAY, ${returned}, 1, ${returned === 'NULL' ? 'NULL' : 1}
    FROM books b, users u WHERE b.name = ${quote(OLD_BOOK)} AND u.user_code = 'UIBOOK'`);
}

export async function run({ t, environment, open }) {
  createBorrowedBook();
  await Promise.all([lifecycle({ t, environment, s: await open() }), borrowed({ t, s: await open() })]);
}

async function lifecycle({ t, environment, s }) {
  await s.loginAs(ADMIN);
  await s.goto('/admin/books/create');

  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.equal('Chưa chọn thể loại', fieldError(s, 'Thể loại'), 'Hãy chọn thể loại.');
  await s.equal('Chưa nhập tên sách', fieldError(s, 'Tên sách'), 'Hãy nhập tên sách.');
  await s.equal('Chưa nhập tác giả', fieldError(s, 'Tác giả'), 'Hãy nhập tác giả.');
  await s.equal('Chưa nhập số lượng', fieldError(s, 'Số lượng'), 'Hãy nhập số lượng.');

  await s.field('Thể loại').selectOption('Công nghệ thông tin');
  for (const [label, value] of Object.entries(BOOK)) await s.field(label).fill(value);
  await s.field('ISBN').fill('123');
  await s.field('Năm xuất bản').fill('1899');
  await s.field('Số lượng').fill('1000');
  await s.field('Ảnh bìa').setInputFiles(fakePng);
  s.expectHttp(422); // dữ liệu sách
  s.expectHttp(422); // ảnh bìa
  await s.button('Xác nhận').click();
  await s.equal('ISBN sai độ dài', fieldError(s, 'ISBN'), 'ISBN phải gồm 10 hoặc 13 chữ số.');
  await s.equal('Năm xuất bản trước 1900', fieldError(s, 'Năm xuất bản'), 'Năm xuất bản không hợp lệ.');
  await s.equal('Số lượng quá 999', fieldError(s, 'Số lượng'), 'Số lượng phải là số nguyên từ 1 đến 999.');
  await s.equal('Ảnh bìa không phải ảnh thật', fieldError(s, 'Ảnh bìa'), 'Ảnh bìa phải là jpg, jpeg, png và không quá 2MB.');
  await s.equal('Báo lỗi thì giữ tên sách đã nhập', () => s.field('Tên sách').inputValue(), TITLE);

  await s.field('Năm xuất bản').fill(BOOK['Năm xuất bản']);
  await s.field('Số lượng').fill(BOOK['Số lượng']);
  await s.field('Ảnh bìa').setInputFiles(png('bia.png'));
  await s.field('ISBN').fill('978-604-323650-1'); // Lập trình PHP căn bản
  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.equal('ISBN trùng, dù nhập có gạch ngang', fieldError(s, 'ISBN'), 'ISBN đã tồn tại.');

  await s.field('ISBN').fill('978-604-009999-4');
  await s.button('Xác nhận').click();
  await s.see('Bước 2 là xác nhận thông tin', s.heading('2) XÁC NHẬN THÔNG TIN'));
  const values = async () => {
    const entries = [];
    for (const label of Object.keys(BOOK)) entries.push([label, await s.field(label).inputValue()]);
    return JSON.stringify(Object.fromEntries(entries));
  };
  const isbnDigits = async () => (await s.field('ISBN').inputValue()).replaceAll('-', '');
  await s.equal('Bước 2 hiện đúng các giá trị đã nhập', values, JSON.stringify(BOOK));
  await s.equal('Bước 2 hiện tên thể loại', () => s.field('Thể loại').inputValue(), 'Công nghệ thông tin');
  await s.equal('Bước 2 hiện ISBN', isbnDigits, ISBN);
  await imageLoaded(s, 'Bước 2 hiện ảnh bìa đã chọn', s.page.getByAltText('Ảnh bìa đã chọn'));

  await s.button('Sửa lại').click();
  await s.see('Sửa lại thì về bước 1', s.heading('1) NHẬP THÔNG TIN'));
  await s.equal('Sửa lại thì giữ các giá trị', values, JSON.stringify(BOOK));
  await s.equal('Sửa lại thì giữ ISBN', isbnDigits, ISBN);
  await s.equal('Sửa lại thì giữ thể loại', () =>
    s.field('Thể loại').evaluate((select) => select.selectedOptions[0].text.trim()), 'Công nghệ thông tin');
  await s.see('Sửa lại thì giữ ảnh bìa', s.page.getByText('bia.png', { exact: true }));
  t.equal('Chưa bấm Đăng ký thì chưa lưu sách', scalar(`SELECT COUNT(*) FROM books WHERE isbn = '${ISBN}'`), '0');
  await s.button('Xác nhận').click();
  await s.button('Đăng ký').click();
  await s.see('Bước 3 là hoàn tất', s.heading('3) HOÀN TẤT'));
  await s.see('Thêm sách thành công', s.message('Bạn đã đăng ký thành công sách.'));

  await s.goto('/admin/books');
  await s.see('Sách mới đứng đầu danh sách', s.page.locator('table.lst tbody tr').first().getByText(TITLE, { exact: true }));
  for (const [label, keyword] of [['tên', TITLE], ['tác giả', 'Trần Nghiệm'], ['NXB', 'NXB Kiểm Thử'], ['ISBN', ISBN]]) {
    await s.search('Từ khóa', keyword);
    await s.see(`Tìm theo ${label} ra đúng một sách`, s.page.getByText(FOUND_ONE, { exact: true }));
    await s.equal(`Tìm theo ${label} ra sách vừa thêm`, cells(s.row(TITLE)),
      `1 | ${TITLE} ISBN ${ISBN} | ${BOOK['Tác giả']} | Công nghệ thông tin | Z9-01 | 3 | 0 | Còn 3`);
  }

  const thumbnail = s.page.getByTitle(`Xem ảnh bìa của ${TITLE}`);
  await imageLoaded(s, 'Danh sách hiện ảnh bìa', thumbnail.locator('img'));
  await thumbnail.click();
  await s.see('Bấm ảnh thì mở hộp XEM ẢNH', s.dialog().getByText('XEM ẢNH', { exact: true }));
  await imageLoaded(s, 'Hộp XEM ẢNH hiện ảnh', s.dialog().locator('img'));
  await s.dialog().getByText('Đóng', { exact: true }).click();
  await s.gone('Nút Đóng đóng hộp ảnh', s.dialog());
  await thumbnail.click();
  await s.dialog().getByText('×', { exact: true }).click();
  await s.gone('Nút × đóng hộp ảnh', s.dialog());
  await thumbnail.click();
  await s.dialog().click({ position: { x: 5, y: 5 } });
  await s.gone('Bấm ra ngoài đóng hộp ảnh', s.dialog());

  const cover = scalar(`SELECT cover FROM books WHERE isbn = '${ISBN}'`);
  t.check('Tệp ảnh bìa được lưu', environment.uploadExists('cover', cover), cover);

  await s.link('Sửa', s.row(TITLE)).click();
  await s.equal('Màn hình sửa nạp đúng dữ liệu', values, JSON.stringify(BOOK));
  await imageLoaded(s, 'Màn hình sửa hiện ảnh bìa hiện tại', s.page.getByAltText('Ảnh bìa hiện tại'));
  await s.field('Tên sách').fill('');
  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.equal('Sửa mà bỏ trống tên thì báo lỗi', fieldError(s, 'Tên sách'), 'Hãy nhập tên sách.');
  await s.field('Tên sách').fill(NEW_TITLE);
  await s.field('Số lượng').fill('4');
  await s.button('Xác nhận').click();
  await s.see('Sửa cũng có bước xác nhận', s.heading('2) XÁC NHẬN THÔNG TIN'));
  await s.equal('Bước xác nhận hiện tên mới', () => s.field('Tên sách').inputValue(), NEW_TITLE);
  await s.button('Cập nhật').click();
  await s.see('Sửa sách thành công', s.message('Bạn đã cập nhật thành công sách.'));

  await s.goto('/admin/books');
  await s.search('Từ khóa', ISBN);
  const row = s.row(NEW_TITLE);
  await s.equal('Danh sách hiện dữ liệu mới', cells(row),
    `1 | ${NEW_TITLE} ISBN ${ISBN} | ${BOOK['Tác giả']} | Công nghệ thông tin | Z9-01 | 4 | 0 | Còn 4`);
  await imageLoaded(s, 'Không chọn ảnh mới thì giữ ảnh cũ', row.locator('img'));

  await s.button('Xóa', row).click();
  await s.see('Hộp thoại hỏi trước khi xóa sách', s.dialog().getByText(/^Bạn có chắc chắn muốn xóa sách .*Kiểm thử giao diện, bản sửa.*\?$/));
  await s.button('Hủy', s.dialog()).click();
  await s.gone('Bấm Hủy thì đóng hộp thoại', s.dialog());
  await s.see('Bấm Hủy thì sách vẫn còn', row);
  await s.button('Xóa', row).click();
  await s.button('Xóa', s.dialog()).click();
  await s.see('Xóa xong thì không tìm thấy sách', s.page.getByText('Không tìm thấy sách nào.', { exact: true }));
  await s.gone('Dòng sách đã xóa biến mất', row);
  t.check('Xóa sách thì xóa luôn tệp ảnh bìa', cover !== '' && !environment.uploadExists('cover', cover), cover);
  await s.clean('Thêm, sửa, xóa sách: không có lỗi trang, console hay API');
}

async function borrowed({ t, s }) {
  await s.loginAs(ADMIN);
  await s.goto('/admin/books');
  await s.search('Từ khóa', OLD_BOOK);
  await s.see('Tìm thấy sách đã từng cho mượn', s.page.getByText(FOUND_ONE, { exact: true }));
  const row = s.row(OLD_BOOK);
  await s.button('Xóa', row).click();
  s.expectHttp(409);
  await s.button('Xóa', s.dialog()).click();
  await s.see('Không xóa được sách có lịch sử mượn, dù đã trả', s.error('Sách đã có lịch sử mượn, không thể xóa.'));
  await s.see('Sách có lịch sử mượn vẫn còn', row);
  t.equal('Sách có lịch sử mượn vẫn còn trong CSDL', scalar(`SELECT COUNT(*) FROM books WHERE name = ${quote(OLD_BOOK)}`), '1');

  addLoan('NULL');
  addLoan('NULL');
  await s.button('Tìm kiếm').click();
  await s.equal('Số lượng, đang mượn, còn lại', async () =>
    (await row.locator('td').allInnerTexts()).slice(6, 9).map((text) => text.trim()).join(' | '), '3 | 2 | Còn 1');
  await s.link('Sửa', row).click();
  await s.equal('Mở sửa sách đang được mượn', () => s.field('Tên sách').inputValue(), OLD_BOOK);
  await s.field('Số lượng').fill('1');
  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.equal('Số lượng không được nhỏ hơn số đang mượn', fieldError(s, 'Số lượng'),
    'Đang có 2 cuốn được mượn, số lượng không được nhỏ hơn 2.');
  await s.clean('Sách có phiếu mượn: không có lỗi trang, console hay API');
}
