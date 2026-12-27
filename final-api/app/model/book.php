<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';

// Model chi truy van CSDL bang PDO prepared statements; khong doc $_GET/$_POST/$_SESSION va khong goi json_response().
class BookModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    /**
     * Lay danh sach the loai sap xep theo sort_order ASC, id ASC cho dropdown.
     *
     * @return list<array{id: int, code: string, name: string}>
     */
    public function listCategories(): array
    {
        $stmt = $this->db->query(
            'SELECT id, code, name FROM categories ORDER BY sort_order ASC, id ASC'
        );

        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'code' => (string) $row['code'],
                'name' => (string) $row['name'],
            ];
        }, $stmt->fetchAll());
    }

    /**
     * Lay thong tin mot the loai theo id de kiem tra ton tai va lay ten hien thi.
     *
     * @return ?array{id: int, code: string, name: string}
     */
    public function findCategoryById(int $categoryId): ?array
    {
        $stmt = $this->db->prepare('SELECT id, code, name FROM categories WHERE id = :id LIMIT 1');
        $stmt->bindValue(':id', $categoryId, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch();

        if ($row === false) {
            return null;
        }

        return [
            'id' => (int) $row['id'],
            'code' => (string) $row['code'],
            'name' => (string) $row['name'],
        ];
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare($this->baseSelectSql() . ' WHERE b.id = :id LIMIT 1');
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();

        $row = $stmt->fetch();
        return $row === false ? null : $this->normalizeRow($row);
    }

    /**
     * Tim kiem sach (No5) theo the loai, tu khoa va nhieu tinh trang (available / out_of_stock).
     *
     * @param array{q?: string, category_id?: ?int, statuses?: list<string>} $filters
     * @param array{page: int, per_page: int, offset: int} $pagination
     */
    public function search(array $filters, array $pagination): array
    {
        $conditions = [];
        $params = [];

        $keyword = isset($filters['q']) && is_string($filters['q']) ? trim($filters['q']) : '';
        if ($keyword !== '') {
            $pattern = '%' . $this->escapeLike($keyword) . '%';
            $isbnCompact = preg_replace('/[\s-]+/', '', $keyword);
            if ($isbnCompact === null || $isbnCompact === '') {
                $isbnCompact = $keyword;
            }
            $isbnPattern = '%' . $this->escapeLike($isbnCompact) . '%';

            $conditions[] = "(b.name LIKE :q_name ESCAPE '!' OR b.author LIKE :q_author ESCAPE '!' OR b.publisher LIKE :q_publisher ESCAPE '!' OR REPLACE(COALESCE(b.isbn, ''), '-', '') LIKE :q_isbn ESCAPE '!')";
            $params[':q_name'] = [$pattern, PDO::PARAM_STR];
            $params[':q_author'] = [$pattern, PDO::PARAM_STR];
            $params[':q_publisher'] = [$pattern, PDO::PARAM_STR];
            $params[':q_isbn'] = [$isbnPattern, PDO::PARAM_STR];
        }

        $categoryId = $filters['category_id'] ?? null;
        if (is_int($categoryId) && $categoryId > 0) {
            $conditions[] = 'b.category_id = :category_id';
            $params[':category_id'] = [$categoryId, PDO::PARAM_INT];
        }

        $statuses = [];
        if (isset($filters['statuses']) && is_array($filters['statuses'])) {
            foreach ($filters['statuses'] as $status) {
                if (is_string($status)) {
                    $statuses[] = $status;
                }
            }
        }
        if (!empty($filters['available_only'])) {
            $statuses[] = 'available';
        }

        $wantAvailable = in_array('available', $statuses, true);
        $wantOutOfStock = in_array('out_of_stock', $statuses, true);

        if ($wantAvailable && !$wantOutOfStock) {
            $conditions[] = 'b.quantity > (SELECT COUNT(*) FROM book_transactions bt_st WHERE bt_st.book_id = b.id AND bt_st.return_actual_date IS NULL)';
        } elseif ($wantOutOfStock && !$wantAvailable) {
            $conditions[] = 'b.quantity <= (SELECT COUNT(*) FROM book_transactions bt_st WHERE bt_st.book_id = b.id AND bt_st.return_actual_date IS NULL)';
        }

        $whereSql = $conditions === [] ? '' : (' WHERE ' . implode(' AND ', $conditions));

        $countStmt = $this->db->prepare('SELECT COUNT(*) FROM books b' . $whereSql);
        foreach ($params as $name => [$value, $type]) {
            $countStmt->bindValue($name, $value, $type);
        }
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $perPage = max(1, (int) ($pagination['per_page'] ?? 10));
        $totalPages = max(1, (int) ceil($total / $perPage));
        $page = max(1, min((int) ($pagination['page'] ?? 1), $totalPages));
        $offset = ($page - 1) * $perPage;

        $listSql = $this->baseSelectSql()
            . $whereSql
            . ' ORDER BY b.id DESC'
            . ' LIMIT :limit OFFSET :offset';

        $listStmt = $this->db->prepare($listSql);
        foreach ($params as $name => [$value, $type]) {
            $listStmt->bindValue($name, $value, $type);
        }
        $listStmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $listStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $listStmt->execute();

        return [
            'items' => array_map([$this, 'normalizeRow'], $listStmt->fetchAll()),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => $totalPages,
            ],
        ];
    }

    public function isbnExists(string $isbn, ?int $excludeId = null): bool
    {
        $sql = 'SELECT 1 FROM books WHERE isbn = :isbn';
        if ($excludeId !== null) {
            $sql .= ' AND id <> :exclude_id';
        }
        $sql .= ' LIMIT 1';

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':isbn', $isbn, PDO::PARAM_STR);
        if ($excludeId !== null) {
            $stmt->bindValue(':exclude_id', $excludeId, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchColumn() !== false;
    }

    public function getBorrowedCount(int $bookId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM book_transactions WHERE book_id = :book_id AND return_actual_date IS NULL'
        );
        $stmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
        $stmt->execute();

        return (int) $stmt->fetchColumn();
    }

    public function hasAnyTransactions(int $bookId): bool
    {
        $stmt = $this->db->prepare('SELECT 1 FROM book_transactions WHERE book_id = :book_id LIMIT 1');
        $stmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->fetchColumn() !== false;
    }

    public static function quantityBelowBorrowedMessage(int $borrowedCount): string
    {
        return 'Đang có ' . $borrowedCount . ' cuốn được mượn, số lượng không được nhỏ hơn ' . $borrowedCount . '.';
    }

    public function create(array $data): int
    {
        $sql = 'INSERT INTO books'
            . ' (category_id, isbn, name, author, publisher, publish_year, shelf, quantity, cover, description, created, updated)'
            . ' VALUES (:category_id, :isbn, :name, :author, :publisher, :publish_year, :shelf, :quantity, :cover, :description, NOW(), NOW())';

        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':category_id', (int) $data['category_id'], PDO::PARAM_INT);
        $this->bindNullableString($stmt, ':isbn', $data['isbn']);
        $stmt->bindValue(':name', (string) $data['name'], PDO::PARAM_STR);
        $stmt->bindValue(':author', (string) $data['author'], PDO::PARAM_STR);
        $stmt->bindValue(':publisher', (string) ($data['publisher'] ?? ''), PDO::PARAM_STR);
        $this->bindNullableInt($stmt, ':publish_year', $data['publish_year']);
        $stmt->bindValue(':shelf', (string) ($data['shelf'] ?? ''), PDO::PARAM_STR);
        $stmt->bindValue(':quantity', (int) $data['quantity'], PDO::PARAM_INT);
        $stmt->bindValue(':cover', (string) ($data['cover'] ?? ''), PDO::PARAM_STR);
        $this->bindNullableString($stmt, ':description', $data['description']);
        $stmt->execute();

        return (int) $this->db->lastInsertId();
    }

    /**
     * Cap nhat sach trong transaction + khoa dong FOR UPDATE de dam bao quantity >= borrowed_count.
     * Neu $data['cover'] la null thi giu nguyen anh bia hien tai. Tra ve ten anh bia truoc khi cap nhat.
     */
    public function update(int $id, array $data): string
    {
        $this->db->beginTransaction();
        try {
            $lockStmt = $this->db->prepare('SELECT cover FROM books WHERE id = :id FOR UPDATE');
            $lockStmt->bindValue(':id', $id, PDO::PARAM_INT);
            $lockStmt->execute();
            $current = $lockStmt->fetch();

            if ($current === false) {
                throw new ApiException(404, 'Không tìm thấy sách.');
            }

            $previousCover = (string) $current['cover'];
            $borrowedCount = $this->getBorrowedCount($id);

            if ((int) $data['quantity'] < $borrowedCount) {
                throw new ApiException(422, 'Dữ liệu sách không hợp lệ.', [
                    'quantity' => self::quantityBelowBorrowedMessage($borrowedCount),
                ]);
            }

            $nextCover = $data['cover'] === null ? $previousCover : (string) $data['cover'];

            $sql = 'UPDATE books'
                . ' SET category_id = :category_id,'
                . ' isbn = :isbn,'
                . ' name = :name,'
                . ' author = :author,'
                . ' publisher = :publisher,'
                . ' publish_year = :publish_year,'
                . ' shelf = :shelf,'
                . ' quantity = :quantity,'
                . ' cover = :cover,'
                . ' description = :description,'
                . ' updated = NOW()'
                . ' WHERE id = :id';

            $stmt = $this->db->prepare($sql);
            $stmt->bindValue(':category_id', (int) $data['category_id'], PDO::PARAM_INT);
            $this->bindNullableString($stmt, ':isbn', $data['isbn']);
            $stmt->bindValue(':name', (string) $data['name'], PDO::PARAM_STR);
            $stmt->bindValue(':author', (string) $data['author'], PDO::PARAM_STR);
            $stmt->bindValue(':publisher', (string) ($data['publisher'] ?? ''), PDO::PARAM_STR);
            $this->bindNullableInt($stmt, ':publish_year', $data['publish_year']);
            $stmt->bindValue(':shelf', (string) ($data['shelf'] ?? ''), PDO::PARAM_STR);
            $stmt->bindValue(':quantity', (int) $data['quantity'], PDO::PARAM_INT);
            $stmt->bindValue(':cover', $nextCover, PDO::PARAM_STR);
            $this->bindNullableString($stmt, ':description', $data['description']);
            $stmt->bindValue(':id', $id, PDO::PARAM_INT);
            $stmt->execute();

            $this->db->commit();
        } catch (Throwable $exception) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $exception;
        }

        return $previousCover;
    }

    public function deleteById(int $id): bool
    {
        $stmt = $this->db->prepare('DELETE FROM books WHERE id = :id');
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->rowCount() > 0;
    }

    private function baseSelectSql(): string
    {
        return 'SELECT b.id, b.category_id, c.code AS category_code, c.name AS category_name,'
            . ' b.isbn, b.name, b.author, b.publisher, b.publish_year, b.shelf,'
            . ' b.quantity, b.cover, b.description, b.created, b.updated,'
            . ' (SELECT COUNT(*) FROM book_transactions bt WHERE bt.book_id = b.id AND bt.return_actual_date IS NULL) AS borrowed_count,'
            . ' GREATEST(0, b.quantity - (SELECT COUNT(*) FROM book_transactions bt_av WHERE bt_av.book_id = b.id AND bt_av.return_actual_date IS NULL)) AS available_count,'
            . ' CASE'
            . '   WHEN b.quantity <= (SELECT COUNT(*) FROM book_transactions bt_ex WHERE bt_ex.book_id = b.id AND bt_ex.return_actual_date IS NULL)'
            . '   THEN (SELECT MIN(bt2.return_plan_date) FROM book_transactions bt2 WHERE bt2.book_id = b.id AND bt2.return_actual_date IS NULL)'
            . '   ELSE NULL'
            . ' END AS expected_return_date'
            . ' FROM books b'
            . ' INNER JOIN categories c ON c.id = b.category_id';
    }

    private function bindNullableString(PDOStatement $stmt, string $name, ?string $value): void
    {
        if ($value === null) {
            $stmt->bindValue($name, null, PDO::PARAM_NULL);
        } else {
            $stmt->bindValue($name, $value, PDO::PARAM_STR);
        }
    }

    private function bindNullableInt(PDOStatement $stmt, string $name, ?int $value): void
    {
        if ($value === null) {
            $stmt->bindValue($name, null, PDO::PARAM_NULL);
        } else {
            $stmt->bindValue($name, $value, PDO::PARAM_INT);
        }
    }

    private function escapeLike(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }

    private function normalizeRow(array $row): array
    {
        $cover = (string) ($row['cover'] ?? '');
        $quantity = (int) $row['quantity'];
        $borrowedCount = (int) $row['borrowed_count'];
        $availableCount = max(0, (int) $row['available_count']);

        return [
            'id' => (int) $row['id'],
            'category_id' => (int) $row['category_id'],
            'category_code' => (string) ($row['category_code'] ?? ''),
            'category_name' => (string) ($row['category_name'] ?? ''),
            'isbn' => $row['isbn'] !== null ? (string) $row['isbn'] : null,
            'name' => (string) $row['name'],
            'author' => (string) $row['author'],
            'publisher' => (string) ($row['publisher'] ?? ''),
            'publish_year' => $row['publish_year'] !== null ? (int) $row['publish_year'] : null,
            'shelf' => (string) ($row['shelf'] ?? ''),
            'quantity' => $quantity,
            'borrowed_count' => $borrowedCount,
            'available_count' => $availableCount,
            'expected_return_date' => $row['expected_return_date'] !== null ? (string) $row['expected_return_date'] : null,
            'cover' => $cover,
            'cover_url' => $cover !== '' ? '/web/cover/' . $cover : '',
            'description' => $row['description'] !== null ? (string) $row['description'] : null,
            'created' => (string) ($row['created'] ?? ''),
            'updated' => (string) ($row['updated'] ?? ''),
        ];
    }
}
