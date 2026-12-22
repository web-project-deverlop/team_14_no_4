import { loginAdmin, loginAs, USER_PASSWORD } from '../lib/api_client.mjs';
import { dateFromToday, number, scalar } from '../lib/mysql.mjs';

export const name = 'Sổ mượn trả, gia hạn, trả sách';

const OPEN = 'return_actual_date IS NULL';
const countLoans = (where) => number(`SELECT COUNT(*) FROM book_transactions WHERE ${where}`);

export async function run({ t, environment }) {
  const admin = await loginAdmin(environment);
  const ledger = (query) => admin.get(`ledger.php?${query}`);
  const today = dateFromToday();

  const borrowing = countLoans(`${OPEN} AND return_plan_date >= CURDATE()`);
  const overdue = countLoans(`${OPEN} AND return_plan_date < CURDATE()`);
  const overdue4to7 = countLoans(`${OPEN} AND DATEDIFF(CURDATE(), return_plan_date) BETWEEN 4 AND 7`);
  const returned = countLoans('return_actual_date IS NOT NULL');

  const filters = [
    ['mặc định chỉ gồm phiếu chưa trả', '', borrowing + overdue],
    ['chưa trả', 'status=active', borrowing + overdue],
    ['tất cả', 'status=all', borrowing + overdue + returned],
    ['quá hạn', 'status=overdue', overdue],
    ['đã trả', 'status=returned', returned],
    ['đang mượn và đã trả', 'status=borrowing,returned', borrowing + returned],
    ['quá hạn 4-7 ngày', 'status=overdue&overdue_group=4-7', overdue4to7],
    ['đã trả, nhóm quá hạn không ảnh hưởng', 'status=returned&overdue_group=4-7', returned],
    ['đã trả và quá hạn 4-7 ngày', 'status=returned,overdue&overdue_group=4-7', returned + overdue4to7],
  ];
  for (const [label, query, expected] of filters) {
    const total = (await ledger(query)).data?.pagination?.total;
    t.equal(`lọc sổ: ${label}`, total, expected);
  }

  let r = await ledger('status=xxx');
  t.check('trạng thái lạ bị từ chối', r.status === 422, r);
  r = await ledger('from_date=2026-12-20&to_date=2026-12-01');
  t.check(
    'khoảng ngày mượn ngược bị từ chối',
    r.status === 422 &&
      JSON.stringify(r).includes('Ngày mượn từ phải trước hoặc bằng ngày mượn đến.'),
    r,
  );
  r = await admin.get('loan.php?action=readers');
  t.check('màn lập phiếu nhận ngày hiện tại từ máy chủ', r.data?.today === today, r.data?.today);

  const items = [
    ...(await ledger('status=overdue&per_page=20')).data.items,
    ...(await ledger('status=borrowing&per_page=20')).data.items,
  ];
  const renewable = items.find((item) => item.can_renew);
  const overdueItem = items.find((item) => item.return_plan_date < today);
  if (!renewable || !overdueItem) {
    throw new Error('Dữ liệu mẫu thiếu phiếu gia hạn được hoặc phiếu quá hạn.');
  }
  t.check(
    'chỉ phiếu gia hạn được mới có hạn trả mới',
    items.every((item) => Boolean(item.can_renew) === Boolean(item.new_return_plan_date)),
  );

  const renew = (id) => admin.post(`ledger.php?action=renew&id=${id}`, { id });
  const giveBack = (id) => admin.post(`ledger.php?action=return&id=${id}`, { id });
  const cannotRenew = (response) =>
    response.status >= 400 && response.message === 'Phiếu không đủ điều kiện gia hạn.';

  r = await renew(renewable.id);
  t.check(
    'gia hạn đúng tới hạn trả đã báo trước',
    r.status === 200 &&
      scalar(`SELECT return_plan_date FROM book_transactions WHERE id = ${renewable.id}`) ===
        renewable.new_return_plan_date,
    r,
  );
  r = await renew(renewable.id);
  t.check('gia hạn lần hai bị chặn', cannotRenew(r), r);
  r = await renew(overdueItem.id);
  t.check('gia hạn phiếu quá hạn bị chặn', cannotRenew(r), r);

  r = await giveBack(overdueItem.id);
  t.check('trả sách thành công', r.status === 200, r);
  r = await giveBack(overdueItem.id);
  t.check('trả sách lần hai bị chặn', r.status >= 400, r);

  const reader = await loginAs(environment, 'sv001@example.com', USER_PASSWORD);
  r = await reader.get('my_books.php');
  const nearest = scalar(`
    SELECT COALESCE(MIN(return_plan_date), '') FROM book_transactions
    WHERE ${OPEN} AND user_id = (SELECT id FROM users WHERE email = 'sv001@example.com')`);
  t.check(
    'sách của tôi hiện đúng hạn trả gần nhất',
    JSON.stringify(r).includes(`"nearest_due_date":${nearest ? `"${nearest}"` : 'null'}`),
    r,
  );

  r = await admin.get('dashboard.php');
  t.check('bảng điều khiển tải được', r.status === 200, r);
}
