<?php
declare(strict_types=1);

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
    private function collectHistoryConditions(array $filters): array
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
                $conditions[] = "(b.name LIKE :book_name ESCAPE '!' OR COALESCE(b.isbn, '') LIKE :book_isbn ESCAPE '!')";
                $params[':book_name'] = $bookPattern;
                $params[':book_isbn'] = '%' . $this->escapeLike($isbnCompact) . '%';
            } else {
                $conditions[] = "b.name LIKE :book_name ESCAPE '!'";
                $params[':book_name'] = $bookPattern;
            }
        }

        if ($filters['reader'] !== '') {
            $readerPattern = '%' . $this->escapeLike($filters['reader']) . '%';
            $conditions[] = "(u.name LIKE :reader_name ESCAPE '!' OR COALESCE(u.user_code, '') LIKE :reader_code ESCAPE '!')";
            $params[':reader_name'] = $readerPattern;
            $params[':reader_code'] = $readerPattern;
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
