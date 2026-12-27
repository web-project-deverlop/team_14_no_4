<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/loan_rule.php';

// Model chi truy van CSDL bang PDO prepared statements; khong doc $_GET/$_POST/$_SESSION va khong goi json_response().
class TransactionModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    /**
     * Tong hop lich su muon (No13) theo sach (mode = 'book') hoac theo ban doc (mode = 'user').
     *
     * @param array{book: string, reader: string, from_date: ?string, to_date: ?string} $filters
     * @param array{page: int, per_page: int, offset: int} $pagination
     */
    public function searchHistorySummary(string $mode, array $filters, array $pagination): array
    {
        [$whereSql, $params] = $this->buildHistoryFilterClause($filters);

        $baseFrom = ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' INNER JOIN users u ON u.id = bt.user_id';

        if ($mode === 'user') {
            $countSql = 'SELECT COUNT(DISTINCT bt.user_id)' . $baseFrom . $whereSql;
            $countStmt = $this->db->prepare($countSql);
            $this->bindFilterParams($countStmt, $params);
            $countStmt->execute();
            $total = (int) $countStmt->fetchColumn();

            $totalPages = max(1, (int) ceil($total / $pagination['per_page']));
            $page = min($pagination['page'], $totalPages);
            $offset = ($page - 1) * $pagination['per_page'];

            $listSql = 'SELECT'
                . ' u.id AS user_id,'
                . ' u.user_code AS user_code,'
                . ' u.name AS user_name,'
                . ' u.type AS user_type,'
                . ' COUNT(bt.id) AS borrow_count,'
                . ' SUM(CASE WHEN bt.return_actual_date IS NULL THEN 1 ELSE 0 END) AS borrowing_count,'
                . ' SUM(CASE WHEN bt.return_actual_date IS NOT NULL AND bt.return_actual_date > bt.return_plan_date THEN 1 ELSE 0 END) AS late_return_count,'
                . ' MAX(bt.borrowed_date) AS last_borrowed_date'
                . $baseFrom
                . $whereSql
                . ' GROUP BY u.id, u.user_code, u.name, u.type'
                . ' ORDER BY borrow_count DESC, last_borrowed_date DESC, u.id ASC'
                . ' LIMIT :limit OFFSET :offset';

            $listStmt = $this->db->prepare($listSql);
            $this->bindFilterParams($listStmt, $params);
            $listStmt->bindValue(':limit', $pagination['per_page'], PDO::PARAM_INT);
            $listStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $listStmt->execute();

            $items = array_map([$this, 'normalizeUserSummaryRow'], $listStmt->fetchAll());
        } else {
            $countSql = 'SELECT COUNT(DISTINCT bt.book_id)' . $baseFrom . $whereSql;
            $countStmt = $this->db->prepare($countSql);
            $this->bindFilterParams($countStmt, $params);
            $countStmt->execute();
            $total = (int) $countStmt->fetchColumn();

            $totalPages = max(1, (int) ceil($total / $pagination['per_page']));
            $page = min($pagination['page'], $totalPages);
            $offset = ($page - 1) * $pagination['per_page'];

            $listSql = 'SELECT'
                . ' b.id AS book_id,'
                . ' b.name AS book_name,'
                . ' b.isbn AS isbn,'
                . ' c.name AS category_name,'
                . ' COUNT(bt.id) AS borrow_count,'
                . ' SUM(CASE WHEN bt.return_actual_date IS NULL THEN 1 ELSE 0 END) AS borrowing_count,'
                . ' SUM(CASE WHEN bt.return_actual_date IS NOT NULL AND bt.return_actual_date > bt.return_plan_date THEN 1 ELSE 0 END) AS late_return_count,'
                . ' MAX(bt.borrowed_date) AS last_borrowed_date'
                . $baseFrom
                . $whereSql
                . ' GROUP BY b.id, b.name, b.isbn, c.name'
                . ' ORDER BY borrow_count DESC, last_borrowed_date DESC, b.id ASC'
                . ' LIMIT :limit OFFSET :offset';

            $listStmt = $this->db->prepare($listSql);
            $this->bindFilterParams($listStmt, $params);
            $listStmt->bindValue(':limit', $pagination['per_page'], PDO::PARAM_INT);
            $listStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
            $listStmt->execute();

            $items = array_map([$this, 'normalizeBookSummaryRow'], $listStmt->fetchAll());
        }

        return [
            'mode' => $mode,
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'per_page' => $pagination['per_page'],
                'total' => $total,
                'total_pages' => $totalPages,
            ],
        ];
    }

    /**
     * Lay thong tin dau sach cho tieu de trang chi tiet lich su muon.
     */
    public function findBookTarget(int $bookId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT b.id, b.name, b.isbn, b.author, b.publisher, b.publish_year, b.shelf, b.quantity, c.name AS category_name'
            . ' FROM books b'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' WHERE b.id = :id'
            . ' LIMIT 1'
        );
        $stmt->bindValue(':id', $bookId, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch();

        if ($row === false) {
            return null;
        }

        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'isbn' => $row['isbn'] === null ? null : (string) $row['isbn'],
            'author' => (string) $row['author'],
            'publisher' => (string) $row['publisher'],
            'publish_year' => $row['publish_year'] === null ? null : (int) $row['publish_year'],
            'shelf' => (string) $row['shelf'],
            'quantity' => (int) $row['quantity'],
            'category_name' => (string) $row['category_name'],
        ];
    }

    /**
     * Lay thong tin ban doc cho tieu de trang chi tiet lich su muon.
     */
    public function findUserTarget(int $userId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, user_code, name, type, email, status'
            . ' FROM users'
            . ' WHERE id = :id'
            . ' LIMIT 1'
        );
        $stmt->bindValue(':id', $userId, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch();

        if ($row === false) {
            return null;
        }

        $type = (int) $row['type'];
        $userCode = $row['user_code'] === null ? null : (string) $row['user_code'];
        $name = (string) $row['name'];

        return [
            'id' => (int) $row['id'],
            'user_code' => $userCode,
            'name' => $name,
            'display_name' => $this->formatUserDisplay($userCode, $name),
            'type' => $type,
            'type_label' => $this->formatUserTypeLabel($type),
            'email' => (string) $row['email'],
            'status' => (int) $row['status'],
        ];
    }

    /**
     * Lay danh sach chi tiet phieu muon theo sach (targetType = 'book') hoac theo ban doc (targetType = 'user').
     *
     * @param array{book: string, reader: string, from_date: ?string, to_date: ?string} $filters
     * @param array{page: int, per_page: int, offset: int} $pagination
     */
    public function findHistoryDetail(
        string $targetType,
        int $targetId,
        array $filters,
        array $pagination,
        ?string $today = null
    ): array {
        $todayDate = $today ?? (new DateTimeImmutable('today'))->format('Y-m-d');
        $effectiveFilters = [
            'book' => $targetType === 'user' ? $filters['book'] : '',
            'reader' => $targetType === 'book' ? $filters['reader'] : '',
            'from_date' => $filters['from_date'],
            'to_date' => $filters['to_date'],
        ];

        $conditions = [
            $targetType === 'user' ? 'bt.user_id = :target_id' : 'bt.book_id = :target_id',
        ];
        [$filterConditions, $params] = $this->collectHistoryConditions($effectiveFilters);
        $allConditions = array_merge($conditions, $filterConditions);
        $whereSql = ' WHERE ' . implode(' AND ', $allConditions);

        $baseFrom = ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' INNER JOIN users u ON u.id = bt.user_id';

        $summarySql = 'SELECT'
            . ' COUNT(bt.id) AS borrow_count,'
            . ' COALESCE(SUM(CASE WHEN bt.return_actual_date IS NULL THEN 1 ELSE 0 END), 0) AS borrowing_count,'
            . ' COALESCE(SUM(CASE WHEN bt.return_actual_date IS NOT NULL AND bt.return_actual_date > bt.return_plan_date THEN 1 ELSE 0 END), 0) AS late_return_count'
            . $baseFrom
            . $whereSql;

        $summaryStmt = $this->db->prepare($summarySql);
        $summaryStmt->bindValue(':target_id', $targetId, PDO::PARAM_INT);
        $this->bindFilterParams($summaryStmt, $params);
        $summaryStmt->execute();
        $summaryRow = $summaryStmt->fetch() ?: [
            'borrow_count' => 0,
            'borrowing_count' => 0,
            'late_return_count' => 0,
        ];

        $total = (int) $summaryRow['borrow_count'];
        $totalPages = max(1, (int) ceil($total / $pagination['per_page']));
        $page = min($pagination['page'], $totalPages);
        $offset = ($page - 1) * $pagination['per_page'];

        $listSql = 'SELECT'
            . ' bt.id,'
            . ' bt.book_id,'
            . ' b.name AS book_name,'
            . ' b.isbn AS book_isbn,'
            . ' c.name AS category_name,'
            . ' bt.user_id,'
            . ' u.user_code AS user_code,'
            . ' u.name AS user_name,'
            . ' u.type AS user_type,'
            . ' bt.borrowed_date,'
            . ' bt.return_plan_date,'
            . ' bt.return_actual_date,'
            . ' bt.renew_count,'
            . ' bt.description,'
            . ' DATEDIFF(:today, bt.return_plan_date) AS overdue_days,'
            . ' CASE WHEN bt.return_actual_date IS NOT NULL THEN DATEDIFF(bt.return_actual_date, bt.return_plan_date) ELSE NULL END AS late_days'
            . $baseFrom
            . $whereSql
            . ' ORDER BY bt.borrowed_date DESC, bt.id DESC'
            . ' LIMIT :limit OFFSET :offset';

        $listStmt = $this->db->prepare($listSql);
        $listStmt->bindValue(':today', $todayDate, PDO::PARAM_STR);
        $listStmt->bindValue(':target_id', $targetId, PDO::PARAM_INT);
        $this->bindFilterParams($listStmt, $params);
        $listStmt->bindValue(':limit', $pagination['per_page'], PDO::PARAM_INT);
        $listStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $listStmt->execute();

        return [
            'summary' => [
                'borrow_count' => $total,
                'borrowing_count' => (int) $summaryRow['borrowing_count'],
                'late_return_count' => (int) $summaryRow['late_return_count'],
            ],
            'items' => array_map([$this, 'normalizeDetailRow'], $listStmt->fetchAll()),
            'pagination' => [
                'page' => $page,
                'per_page' => $pagination['per_page'],
                'total' => $total,
                'total_pages' => $totalPages,
            ],
        ];
    }

    /**
     * Tim ban doc dang hoat dong (status = 1) kem han muc va han tra mac dinh (No11).
     */
    public function searchActiveReadersForLoan(string $q, string $today, int $limit = 15): array
    {
        $limit = max(1, min($limit, 100));
        $keyword = trim($q);

        $where = ['u.status = 1'];
        $params = [];

        if ($keyword !== '') {
            $pattern = '%' . $this->escapeLike($keyword) . '%';
            $where[] = "(u.name LIKE :q_name ESCAPE '!' OR COALESCE(u.user_code, '') LIKE :q_code ESCAPE '!' OR u.email LIKE :q_email ESCAPE '!')";
            $params[':q_name'] = $pattern;
            $params[':q_code'] = $pattern;
            $params[':q_email'] = $pattern;
        }

        $sql = 'SELECT'
            . ' u.id,'
            . ' u.user_code,'
            . ' u.name,'
            . ' u.email,'
            . ' u.type,'
            . ' u.status,'
            . ' COUNT(bt.id) AS open_loans_count,'
            . ' COALESCE(SUM(CASE WHEN bt.id IS NOT NULL AND bt.return_plan_date < :today THEN 1 ELSE 0 END), 0) AS overdue_loans_count'
            . ' FROM users u'
            . ' LEFT JOIN book_transactions bt ON bt.user_id = u.id AND bt.return_actual_date IS NULL'
            . ' WHERE ' . implode(' AND ', $where)
            . ' GROUP BY u.id, u.user_code, u.name, u.email, u.type, u.status'
            . ' ORDER BY u.name ASC, u.id ASC'
            . ' LIMIT :limit';

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':today', $today, PDO::PARAM_STR);
        $this->bindFilterParams($stmt, $params);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        $rulesCache = [];
        $items = [];

        foreach ($stmt->fetchAll() as $row) {
            $type = (int) $row['type'];
            if (!isset($rulesCache[$type])) {
                $rulesCache[$type] = loan_rule_get_by_user_type($this->db, $type);
            }
            $rule = $rulesCache[$type];
            $maxBooks = (int) $rule['max_books'];
            $openLoans = (int) $row['open_loans_count'];
            $overdueLoans = (int) $row['overdue_loans_count'];
            $status = (int) $row['status'];
            $userCode = $row['user_code'] === null ? null : (string) $row['user_code'];
            $name = (string) $row['name'];

            $blockReason = '';
            if ($status !== 1) {
                $blockReason = 'Tài khoản bạn đọc không hoạt động.';
            } elseif ($overdueLoans > 0) {
                $blockReason = 'Bạn đọc đang có ' . $overdueLoans . ' sách quá hạn, cần trả trước khi mượn thêm.';
            } elseif ($openLoans >= $maxBooks) {
                $blockReason = 'Bạn đọc đã mượn đủ ' . $maxBooks . ' cuốn.';
            }

            $items[] = [
                'id' => (int) $row['id'],
                'user_code' => $userCode,
                'name' => $name,
                'display_name' => $this->formatUserDisplay($userCode, $name),
                'email' => (string) $row['email'],
                'type' => $type,
                'type_label' => $this->formatUserTypeLabel($type),
                'open_loans_count' => $openLoans,
                'overdue_loans_count' => $overdueLoans,
                'rule' => $rule,
                'remaining_quota' => max(0, $maxBooks - $openLoans),
                'default_due_date' => loan_rule_default_due_date($today, (int) $rule['loan_days']),
                'can_borrow' => $blockReason === '',
                'block_reason' => $blockReason,
            ];
        }

        return $items;
    }

    /**
     * Tim sach con cuon trong kho (available_count > 0) de lap phieu muon (No11).
     */
    public function searchAvailableBooksForLoan(string $q, int $limit = 15): array
    {
        $limit = max(1, min($limit, 100));
        $keyword = trim($q);

        $whereSql = '';
        $params = [];

        if ($keyword !== '') {
            $pattern = '%' . $this->escapeLike($keyword) . '%';
            $isbnCompact = preg_replace('/[\s-]+/', '', $keyword);
            $isbnPattern = ($isbnCompact !== null && $isbnCompact !== '')
                ? ('%' . $this->escapeLike($isbnCompact) . '%')
                : $pattern;

            $whereSql = " WHERE (b.name LIKE :q_name ESCAPE '!' OR b.author LIKE :q_author ESCAPE '!' OR REPLACE(COALESCE(b.isbn, ''), '-', '') LIKE :q_isbn ESCAPE '!')";
            $params[':q_name'] = $pattern;
            $params[':q_author'] = $pattern;
            $params[':q_isbn'] = $isbnPattern;
        }

        $sql = 'SELECT'
            . ' b.id,'
            . ' b.isbn,'
            . ' b.name,'
            . ' b.author,'
            . ' c.name AS category_name,'
            . ' b.shelf,'
            . ' b.quantity,'
            . ' b.cover,'
            . ' COUNT(bt.id) AS borrowed_count,'
            . ' (b.quantity - COUNT(bt.id)) AS available_count'
            . ' FROM books b'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' LEFT JOIN book_transactions bt ON bt.book_id = b.id AND bt.return_actual_date IS NULL'
            . $whereSql
            . ' GROUP BY b.id, b.isbn, b.name, b.author, c.name, b.shelf, b.quantity, b.cover'
            . ' HAVING (b.quantity - COUNT(bt.id)) > 0'
            . ' ORDER BY b.name ASC, b.id ASC'
            . ' LIMIT :limit';

        $stmt = $this->db->prepare($sql);
        $this->bindFilterParams($stmt, $params);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        $items = [];
        foreach ($stmt->fetchAll() as $row) {
            $items[] = [
                'id' => (int) $row['id'],
                'isbn' => $row['isbn'] === null ? null : (string) $row['isbn'],
                'name' => (string) $row['name'],
                'author' => (string) $row['author'],
                'category_name' => (string) $row['category_name'],
                'shelf' => (string) $row['shelf'],
                'quantity' => (int) $row['quantity'],
                'borrowed_count' => (int) $row['borrowed_count'],
                'available_count' => (int) $row['available_count'],
                'cover' => (string) $row['cover'],
            ];
        }

        return $items;
    }

    /**
     * Kiem tra du 4 dieu kien nghiep vu va du lieu buoc 1 -> buoc 2 khi lap phieu muon (No11).
     */
    public function validateLoanCreation(
        int $userId,
        int $bookId,
        ?string $returnPlanDate,
        string $description,
        string $today
    ): array {
        $errors = [];

        $userStmt = $this->db->prepare(
            'SELECT id, user_code, name, email, type, status FROM users WHERE id = :id LIMIT 1'
        );
        $userStmt->bindValue(':id', $userId, PDO::PARAM_INT);
        $userStmt->execute();
        $userRow = $userStmt->fetch();

        $rule = null;
        $openLoans = 0;
        $overdueLoans = 0;

        if ($userRow === false) {
            $errors['user_id'] = 'Tài khoản bạn đọc không hoạt động.';
        } else {
            $userStatus = (int) $userRow['status'];
            $userType = (int) $userRow['type'];
            $rule = loan_rule_get_by_user_type($this->db, $userType);
            $counts = loan_rule_count_user_open_loans($this->db, $userId, $today);
            $openLoans = $counts['open_loans'];
            $overdueLoans = $counts['overdue_loans'];

            if ($userStatus !== 1) {
                $errors['user_id'] = 'Tài khoản bạn đọc không hoạt động.';
            } elseif ($overdueLoans > 0) {
                $errors['user_id'] = 'Bạn đọc đang có ' . $overdueLoans . ' sách quá hạn, cần trả trước khi mượn thêm.';
            } elseif ($openLoans >= (int) $rule['max_books']) {
                $errors['user_id'] = 'Bạn đọc đã mượn đủ ' . (int) $rule['max_books'] . ' cuốn.';
            }
        }

        $bookStmt = $this->db->prepare(
            'SELECT b.id, b.isbn, b.name, b.author, b.shelf, b.quantity, b.cover, c.name AS category_name'
            . ' FROM books b'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' WHERE b.id = :id'
            . ' LIMIT 1'
        );
        $bookStmt->bindValue(':id', $bookId, PDO::PARAM_INT);
        $bookStmt->execute();
        $bookRow = $bookStmt->fetch();

        $borrowedCount = 0;
        $availableCount = 0;

        if ($bookRow === false) {
            $errors['book_id'] = 'Không tìm thấy đầu sách.';
        } else {
            $borrowedCount = $this->countOpenLoansByBook($bookId);
            $availableCount = (int) $bookRow['quantity'] - $borrowedCount;

            if ($userRow !== false && $this->countOpenLoansOfBookByUser($userId, $bookId) > 0) {
                $errors['book_id'] = 'Bạn đọc đang mượn sách này.';
            } elseif ($availableCount <= 0) {
                $errors['book_id'] = 'Sách đã được mượn hết.';
            }
        }

        $dueDate = $this->validateReturnPlanDate($returnPlanDate, $today, $rule, $errors);
        $cleanDescription = $this->validateLoanDescription($description, $errors);

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu lập phiếu mượn không hợp lệ.', $errors);
        }

        $userCode = $userRow['user_code'] === null ? null : (string) $userRow['user_code'];
        $userName = (string) $userRow['name'];
        $userType = (int) $userRow['type'];

        return [
            'user' => [
                'id' => (int) $userRow['id'],
                'user_code' => $userCode,
                'name' => $userName,
                'display_name' => $this->formatUserDisplay($userCode, $userName),
                'email' => (string) $userRow['email'],
                'type' => $userType,
                'type_label' => $this->formatUserTypeLabel($userType),
                'open_loans_count' => $openLoans,
                'overdue_loans_count' => $overdueLoans,
                'remaining_quota' => max(0, (int) $rule['max_books'] - $openLoans),
            ],
            'book' => [
                'id' => (int) $bookRow['id'],
                'isbn' => $bookRow['isbn'] === null ? null : (string) $bookRow['isbn'],
                'name' => (string) $bookRow['name'],
                'author' => (string) $bookRow['author'],
                'category_name' => (string) $bookRow['category_name'],
                'shelf' => (string) $bookRow['shelf'],
                'quantity' => (int) $bookRow['quantity'],
                'borrowed_count' => $borrowedCount,
                'available_count' => $availableCount,
                'cover' => (string) $bookRow['cover'],
            ],
            'rule' => $rule,
            'borrowed_date' => $today,
            'return_plan_date' => $dueDate,
            'description' => $cleanDescription,
        ];
    }

    /**
     * Lap phieu muon nguyen tu trong transaction + SELECT ... FOR UPDATE (No11).
     */
    public function createLoanAtomic(
        int $userId,
        int $bookId,
        int $adminId,
        ?string $returnPlanDate,
        string $description,
        string $today
    ): array {
        $inputErrors = [];
        $cleanDescription = $this->validateLoanDescription($description, $inputErrors);
        $this->validateReturnPlanDate($returnPlanDate, $today, null, $inputErrors);

        if ($inputErrors !== []) {
            throw new ApiException(422, 'Dữ liệu lập phiếu mượn không hợp lệ.', $inputErrors);
        }

        $this->db->beginTransaction();
        try {
            $bookStmt = $this->db->prepare('SELECT * FROM books WHERE id = :book_id FOR UPDATE');
            $bookStmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
            $bookStmt->execute();
            $bookRow = $bookStmt->fetch();

            $userStmt = $this->db->prepare('SELECT * FROM users WHERE id = :user_id FOR UPDATE');
            $userStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
            $userStmt->execute();
            $userRow = $userStmt->fetch();

            if ($userRow === false) {
                throw new ApiException(422, 'Dữ liệu lập phiếu mượn không hợp lệ.', [
                    'user_id' => 'Tài khoản bạn đọc không hoạt động.',
                ]);
            }

            if ($bookRow === false) {
                throw new ApiException(422, 'Dữ liệu lập phiếu mượn không hợp lệ.', [
                    'book_id' => 'Không tìm thấy đầu sách.',
                ]);
            }

            if ((int) $userRow['status'] !== 1) {
                throw new ApiException(409, 'Tài khoản bạn đọc không hoạt động.', [
                    'user_id' => 'Tài khoản bạn đọc không hoạt động.',
                ]);
            }

            $rule = loan_rule_get_by_user_type($this->db, (int) $userRow['type']);
            $dueDate = $this->validateReturnPlanDate($returnPlanDate, $today, $rule, $inputErrors);
            if ($dueDate === null) {
                throw new ApiException(422, 'Dữ liệu lập phiếu mượn không hợp lệ.', $inputErrors);
            }

            $counts = loan_rule_count_user_open_loans($this->db, $userId, $today);
            $openLoans = $counts['open_loans'];
            $overdueLoans = $counts['overdue_loans'];

            if ($overdueLoans > 0) {
                $msg = 'Bạn đọc đang có ' . $overdueLoans . ' sách quá hạn, cần trả trước khi mượn thêm.';
                throw new ApiException(409, $msg, ['user_id' => $msg]);
            }

            if ($openLoans >= (int) $rule['max_books']) {
                $msg = 'Bạn đọc đã mượn đủ ' . (int) $rule['max_books'] . ' cuốn.';
                throw new ApiException(409, $msg, ['user_id' => $msg]);
            }

            if ($this->countOpenLoansOfBookByUser($userId, $bookId) > 0) {
                $msg = 'Bạn đọc đang mượn sách này.';
                throw new ApiException(409, $msg, ['book_id' => $msg]);
            }

            $borrowedCount = $this->countOpenLoansByBook($bookId);
            if (((int) $bookRow['quantity'] - $borrowedCount) <= 0) {
                $msg = 'Sách đã được mượn hết.';
                throw new ApiException(409, $msg, ['book_id' => $msg]);
            }

            $insertStmt = $this->db->prepare(
                'INSERT INTO book_transactions'
                . ' (book_id, user_id, borrowed_date, return_plan_date, return_actual_date, renew_count, lend_admin_id, return_admin_id, description)'
                . ' VALUES (:book_id, :user_id, :borrowed_date, :return_plan_date, NULL, 0, :lend_admin_id, NULL, :description)'
            );
            $insertStmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
            $insertStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
            $insertStmt->bindValue(':borrowed_date', $today, PDO::PARAM_STR);
            $insertStmt->bindValue(':return_plan_date', $dueDate, PDO::PARAM_STR);
            $insertStmt->bindValue(':lend_admin_id', $adminId, PDO::PARAM_INT);
            $insertStmt->bindValue(':description', $cleanDescription, PDO::PARAM_STR);
            $insertStmt->execute();

            $txId = (int) $this->db->lastInsertId();
            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }

        $created = $this->findTransactionDetailById($txId, $today);
        if ($created === null) {
            throw new ApiException(500, 'Không thể tải lại thông tin phiếu mượn vừa tạo.');
        }

        return $created;
    }

    /**
     * Tra cuu so cai muon - tra (No12) voi 5 bo loc va 4 nhom qua han.
     *
     * @param array{statuses?: list<string>, overdue_group?: string, book?: string, reader?: string, from_date?: ?string, to_date?: ?string} $filters
     * @param array{page: int, per_page: int, offset: int} $pagination
     */
    public function searchLedger(array $filters, array $pagination, string $today): array
    {
        $statuses = $filters['statuses'] ?? ['borrowing', 'overdue'];
        $overdueGroup = isset($filters['overdue_group']) && is_string($filters['overdue_group'])
            ? trim($filters['overdue_group'])
            : '';
        $bookFilter = isset($filters['book']) && is_string($filters['book']) ? trim($filters['book']) : '';
        $readerFilter = isset($filters['reader']) && is_string($filters['reader']) ? trim($filters['reader']) : '';
        $fromDate = isset($filters['from_date']) && is_string($filters['from_date']) && trim($filters['from_date']) !== ''
            ? trim($filters['from_date'])
            : null;
        $toDate = isset($filters['to_date']) && is_string($filters['to_date']) && trim($filters['to_date']) !== ''
            ? trim($filters['to_date'])
            : null;

        [$statusSql, $statusParams] = $this->buildLedgerStatusClause($statuses, $overdueGroup, $today);
        $conditions = $statusSql === '' ? [] : [$statusSql];

        [$historyConds, $historyParams] = $this->collectHistoryConditions([
            'book' => $bookFilter,
            'reader' => $readerFilter,
            'from_date' => $fromDate,
            'to_date' => $toDate,
        ], true);

        $allConditions = array_merge($conditions, $historyConds);
        $allParams = array_merge($statusParams, $historyParams);
        $whereSql = $allConditions === [] ? '' : (' WHERE ' . implode(' AND ', $allConditions));

        $baseFrom = ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' INNER JOIN users u ON u.id = bt.user_id';

        $countStmt = $this->db->prepare('SELECT COUNT(bt.id)' . $baseFrom . $whereSql);
        $this->bindFilterParams($countStmt, $allParams);
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $perPage = (int) $pagination['per_page'];
        $totalPages = max(1, (int) ceil($total / $perPage));
        $page = max(1, min((int) $pagination['page'], $totalPages));
        $offset = ($page - 1) * $perPage;

        $listSql = 'SELECT'
            . ' bt.id,'
            . ' bt.book_id,'
            . ' b.name AS book_name,'
            . ' b.isbn AS book_isbn,'
            . ' c.name AS category_name,'
            . ' bt.user_id,'
            . ' u.user_code AS user_code,'
            . ' u.name AS user_name,'
            . ' u.type AS user_type,'
            . ' bt.borrowed_date,'
            . ' bt.return_plan_date,'
            . ' bt.return_actual_date,'
            . ' bt.renew_count,'
            . ' bt.lend_admin_id,'
            . ' bt.return_admin_id,'
            . ' bt.description,'
            . ' DATEDIFF(:today_select, bt.return_plan_date) AS overdue_days,'
            . ' CASE WHEN bt.return_actual_date IS NOT NULL THEN DATEDIFF(bt.return_actual_date, bt.return_plan_date) ELSE NULL END AS late_days'
            . $baseFrom
            . $whereSql
            . ' ORDER BY bt.return_plan_date ASC, bt.id ASC'
            . ' LIMIT :limit OFFSET :offset';

        $listStmt = $this->db->prepare($listSql);
        $listStmt->bindValue(':today_select', $today, PDO::PARAM_STR);
        $this->bindFilterParams($listStmt, $allParams);
        $listStmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $listStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $listStmt->execute();

        $rulesCache = [];
        $items = [];
        foreach ($listStmt->fetchAll() as $row) {
            $items[] = $this->enrichRowWithRenewInfo($row, $today, $rulesCache);
        }

        $overdueStmt = $this->db->prepare(
            'SELECT'
            . ' COALESCE(SUM(CASE WHEN DATEDIFF(:t1, return_plan_date) BETWEEN 1 AND 3 THEN 1 ELSE 0 END), 0) AS g_1_3,'
            . ' COALESCE(SUM(CASE WHEN DATEDIFF(:t2, return_plan_date) BETWEEN 4 AND 7 THEN 1 ELSE 0 END), 0) AS g_4_7,'
            . ' COALESCE(SUM(CASE WHEN DATEDIFF(:t3, return_plan_date) BETWEEN 8 AND 14 THEN 1 ELSE 0 END), 0) AS g_8_14,'
            . ' COALESCE(SUM(CASE WHEN DATEDIFF(:t4, return_plan_date) > 14 THEN 1 ELSE 0 END), 0) AS g_gt_14,'
            . ' COUNT(*) AS total_overdue'
            . ' FROM book_transactions'
            . ' WHERE return_actual_date IS NULL AND return_plan_date < :t5'
        );
        $overdueStmt->bindValue(':t1', $today, PDO::PARAM_STR);
        $overdueStmt->bindValue(':t2', $today, PDO::PARAM_STR);
        $overdueStmt->bindValue(':t3', $today, PDO::PARAM_STR);
        $overdueStmt->bindValue(':t4', $today, PDO::PARAM_STR);
        $overdueStmt->bindValue(':t5', $today, PDO::PARAM_STR);
        $overdueStmt->execute();
        $og = $overdueStmt->fetch() ?: [
            'g_1_3' => 0,
            'g_4_7' => 0,
            'g_8_14' => 0,
            'g_gt_14' => 0,
            'total_overdue' => 0,
        ];

        return [
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => $totalPages,
            ],
            'filters' => [
                'status' => implode(',', $statuses),
                'overdue_group' => in_array('overdue', $statuses, true) ? $overdueGroup : '',
                'book' => $bookFilter,
                'reader' => $readerFilter,
                'from_date' => $fromDate,
                'to_date' => $toDate,
            ],
            'overdue_counts' => [
                '1-3' => (int) $og['g_1_3'],
                '4-7' => (int) $og['g_4_7'],
                '8-14' => (int) $og['g_8_14'],
                '>14' => (int) $og['g_gt_14'],
                'total_overdue' => (int) $og['total_overdue'],
            ],
        ];
    }

    /**
     * Ghi nhan tra sach nguyen tu, chong tra lap (No12).
     */
    public function returnLoanAtomic(int $txId, int $adminId, string $today): array
    {
        $existsStmt = $this->db->prepare('SELECT id FROM book_transactions WHERE id = :id LIMIT 1');
        $existsStmt->bindValue(':id', $txId, PDO::PARAM_INT);
        $existsStmt->execute();
        if ($existsStmt->fetch() === false) {
            throw new ApiException(404, 'Không tìm thấy phiếu mượn.');
        }

        $updateStmt = $this->db->prepare(
            'UPDATE book_transactions'
            . ' SET return_actual_date = :today, return_admin_id = :admin_id'
            . ' WHERE id = :id AND return_actual_date IS NULL'
        );
        $updateStmt->bindValue(':today', $today, PDO::PARAM_STR);
        $updateStmt->bindValue(':admin_id', $adminId, PDO::PARAM_INT);
        $updateStmt->bindValue(':id', $txId, PDO::PARAM_INT);
        $updateStmt->execute();

        if ($updateStmt->rowCount() === 0) {
            throw new ApiException(409, 'Phiếu đã được trả trước đó.');
        }

        $updated = $this->findTransactionDetailById($txId, $today);
        if ($updated === null) {
            throw new ApiException(500, 'Không thể tải lại thông tin phiếu mượn sau khi trả.');
        }

        return $updated;
    }

    /**
     * Gia han phieu muon trong transaction + FOR UPDATE (dung chung No12 Admin va No18 Ban doc).
     */
    public function renewLoanAtomic(int $txId, ?int $onlyUserId, string $today): array
    {
        $this->db->beginTransaction();
        try {
            $lockStmt = $this->db->prepare(
                'SELECT bt.*, u.type AS user_type, u.status AS user_status'
                . ' FROM book_transactions bt'
                . ' INNER JOIN users u ON u.id = bt.user_id'
                . ' WHERE bt.id = :id'
                . ' FOR UPDATE'
            );
            $lockStmt->bindValue(':id', $txId, PDO::PARAM_INT);
            $lockStmt->execute();
            $tx = $lockStmt->fetch();

            if ($tx === false) {
                throw new ApiException(404, 'Không tìm thấy phiếu mượn.');
            }

            if ($onlyUserId !== null && (int) $tx['user_id'] !== $onlyUserId) {
                throw new ApiException(403, 'Bạn không có quyền gia hạn phiếu mượn của người khác.');
            }

            $rule = loan_rule_get_by_user_type($this->db, (int) $tx['user_type']);
            $check = loan_rule_can_renew($tx, $rule, $today);

            if (!$check['allowed'] || $check['new_return_plan_date'] === null) {
                throw new ApiException(422, 'Phiếu không đủ điều kiện gia hạn.', [
                    'id' => $check['reason'],
                ]);
            }

            $updateSql = 'UPDATE book_transactions'
                . ' SET return_plan_date = :new_date, renew_count = renew_count + 1'
                . ' WHERE id = :id AND return_actual_date IS NULL'
                . ' AND return_plan_date >= :today_due AND renew_count < :max_renew';
            if ($onlyUserId !== null) {
                $updateSql .= ' AND user_id = :uid';
            }

            $updateStmt = $this->db->prepare($updateSql);
            $updateStmt->bindValue(':new_date', $check['new_return_plan_date'], PDO::PARAM_STR);
            $updateStmt->bindValue(':id', $txId, PDO::PARAM_INT);
            $updateStmt->bindValue(':today_due', $today, PDO::PARAM_STR);
            $updateStmt->bindValue(':max_renew', (int) $rule['max_renew'], PDO::PARAM_INT);
            if ($onlyUserId !== null) {
                $updateStmt->bindValue(':uid', $onlyUserId, PDO::PARAM_INT);
            }
            $updateStmt->execute();

            if ($updateStmt->rowCount() !== 1) {
                throw new ApiException(409, 'Phiếu không đủ điều kiện gia hạn.');
            }

            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }

        $updated = $this->findTransactionDetailById($txId, $today);
        if ($updated === null) {
            throw new ApiException(500, 'Không thể tải lại thông tin phiếu mượn sau khi gia hạn.');
        }

        return $updated;
    }

    /**
     * Tai lai chi tiet mot phieu muon kem trang thai gia han / tra sach.
     */
    public function findTransactionDetailById(int $txId, string $today): ?array
    {
        $sql = 'SELECT'
            . ' bt.id,'
            . ' bt.book_id,'
            . ' b.name AS book_name,'
            . ' b.isbn AS book_isbn,'
            . ' c.name AS category_name,'
            . ' bt.user_id,'
            . ' u.user_code AS user_code,'
            . ' u.name AS user_name,'
            . ' u.type AS user_type,'
            . ' bt.borrowed_date,'
            . ' bt.return_plan_date,'
            . ' bt.return_actual_date,'
            . ' bt.renew_count,'
            . ' bt.lend_admin_id,'
            . ' bt.return_admin_id,'
            . ' bt.description,'
            . ' DATEDIFF(:today, bt.return_plan_date) AS overdue_days,'
            . ' CASE WHEN bt.return_actual_date IS NOT NULL THEN DATEDIFF(bt.return_actual_date, bt.return_plan_date) ELSE NULL END AS late_days'
            . ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' INNER JOIN users u ON u.id = bt.user_id'
            . ' WHERE bt.id = :id'
            . ' LIMIT 1';

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':today', $today, PDO::PARAM_STR);
        $stmt->bindValue(':id', $txId, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch();

        if ($row === false) {
            return null;
        }

        $rulesCache = [];
        return $this->enrichRowWithRenewInfo($row, $today, $rulesCache);
    }

    /**
     * Du lieu trang Sach cua toi (No18): 3 the KPI, danh sach dang muon va lich su da tra (phan trang co dinh 10).
     */
    public function getUserMyBooks(int $userId, int $historyPage, string $today): array
    {
        $userStmt = $this->db->prepare('SELECT id, type FROM users WHERE id = :id LIMIT 1');
        $userStmt->bindValue(':id', $userId, PDO::PARAM_INT);
        $userStmt->execute();
        $userRow = $userStmt->fetch();

        if ($userRow === false) {
            throw new ApiException(404, 'Không tìm thấy bạn đọc.');
        }

        $rule = loan_rule_get_by_user_type($this->db, (int) $userRow['type']);

        $activeSql = 'SELECT'
            . ' bt.id,'
            . ' bt.book_id,'
            . ' b.name AS book_name,'
            . ' b.isbn AS book_isbn,'
            . ' b.author AS book_author,'
            . ' b.cover AS book_cover,'
            . ' c.name AS category_name,'
            . ' bt.user_id,'
            . ' u.user_code AS user_code,'
            . ' u.name AS user_name,'
            . ' u.type AS user_type,'
            . ' bt.borrowed_date,'
            . ' bt.return_plan_date,'
            . ' bt.return_actual_date,'
            . ' bt.renew_count,'
            . ' bt.description,'
            . ' DATEDIFF(:today_1, bt.return_plan_date) AS overdue_days,'
            . ' DATEDIFF(bt.return_plan_date, :today_2) AS days_until_due,'
            . ' NULL AS late_days'
            . ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' INNER JOIN users u ON u.id = bt.user_id'
            . ' WHERE bt.user_id = :user_id AND bt.return_actual_date IS NULL'
            . ' ORDER BY bt.return_plan_date ASC, bt.id ASC';

        $activeStmt = $this->db->prepare($activeSql);
        $activeStmt->bindValue(':today_1', $today, PDO::PARAM_STR);
        $activeStmt->bindValue(':today_2', $today, PDO::PARAM_STR);
        $activeStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $activeStmt->execute();

        $rulesCache = [(int) $userRow['type'] => $rule];
        $activeLoans = [];
        $overdueCount = 0;
        $nearestDueDate = null;

        foreach ($activeStmt->fetchAll() as $row) {
            $item = $this->enrichRowWithRenewInfo($row, $today, $rulesCache);
            $daysUntilDue = (int) $row['days_until_due'];
            $item['book_author'] = (string) $row['book_author'];
            $item['book_cover'] = (string) $row['book_cover'];
            $item['days_until_due'] = $daysUntilDue;

            if ($item['status_code'] === 'overdue') {
                $overdueCount += 1;
            } elseif ($daysUntilDue === 0) {
                $item['status_label'] = 'Hết hạn hôm nay';
            } elseif ($daysUntilDue > 0 && $daysUntilDue <= 3) {
                $item['status_label'] = 'Còn ' . $daysUntilDue . ' ngày';
            }

            if ($nearestDueDate === null || $item['return_plan_date'] < $nearestDueDate) {
                $nearestDueDate = $item['return_plan_date'];
            }

            $activeLoans[] = $item;
        }

        $countHistoryStmt = $this->db->prepare(
            'SELECT COUNT(*) FROM book_transactions WHERE user_id = :user_id AND return_actual_date IS NOT NULL'
        );
        $countHistoryStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $countHistoryStmt->execute();
        $historyTotal = (int) $countHistoryStmt->fetchColumn();

        $perPage = 10;
        $totalPages = max(1, (int) ceil($historyTotal / $perPage));
        $page = max(1, min($historyPage, $totalPages));
        $offset = ($page - 1) * $perPage;

        $historySql = 'SELECT'
            . ' bt.id,'
            . ' bt.book_id,'
            . ' b.name AS book_name,'
            . ' b.isbn AS book_isbn,'
            . ' b.author AS book_author,'
            . ' c.name AS category_name,'
            . ' bt.user_id,'
            . ' u.user_code AS user_code,'
            . ' u.name AS user_name,'
            . ' u.type AS user_type,'
            . ' bt.borrowed_date,'
            . ' bt.return_plan_date,'
            . ' bt.return_actual_date,'
            . ' bt.renew_count,'
            . ' bt.description,'
            . ' 0 AS overdue_days,'
            . ' DATEDIFF(bt.return_actual_date, bt.return_plan_date) AS late_days'
            . ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN categories c ON c.id = b.category_id'
            . ' INNER JOIN users u ON u.id = bt.user_id'
            . ' WHERE bt.user_id = :user_id AND bt.return_actual_date IS NOT NULL'
            . ' ORDER BY bt.return_actual_date DESC, bt.id DESC'
            . ' LIMIT :limit OFFSET :offset';

        $historyStmt = $this->db->prepare($historySql);
        $historyStmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $historyStmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $historyStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $historyStmt->execute();

        $returnedItems = [];
        foreach ($historyStmt->fetchAll() as $row) {
            $item = $this->normalizeDetailRow($row);
            $item['book_author'] = (string) $row['book_author'];
            $item['result_label'] = $item['status_code'] === 'returned_late'
                ? 'Trả muộn ' . $item['days_diff'] . ' ngày'
                : 'Đúng hạn';
            $returnedItems[] = $item;
        }

        return [
            'today' => $today,
            'rule' => $rule,
            'summary' => [
                'borrowing_count' => count($activeLoans),
                'max_books' => (int) $rule['max_books'],
                'overdue_count' => $overdueCount,
                'nearest_due_date' => $nearestDueDate,
            ],
            'active_loans' => $activeLoans,
            'returned_history' => [
                'items' => $returnedItems,
                'pagination' => [
                    'page' => $page,
                    'per_page' => $perPage,
                    'total' => $historyTotal,
                    'total_pages' => $totalPages,
                ],
            ],
        ];
    }

    /**
     * Tong quan hom nay cho Trang chu Admin (4 the KPI + Top 5 phieu qua han lau nhat).
     */
    public function getAdminDashboard(string $today): array
    {
        $bookStats = $this->db->query(
            'SELECT COUNT(*) AS book_titles, COALESCE(SUM(quantity), 0) AS book_copies FROM books'
        )->fetch() ?: ['book_titles' => 0, 'book_copies' => 0];

        $loanStatsStmt = $this->db->prepare(
            'SELECT'
            . ' COUNT(*) AS borrowing_count,'
            . ' COALESCE(SUM(CASE WHEN return_plan_date < :t1 THEN 1 ELSE 0 END), 0) AS overdue_count,'
            . ' COALESCE(SUM(CASE WHEN return_plan_date >= :t2 AND return_plan_date <= DATE_ADD(:t3, INTERVAL 3 DAY) THEN 1 ELSE 0 END), 0) AS due_soon_count'
            . ' FROM book_transactions'
            . ' WHERE return_actual_date IS NULL'
        );
        $loanStatsStmt->bindValue(':t1', $today, PDO::PARAM_STR);
        $loanStatsStmt->bindValue(':t2', $today, PDO::PARAM_STR);
        $loanStatsStmt->bindValue(':t3', $today, PDO::PARAM_STR);
        $loanStatsStmt->execute();
        $loanStats = $loanStatsStmt->fetch() ?: [
            'borrowing_count' => 0,
            'overdue_count' => 0,
            'due_soon_count' => 0,
        ];

        $topOverdueStmt = $this->db->prepare(
            'SELECT'
            . ' bt.id,'
            . ' bt.book_id,'
            . ' b.name AS book_name,'
            . ' b.isbn AS book_isbn,'
            . ' bt.user_id,'
            . ' u.user_code AS user_code,'
            . ' u.name AS user_name,'
            . ' u.type AS user_type,'
            . ' bt.borrowed_date,'
            . ' bt.return_plan_date,'
            . ' DATEDIFF(:today_diff, bt.return_plan_date) AS overdue_days'
            . ' FROM book_transactions bt'
            . ' INNER JOIN books b ON b.id = bt.book_id'
            . ' INNER JOIN users u ON u.id = bt.user_id'
            . ' WHERE bt.return_actual_date IS NULL AND bt.return_plan_date < :today_where'
            . ' ORDER BY bt.return_plan_date ASC, bt.id ASC'
            . ' LIMIT 5'
        );
        $topOverdueStmt->bindValue(':today_diff', $today, PDO::PARAM_STR);
        $topOverdueStmt->bindValue(':today_where', $today, PDO::PARAM_STR);
        $topOverdueStmt->execute();

        $topOverdue = [];
        foreach ($topOverdueStmt->fetchAll() as $row) {
            $userCode = $row['user_code'] === null ? null : (string) $row['user_code'];
            $userName = (string) $row['user_name'];
            $userType = (int) $row['user_type'];
            $overdueDays = max(1, (int) $row['overdue_days']);

            $topOverdue[] = [
                'id' => (int) $row['id'],
                'book_id' => (int) $row['book_id'],
                'book_name' => (string) $row['book_name'],
                'book_isbn' => $row['book_isbn'] === null ? null : (string) $row['book_isbn'],
                'user_id' => (int) $row['user_id'],
                'user_code' => $userCode,
                'user_name' => $userName,
                'user_display' => $this->formatUserDisplay($userCode, $userName),
                'user_type' => $userType,
                'user_type_label' => $this->formatUserTypeLabel($userType),
                'borrowed_date' => (string) $row['borrowed_date'],
                'return_plan_date' => (string) $row['return_plan_date'],
                'overdue_days' => $overdueDays,
            ];
        }

        return [
            'today' => $today,
            'kpis' => [
                'book_titles' => (int) $bookStats['book_titles'],
                'book_copies' => (int) $bookStats['book_copies'],
                'borrowing_count' => (int) $loanStats['borrowing_count'],
                'overdue_count' => (int) $loanStats['overdue_count'],
                'due_soon_count' => (int) $loanStats['due_soon_count'],
            ],
            'top_overdue' => $topOverdue,
        ];
    }

    /**
     * @param array<int, array{user_type: int, max_books: int, loan_days: int, renew_days: int, max_renew: int}> $rulesCache
     */
    private function enrichRowWithRenewInfo(array $row, string $today, array &$rulesCache): array
    {
        $normalized = $this->normalizeDetailRow($row);
        $userType = (int) $row['user_type'];

        if (!isset($rulesCache[$userType])) {
            $rulesCache[$userType] = loan_rule_get_by_user_type($this->db, $userType);
        }
        $rule = $rulesCache[$userType];
        $renewCheck = loan_rule_can_renew($row, $rule, $today);

        $normalized['lend_admin_id'] = isset($row['lend_admin_id']) ? (int) $row['lend_admin_id'] : null;
        $normalized['return_admin_id'] = isset($row['return_admin_id']) && $row['return_admin_id'] !== null
            ? (int) $row['return_admin_id']
            : null;
        $normalized['can_return'] = $normalized['return_actual_date'] === null;
        $normalized['can_renew'] = $renewCheck['allowed'];
        $normalized['renew_block_reason'] = $renewCheck['reason'];
        $normalized['new_return_plan_date'] = $renewCheck['new_return_plan_date'];
        $normalized['max_renew'] = (int) $rule['max_renew'];
        $normalized['renew_days'] = (int) $rule['renew_days'];

        return $normalized;
    }

    /**
     * @param list<string> $statuses
     * @return array{0: string, 1: array<string, string>}
     */
    private function buildLedgerStatusClause(array $statuses, string $overdueGroup, string $today): array
    {
        $branches = [];
        $params = [];

        if (in_array('borrowing', $statuses, true)) {
            $branches[] = '(bt.return_actual_date IS NULL AND bt.return_plan_date >= :today_borrowing)';
            $params[':today_borrowing'] = $today;
        }

        if (in_array('overdue', $statuses, true)) {
            $overdueSql = 'bt.return_actual_date IS NULL AND bt.return_plan_date < :today_overdue';
            $params[':today_overdue'] = $today;

            $groupRanges = [
                '1-3' => 'BETWEEN 1 AND 3',
                '4-7' => 'BETWEEN 4 AND 7',
                '8-14' => 'BETWEEN 8 AND 14',
                '>14' => '> 14',
            ];
            if (isset($groupRanges[$overdueGroup])) {
                $overdueSql .= ' AND DATEDIFF(:today_group, bt.return_plan_date) ' . $groupRanges[$overdueGroup];
                $params[':today_group'] = $today;
            }
            $branches[] = '(' . $overdueSql . ')';
        }

        if (in_array('returned', $statuses, true)) {
            $branches[] = '(bt.return_actual_date IS NOT NULL)';
        } elseif (in_array('returned_late', $statuses, true)) {
            $branches[] = '(bt.return_actual_date IS NOT NULL AND bt.return_actual_date > bt.return_plan_date)';
        }

        return [$branches === [] ? '' : ('(' . implode(' OR ', $branches) . ')'), $params];
    }

    private function countOpenLoansByBook(int $bookId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM book_transactions WHERE book_id = :book_id AND return_actual_date IS NULL'
        );
        $stmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
        $stmt->execute();

        return (int) $stmt->fetchColumn();
    }

    private function countOpenLoansOfBookByUser(int $userId, int $bookId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM book_transactions WHERE user_id = :user_id AND book_id = :book_id AND return_actual_date IS NULL'
        );
        $stmt->bindValue(':user_id', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
        $stmt->execute();

        return (int) $stmt->fetchColumn();
    }

    /**
     * @param ?array{user_type: int, max_books: int, loan_days: int, renew_days: int, max_renew: int} $rule
     * @param array<string, string> $errors
     */
    private function validateReturnPlanDate(
        ?string $rawDate,
        string $today,
        ?array $rule,
        array &$errors
    ): ?string {
        if ($rawDate === null || trim($rawDate) === '') {
            $errors['return_plan_date'] = 'Hãy chọn hạn trả.';
            return null;
        }

        $value = trim($rawDate);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            $errors['return_plan_date'] = 'Ngày hẹn trả không đúng định dạng YYYY-MM-DD.';
            return null;
        }

        $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if ($dt === false || $dt->format('Y-m-d') !== $value) {
            $errors['return_plan_date'] = 'Ngày hẹn trả không phải ngày hợp lệ.';
            return null;
        }

        if ($value <= $today) {
            $errors['return_plan_date'] = 'Hạn trả phải sau ngày mượn.';
            return null;
        }

        if ($rule !== null) {
            $maxDays = (int) $rule['loan_days'];
            $maxDate = loan_rule_default_due_date($today, $maxDays);
            if ($value > $maxDate) {
                $roleLabel = loan_rule_user_type_label((int) $rule['user_type']);
                $errors['return_plan_date'] = $roleLabel . ' được mượn tối đa ' . $maxDays . ' ngày.';
                return null;
            }
        }

        return $value;
    }

    /**
     * @param array<string, string> $errors
     */
    private function validateLoanDescription(string $description, array &$errors): string
    {
        if (!mb_check_encoding($description, 'UTF-8')) {
            $errors['description'] = 'Ghi chú phải là chuỗi UTF-8 hợp lệ.';
            return '';
        }

        $trimmed = trim($description);
        if (mb_strlen($trimmed, 'UTF-8') > 500) {
            $errors['description'] = 'Không nhập quá 500 ký tự.';
            return '';
        }

        return $trimmed;
    }

    /**
     * @param array{book: string, reader: string, from_date: ?string, to_date: ?string} $filters
     * @return array{0: string, 1: array<string, string>}
     */
    private function buildHistoryFilterClause(array $filters): array
    {
        [$conditions, $params] = $this->collectHistoryConditions($filters);
        $whereSql = $conditions === [] ? '' : (' WHERE ' . implode(' AND ', $conditions));
        return [$whereSql, $params];
    }

    /**
     * @param array{book: string, reader: string, from_date: ?string, to_date: ?string} $filters
     * @return array{0: list<string>, 1: array<string, string>}
     */
    private function collectHistoryConditions(array $filters, bool $matchReaderEmail = false): array
    {
        $conditions = [];
        $params = [];

        if ($filters['from_date'] !== null) {
            $conditions[] = 'bt.borrowed_date >= :from_date';
            $params[':from_date'] = $filters['from_date'];
        }

        if ($filters['to_date'] !== null) {
            $conditions[] = 'bt.borrowed_date <= :to_date';
            $params[':to_date'] = $filters['to_date'];
        }

        if ($filters['book'] !== '') {
            $bookPattern = '%' . $this->escapeLike($filters['book']) . '%';
            $isbnCompact = str_replace('-', '', $filters['book']);
            if ($isbnCompact !== '') {
                $conditions[] = "(b.name LIKE :book_name ESCAPE '!' OR REPLACE(COALESCE(b.isbn, ''), '-', '') LIKE :book_isbn ESCAPE '!')";
                $params[':book_name'] = $bookPattern;
                $params[':book_isbn'] = '%' . $this->escapeLike($isbnCompact) . '%';
            } else {
                $conditions[] = "b.name LIKE :book_name ESCAPE '!'";
                $params[':book_name'] = $bookPattern;
            }
        }

        if ($filters['reader'] !== '') {
            $readerPattern = '%' . $this->escapeLike($filters['reader']) . '%';
            $readerCond = "u.name LIKE :reader_name ESCAPE '!' OR COALESCE(u.user_code, '') LIKE :reader_code ESCAPE '!'";
            $params[':reader_name'] = $readerPattern;
            $params[':reader_code'] = $readerPattern;
            if ($matchReaderEmail) {
                $readerCond .= " OR u.email LIKE :reader_email ESCAPE '!'";
                $params[':reader_email'] = $readerPattern;
            }
            $conditions[] = '(' . $readerCond . ')';
        }

        return [$conditions, $params];
    }

    /**
     * @param array<string, string> $params
     */
    private function bindFilterParams(PDOStatement $stmt, array $params): void
    {
        foreach ($params as $name => $value) {
            $stmt->bindValue($name, $value, PDO::PARAM_STR);
        }
    }

    private function normalizeBookSummaryRow(array $row): array
    {
        return [
            'book_id' => (int) $row['book_id'],
            'book_name' => (string) $row['book_name'],
            'isbn' => $row['isbn'] === null ? null : (string) $row['isbn'],
            'category_name' => (string) $row['category_name'],
            'borrow_count' => (int) $row['borrow_count'],
            'borrowing_count' => (int) $row['borrowing_count'],
            'late_return_count' => (int) $row['late_return_count'],
            'last_borrowed_date' => (string) $row['last_borrowed_date'],
        ];
    }

    private function normalizeUserSummaryRow(array $row): array
    {
        $userCode = $row['user_code'] === null ? null : (string) $row['user_code'];
        $userName = (string) $row['user_name'];
        $userType = (int) $row['user_type'];

        return [
            'user_id' => (int) $row['user_id'],
            'user_code' => $userCode,
            'user_name' => $userName,
            'user_display' => $this->formatUserDisplay($userCode, $userName),
            'user_type' => $userType,
            'user_type_label' => $this->formatUserTypeLabel($userType),
            'borrow_count' => (int) $row['borrow_count'],
            'borrowing_count' => (int) $row['borrowing_count'],
            'late_return_count' => (int) $row['late_return_count'],
            'last_borrowed_date' => (string) $row['last_borrowed_date'],
        ];
    }

    private function normalizeDetailRow(array $row): array
    {
        $userCode = $row['user_code'] === null ? null : (string) $row['user_code'];
        $userName = (string) $row['user_name'];
        $userType = (int) $row['user_type'];
        $returnActualDate = $row['return_actual_date'] === null ? null : (string) $row['return_actual_date'];

        if ($returnActualDate === null) {
            $overdueDays = (int) $row['overdue_days'];
            if ($overdueDays > 0) {
                $statusCode = 'overdue';
                $statusLabel = 'Quá hạn ' . $overdueDays . ' ngày';
                $daysDiff = $overdueDays;
            } else {
                $statusCode = 'borrowing';
                $statusLabel = 'Đang mượn';
                $daysDiff = 0;
            }
        } else {
            $lateDays = (int) $row['late_days'];
            if ($lateDays > 0) {
                $statusCode = 'returned_late';
                $statusLabel = 'Trả muộn ' . $lateDays . ' ngày';
                $daysDiff = $lateDays;
            } else {
                $statusCode = 'returned';
                $statusLabel = 'Đã trả';
                $daysDiff = 0;
            }
        }

        return [
            'id' => (int) $row['id'],
            'book_id' => (int) $row['book_id'],
            'book_name' => (string) $row['book_name'],
            'book_isbn' => $row['book_isbn'] === null ? null : (string) $row['book_isbn'],
            'category_name' => (string) $row['category_name'],
            'user_id' => (int) $row['user_id'],
            'user_code' => $userCode,
            'user_name' => $userName,
            'user_display' => $this->formatUserDisplay($userCode, $userName),
            'user_type' => $userType,
            'user_type_label' => $this->formatUserTypeLabel($userType),
            'borrowed_date' => (string) $row['borrowed_date'],
            'return_plan_date' => (string) $row['return_plan_date'],
            'return_actual_date' => $returnActualDate,
            'renew_count' => (int) $row['renew_count'],
            'description' => (string) $row['description'],
            'status_code' => $statusCode,
            'status_label' => $statusLabel,
            'days_diff' => $daysDiff,
        ];
    }

    private function formatUserDisplay(?string $userCode, string $userName): string
    {
        if ($userCode !== null && trim($userCode) !== '') {
            return trim($userCode) . ' – ' . $userName;
        }
        return '(chưa cấp) – ' . $userName;
    }

    private function formatUserTypeLabel(int $type): string
    {
        return $type === 1 ? 'Giáo viên' : 'Sinh viên';
    }

    private function escapeLike(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }
}
