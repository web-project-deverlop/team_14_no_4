import { loginAdmin } from '../lib/api_client.mjs';
import { number, quote, raceAgainstLock, rows, scalar } from '../lib/mysql.mjs';

export const name = 'Thể loại';

const countCategories = () => number('SELECT COUNT(*) FROM categories');
/** Dòng thể loại trong CSDL: "mã|tên|thứ tự" (chuỗi rỗng nếu không có). */
const stored = (id) =>
  scalar(`SELECT CONCAT_WS('|', code, name, sort_order) FROM categories WHERE id = ${id}`);
const MISSING_ID = 999999;

export async function run({ t, environment }) {
  const admin = await loginAdmin(environment);
  await checkSearch(t, admin);
  const id = await checkCreate(t, admin);
  await checkInvalidInput(t, admin, id);
  await checkEdit(t, admin, id);
  await checkConcurrentSave(t, admin);
  await checkDelete(t, admin, id);
}

async function checkSearch(t, admin) {
  // Tên có ký tự đại diện của LIKE và dấu nháy; "50 phần trăm" chỉ khớp nếu % không được xử lý.
  rows(`INSERT INTO categories (code, name, sort_order) VALUES
    ('TKA', 'Giảm 50% giá', 1), ('TKB', 'Giảm 50 phần trăm giá', 2),
    ('TKC', 'mã_sách', 3), ('TKD', 'Sách của O''Brien', 4)`);

  const keywords = [
    ['không lọc', ''],
    ['theo mã', 'CNTT1'],
    ['theo tên tiếng Việt', 'Ngoại ngữ'],
    ['ký tự % chỉ khớp đúng dấu %', '50% giá'],
    ['ký tự _ chỉ khớp đúng dấu _', '_'],
    ['dấu nháy đơn', "O'Brien"],
    ['chuỗi kiểu SQL injection', "' OR '1'='1"],
    ['không có kết quả', 'không có thể loại này'],
  ];
  for (const [label, keyword] of keywords) {
    // LOCATE so khớp nguyên văn, không có ký tự đại diện.
    const where =
      keyword === ''
        ? 'TRUE'
        : `LOCATE(${quote(keyword)}, c.code) > 0 OR LOCATE(${quote(keyword)}, c.name) > 0`;
    const expected = rows(`
      SELECT c.id, c.code, c.name, c.sort_order,
        (SELECT COUNT(*) FROM books b WHERE b.category_id = c.id)
      FROM categories c WHERE ${where} ORDER BY c.id DESC`);

    const items = [];
    let page = 1;
    let r;
    do {
      r = await admin.get(`category.php?q=${encodeURIComponent(keyword)}&per_page=20&page=${page}`);
      items.push(...(r.data?.items ?? []));
    } while (page++ < (r.data?.pagination?.total_pages ?? 0));
    const actual = items.map((c) => [c.id, c.code, c.name, c.sort_order, c.book_count].map(String));
    t.check(
      `tìm thể loại: ${label} (${expected.length} kết quả, mới nhất trước, đúng số đầu sách)`,
      r.status === 200 &&
        r.data.pagination.total === expected.length &&
        JSON.stringify(actual) === JSON.stringify(expected),
      { status: r.status, tổng: r.data?.pagination?.total, nhận: actual.slice(0, 3), mong_đợi: expected.slice(0, 3) },
    );
  }

  let r = await admin.get('category.php');
  t.check(
    'danh sách thể loại mặc định 10 dòng mỗi trang',
    r.data?.items?.length === 10 && r.data.pagination.per_page === 10,
    r,
  );
  r = await admin.get('category.php?per_page=15');
  t.check('danh sách thể loại không nhận 15 dòng mỗi trang', r.status === 422, r);
}

async function checkCreate(t, admin) {
  // Đúng 10 và 50 ký tự; tên toàn chữ có dấu để phát hiện đếm byte thay vì đếm ký tự.
  const data = { code: 'ABCDE12345', name: 'ộ'.repeat(50), sort_order: 0 };
  const before = countCategories();
  let r = await admin.post('category.php?action=validate', data);
  t.check(
    'bước xác nhận thể loại hợp lệ và chưa lưu gì',
    r.status === 200 && countCategories() === before,
    r,
  );

  r = await admin.post('category.php', data);
  const id = r.data?.id;
  if (!id) throw new Error(`Không tạo được thể loại: HTTP ${r.status} ${r.message}`);
  t.check(
    'tạo được thể loại ở giá trị biên (mã 10, tên 50 ký tự, thứ tự 0)',
    r.status === 201 &&
      r.message === 'Bạn đã đăng ký thành công thể loại.' &&
      countCategories() === before + 1 &&
      stored(id) === `${data.code}|${data.name}|0`,
    r,
  );
  return id;
}

async function checkInvalidInput(t, admin, id) {
  const [[otherCode, otherName]] = rows('SELECT code, name FROM categories ORDER BY id LIMIT 1');
  const badOrder = 'Thứ tự phải là số nguyên từ 0 đến 999.';
  const badCode = 'Mã chỉ gồm chữ in hoa và số.';
  const cases = [
    ['mã để trống', 'code', '', 'Hãy nhập mã thể loại.'],
    ['mã toàn khoảng trắng', 'code', '   ', 'Hãy nhập mã thể loại.'],
    ['mã dài 11 ký tự', 'code', 'A'.repeat(11), 'Không nhập quá 10 ký tự.'],
    ['mã chữ thường', 'code', 'abc', badCode],
    ['mã có dấu tiếng Việt', 'code', 'ĐT', badCode],
    ['mã có ký tự đặc biệt', 'code', 'A-1', badCode],
    ['mã trùng', 'code', otherCode, 'Mã thể loại đã tồn tại.'],
    ['tên để trống', 'name', '', 'Hãy nhập tên thể loại.'],
    ['tên dài 51 ký tự', 'name', 'a'.repeat(51), 'Không nhập quá 50 ký tự.'],
    ['tên trùng', 'name', otherName, 'Tên thể loại đã tồn tại.'],
    ['thứ tự để trống', 'sort_order', '', 'Hãy nhập thứ tự.'],
    ['thứ tự -1', 'sort_order', -1, badOrder],
    ['thứ tự 1000', 'sort_order', 1000, badOrder],
    ['thứ tự 1.5', 'sort_order', 1.5, badOrder],
    ['thứ tự là chữ', 'sort_order', 'abc', badOrder],
  ];
  const steps = [
    (body) => admin.post('category.php?action=validate', body),
    (body) => admin.post('category.php', body),
    (body) => admin.post(`category.php?action=validate&id=${id}`, body),
    (body) => admin.put(`category.php?id=${id}`, body),
  ];
  const count = countCategories();
  const original = stored(id);
  for (const [label, field, value, message] of cases) {
    const body = { code: 'MOI1', name: 'Tên mới', sort_order: 1, [field]: value };
    const responses = [];
    for (const send of steps) responses.push(await send(body));
    const wrong = responses.find(
      (r) =>
        r.status !== 422 || r.errors?.[field] !== message || Object.keys(r.errors).length !== 1,
    );
    t.check(`${label} bị từ chối khi đăng ký và khi sửa (cả xác nhận và lưu)`, !wrong, wrong);
  }

  const r = await admin.post('category.php', { code: '', name: '', sort_order: '' });
  t.check(
    'để trống cả ba trường thì báo lỗi ở cả ba',
    r.status === 422 && ['code', 'name', 'sort_order'].every((field) => r.errors?.[field]),
    r,
  );
  t.check(
    'các lần bị từ chối không thêm hay đổi thể loại nào',
    countCategories() === count && stored(id) === original,
    { trước: [count, original], sau: [countCategories(), stored(id)] },
  );
}

async function checkEdit(t, admin, id) {
  const original = stored(id);
  const [code] = original.split('|');
  const data = { code, name: 'Tên đã sửa', sort_order: 999 }; // giữ nguyên mã của chính nó
  let r = await admin.post(`category.php?action=validate&id=${id}`, data);
  t.check(
    'bước xác nhận khi sửa nhận mã của chính thể loại đó và chưa lưu gì',
    r.status === 200 && stored(id) === original,
    r,
  );
  const others = `SELECT SUM(CRC32(CONCAT_WS('|', id, code, name, sort_order)))
    FROM categories WHERE id <> ${id}`;
  const othersBefore = scalar(others);
  r = await admin.put(`category.php?id=${id}`, data);
  t.check(
    'sửa được thể loại, không ảnh hưởng thể loại khác',
    r.status === 200 &&
      r.message === 'Bạn đã cập nhật thành công thể loại.' &&
      stored(id) === `${code}|Tên đã sửa|999` &&
      scalar(others) === othersBefore,
    r,
  );
  r = await admin.get(`category.php?id=${id}`);
  t.check(
    'màn sửa tải đúng dữ liệu đã lưu',
    [r.data?.code, r.data?.name, r.data?.sort_order].join('|') === stored(id),
    r.data,
  );
}

async function checkConcurrentSave(t, admin) {
  // Người khác lưu cùng mã sau khi request này đã qua bước kiểm tra trùng.
  const [r] = await raceAgainstLock({
    lockSql: "INSERT INTO categories (code, name, sort_order) VALUES ('DUA1', 'Đua một', 1)",
    requests: [() => admin.post('category.php', { code: 'DUA1', name: 'Đua hai', sort_order: 1 })],
  });
  t.check(
    'hai người lưu đồng thời cùng mã: người sau nhận lỗi trùng mã',
    r.status === 422 &&
      r.errors?.code === 'Mã thể loại đã tồn tại.' &&
      number("SELECT COUNT(*) FROM categories WHERE code = 'DUA1'") === 1,
    r,
  );
}

async function checkDelete(t, admin, id) {
  const inUse = 'Thể loại đang có sách, không thể xóa.';
  const used = scalar('SELECT category_id FROM books ORDER BY id LIMIT 1');
  let r = await admin.delete(`category.php?id=${used}`);
  t.check(
    'không xóa được thể loại đang có sách',
    r.status === 409 && r.message === inUse && stored(used) !== '',
    r,
  );

  [r] = await raceAgainstLock({
    lockSql: `INSERT INTO books (category_id, name, author) VALUES (${id}, 'Sách vừa thêm', 'x')`,
    requests: [() => admin.delete(`category.php?id=${id}`)],
  });
  t.check(
    'không xóa được thể loại vừa được thêm sách đồng thời',
    r.status === 409 && r.message === inUse && stored(id) !== '',
    r,
  );

  rows(`DELETE FROM books WHERE category_id = ${id}`);
  const before = countCategories();
  r = await admin.delete(`category.php?id=${id}`);
  t.check(
    'xóa được thể loại không có sách, chỉ xóa đúng một bản ghi',
    r.status === 200 && stored(id) === '' && countCategories() === before - 1,
    r,
  );

  const data = { code: 'MOI2', name: 'Tên mới 2', sort_order: 1 };
  for (const [label, send] of [
    ['xem', () => admin.get(`category.php?id=${MISSING_ID}`)],
    ['xác nhận sửa', () => admin.post(`category.php?action=validate&id=${MISSING_ID}`, data)],
    ['sửa', () => admin.put(`category.php?id=${MISSING_ID}`, data)],
    ['xóa', () => admin.delete(`category.php?id=${MISSING_ID}`)],
    ['xóa lần hai', () => admin.delete(`category.php?id=${id}`)],
  ]) {
    r = await send();
    t.check(`${label} thể loại không tồn tại trả về 404`, r.status === 404, r);
  }
}
