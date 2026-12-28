import { dateFromToday } from '../../api/lib/mysql.mjs';
import { fillLoan, findInLedger, freeBook, freeStudent } from '../lib/loans.mjs';
import { ADMIN } from '../lib/session.mjs';

export const name = 'Mượn, gia hạn, trả sách';

const NOTE = 'Bìa hơi cong ở góc phải.';

export async function run({ open }) {
  const student = freeStudent(0);
  const book = freeBook(0);
  const [today, due, renewedDue] = [0, 14, 21].map(dateFromToday);

  const s = await open();
  await s.loginAs(ADMIN);

  await s.goto('/admin/loans/create');
  s.expectHttp(422);
  await s.button('Xác nhận').click();
  await s.see('Chưa chọn bạn đọc thì báo lỗi', s.error('Hãy chọn bạn đọc.'));
  await s.see('Chưa chọn sách thì báo lỗi', s.error('Hãy chọn sách.'));

  await fillLoan(s, { student, book, note: NOTE });
  await s.equal('Hiện loại, số cuốn đang mượn và quá hạn của bạn đọc', async () =>
    (await s.page.locator('.picker-info').first().innerText()).replace(/\s+/g, ' ').trim(),
  `Loại: Sinh viên Đang mượn: ${student.open} / 5 cuốn Quá hạn: 0 phiếu Mượn tối đa: 14 ngày`);
  await s.equal('Hạn trả tự điền là hôm nay + 14 ngày', () => s.field('Hạn trả').inputValue(), due);
  await s.button('Xác nhận').click();
  await s.see('Bước 2 là xác nhận thông tin', s.heading('2) XÁC NHẬN THÔNG TIN'));
  await s.equal('Bước 2 hiện bạn đọc', () => s.field('Bạn đọc').inputValue(), `${student.display} (Sinh viên)`);
  await s.equal('Bước 2 hiện sách', () => s.field('Sách').inputValue(), `${book.name} – ${book.author}`);
  await s.equal('Bước 2 hiện vị trí kệ', () => s.field('Vị trí kệ').inputValue(), book.shelf || '(chưa ghi)');
  await s.equal('Bước 2 hiện ghi chú', () => s.field('Ghi chú').inputValue(), NOTE);
  await s.button('Lưu phiếu mượn').click();
  await s.see('Lập phiếu thành công', s.message(`Đã lập phiếu mượn: ${book.name} cho ${student.display}, hạn trả ${due}.`));
  await s.link('Mượn tiếp cho bạn đọc này').click();
  await s.see('Mượn tiếp thì về bước 1', s.heading('1) NHẬP THÔNG TIN'));
  await s.equal('Mượn tiếp thì giữ bạn đọc', () => s.field('Chọn bạn đọc').inputValue(), student.id);
  await s.equal('Mượn tiếp thì chọn lại sách', () => s.field('Chọn sách').inputValue(), '');

  const row = await findInLedger(s, { student, book });
  await s.see('Sổ cái có phiếu mới', row);
  const cells = (from, to) => async () =>
    (await row.locator('td').allInnerTexts()).slice(from, to).map((text) => text.trim()).join(' | ');
  await s.equal('Ngày mượn, hạn trả, ngày trả, gia hạn, tình trạng', cells(3, 8), `${today} | ${due} | — | 0 | Đang mượn`);
  await s.see('Sổ cái hiện ghi chú', row.getByText(`Ghi chú: ${NOTE}`, { exact: true }));
  await s.gone('Ghi chú ngắn không có nút Xem thêm', s.button('Xem thêm', row));

  await s.button('Gia hạn', row).click();
  await s.see('Hộp thoại gia hạn nêu hạn mới', s.dialog().getByText(`Gia hạn sách ${book.name} đến ${renewedDue}?`, { exact: true }));
  await s.button('Gia hạn', s.dialog()).click();
  await s.equal('Gia hạn thì hạn trả thêm 7 ngày', cells(4, 8), `${renewedDue} | — | 1 | Đang mượn`);
  await s.see('Báo gia hạn thành công', s.message('Gia hạn phiếu mượn thành công.'));
  await s.gone('Hết lượt thì không còn nút Gia hạn', s.button('Gia hạn', row));

  await s.button('Trả', row).click();
  await s.see('Hộp thoại trả nêu bạn đọc và sách', s.dialog().getByText(`Xác nhận bạn đọc ${student.name} trả sách ${book.name}?`));
  await s.button('Trả', s.dialog()).click();
  await s.equal('Trả xong thì ghi ngày trả là hôm nay', cells(5, 8), `${today} | 1 | Đã trả`);
  await s.see('Báo trả sách thành công', s.message('Xác nhận trả sách thành công.'));
  await s.gone('Trả xong thì không còn nút Trả', s.button('Trả', row));
  await s.clean('Không có lỗi trang, console hay API');
}
