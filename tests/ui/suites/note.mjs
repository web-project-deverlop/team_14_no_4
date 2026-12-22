import { fillLoan, findInLedger, freeBook, freeStudent } from '../lib/loans.mjs';
import { ADMIN } from '../lib/session.mjs';

export const name = 'Ghi chú phiếu mượn: thu gọn và chống XSS';

const PAYLOAD = '<img src=x onerror="window.__xss=1">';
const LONG_NOTE = `${PAYLOAD} ${'Trang bìa bị rách một góc, gáy sách bong keo. '.repeat(20)}`.slice(0, 480).trim();

export async function run({ open }) {
  const student = freeStudent(1);
  const book = freeBook(1);
  const s = await open();
  await s.loginAs(ADMIN);

  await fillLoan(s, { student, book, note: LONG_NOTE });
  await s.button('Xác nhận').click();
  await s.button('Lưu phiếu mượn').click();
  await s.see('Lập phiếu có ghi chú dài', s.heading('3) HOÀN TẤT'));

  const row = await findInLedger(s, { student, book });
  const note = row.locator('.loan-note-text');
  await s.equal('Sổ cái hiện nguyên văn ghi chú có thẻ HTML', () => note.textContent(), `Ghi chú: ${LONG_NOTE}`);
  await noScript(s, 'Sổ cái');

  const lines = () =>
    note.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const box = element.getBoundingClientRect();
      const tops = [...range.getClientRects()]
        .filter((rect) => (rect.top + rect.bottom) / 2 < box.bottom) // bỏ dòng bị cắt
        .map((rect) => Math.round(rect.top));
      return new Set(tops).size;
    });
  await s.equal('Ghi chú dài chỉ hiện 2 dòng', lines, 2);
  await s.button('Xem thêm', row).click();
  await s.see('Bấm Xem thêm thì nút đổi thành Thu gọn', s.button('Thu gọn', row));
  await s.equal('Bấm Xem thêm thì hiện hết ghi chú', () =>
    note.evaluate((element) => element.scrollHeight <= element.clientHeight + 1), true);
  await s.equal('Ghi chú mở rộng dài hơn 2 dòng', async () => (await lines()) > 2, true);
  await s.button('Thu gọn', row).click();
  await s.see('Bấm Thu gọn thì có lại nút Xem thêm', s.button('Xem thêm', row));
  await s.equal('Bấm Thu gọn thì còn 2 dòng', lines, 2);

  await s.button('Trả', row).click();
  await s.see('Hộp thoại trả hiện ghi chú dạng chữ', s.dialog().getByText(PAYLOAD));
  await noScript(s, 'Hộp thoại trả');
  await s.button('Hủy', s.dialog()).click();

  await s.goto(`/admin/history/user/${student.id}`);
  await s.see('Chi tiết lịch sử hiện ghi chú dạng chữ', s.row(book.name).getByText(PAYLOAD));
  await noScript(s, 'Chi tiết lịch sử');

  await s.goto('/admin/history?mode=user');
  await s.search('Bạn đọc', student.code);
  await s.link('Chi tiết', s.row(student.code)).click();
  await s.see('Popup lịch sử hiện ghi chú dạng chữ', s.dialog().getByText(PAYLOAD));
  await noScript(s, 'Popup lịch sử');
  await s.clean('Không có lỗi trang, console hay API');
}

/** Gọi sau khi đã thấy chuỗi trên trang: không thẻ nào được tạo ra và mã không chạy. */
export async function noScript(s, where) {
  await s.equal(`${where}: thẻ img không được tạo ra và mã không chạy`, () =>
    s.page.evaluate(() => `${document.querySelectorAll('img[src="x"]').length} ${typeof window.__xss}`), '0 undefined');
}
