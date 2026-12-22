<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';

class BookModel
{
    public function __construct(private PDO $pdo)
    {
    }

    public function listCategories(): array
    {
        $stmt = $this->pdo->query(
            'SELECT id, code, name FROM categories ORDER BY sort_order ASC, id ASC'
        );

        $rows = $stmt->fetchAll();
        return array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'code' => (string) $row['code'],
                'name' => (string) $row['name'],
            ];
        }, $rows);
    }

    public function categoryExists(int $categoryId): bool
    {
        $stmt = $this->pdo->prepare('SELECT 1 FROM categories WHERE id = :id LIMIT 1');
        $stmt->bindValue(':id', $categoryId, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->fetchColumn() !== false;
    }

    public function findById(int $id): ?array
    {
        $sql = $this->baseSelectSql()
            . ' WHERE b.id = :id'
            . ' LIMIT 1';

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();

        $row = $stmt->fetch();
        return $row === false ? null : $this->normalize($row);
    }

    public function search(array $filters, array $pagination): array
    {
        $conditions = [];
        $params = [];

        $keyword = isset($filters['q']) && is_string($filters['q']) ? trim($filters['q']) : '';
        if ($keyword !== '') {
            $escaped = $this->escapeLike($keyword);
            $pattern = '%' . $escaped . '%';

            $isbnKeyword = preg_replace('/[\s-]+/', '', $keyword);
            if ($isbnKeyword === null || $isbnKeyword === '') {
                $isbnKeyword = $keyword;
            }
            $isbnPattern = '%' . $this->escapeLike($isbnKeyword) . '%';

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

        $whereSql = $conditions !== [] ? (' WHERE ' . implode(' AND ', $conditions)) : '';

        $countStmt = $this->pdo->prepare('SELECT COUNT(*) FROM books b' . $whereSql);
        foreach ($params as $name => [$value, $type]) {
            $countStmt->bindValue($name, $value, $type);
        }
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $page = max(1, (int) ($pagination['page'] ?? 1));
        $perPage = max(1, (int) ($pagination['per_page'] ?? 10));
        $totalPages = max(1, (int) ceil($total / $perPage));
        $effectivePage = max(1, min($page, $totalPages));
        $offset = ($effectivePage - 1) * $perPage;

        $sql = $this->baseSelectSql()
            . $whereSql
            . ' ORDER BY b.id DESC'
            . ' LIMIT :limit OFFSET :offset';

        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $name => [$value, $type]) {
            $stmt->bindValue($name, $value, $type);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return [
            'items' => array_map([$this, 'normalize'], $stmt->fetchAll()),
            'pagination' => [
                'page' => $effectivePage,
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

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':isbn', $isbn, PDO::PARAM_STR);
        if ($excludeId !== null) {
            $stmt->bindValue(':exclude_id', $excludeId, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchColumn() !== false;
    }

    public function getBorrowedCount(int $bookId): int
    {
        $stmt = $this->pdo->prepare(
            'SELECT COUNT(*) FROM book_transactions WHERE book_id = :book_id AND return_actual_date IS NULL'
        );
        $stmt->bindValue(':book_id', $bookId, PDO::PARAM_INT);
        $stmt->execute();

        return (int) $stmt->fetchColumn();
    }

    public function hasAnyTransactions(int $bookId): bool
    {
        $stmt = $this->pdo->prepare(
            'SELECT COUNT(*) FROM book_transactions WHERE book_id = :id'
        );
        $stmt->bindValue(':id', $bookId, PDO::PARAM_INT);
        $stmt->execute();

        return (int) $stmt->fetchColumn() > 0;
    }

    public function create(array $data): int
    {
        $sql = 'INSERT INTO books'
            . ' (category_id, isbn, name, author, publisher, publish_year, shelf, quantity, cover, description, created, updated)'
            . ' VALUES (:category_id, :isbn, :name, :author, :publisher, :publish_year, :shelf, :quantity, :cover, :description, NOW(), NOW())';

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':category_id', (int) $data['category_id'], PDO::PARAM_INT);
        if ($data['isbn'] === null) {
            $stmt->bindValue(':isbn', null, PDO::PARAM_NULL);
        } else {
            $stmt->bindValue(':isbn', (string) $data['isbn'], PDO::PARAM_STR);
        }
        $stmt->bindValue(':name', (string) $data['name'], PDO::PARAM_STR);
        $stmt->bindValue(':author', (string) $data['author'], PDO::PARAM_STR);
        $stmt->bindValue(':publisher', (string) ($data['publisher'] ?? ''), PDO::PARAM_STR);
        if ($data['publish_year'] === null) {
            $stmt->bindValue(':publish_year', null, PDO::PARAM_NULL);
        } else {
            $stmt->bindValue(':publish_year', (int) $data['publish_year'], PDO::PARAM_INT);
        }
        $stmt->bindValue(':shelf', (string) ($data['shelf'] ?? ''), PDO::PARAM_STR);
        $stmt->bindValue(':quantity', (int) $data['quantity'], PDO::PARAM_INT);
        $stmt->bindValue(':cover', (string) ($data['cover'] ?? ''), PDO::PARAM_STR);
        if ($data['description'] === null) {
            $stmt->bindValue(':description', null, PDO::PARAM_NULL);
        } else {
            $stmt->bindValue(':description', (string) $data['description'], PDO::PARAM_STR);
        }
        $stmt->execute();

        return (int) $this->pdo->lastInsertId();
    }

    public static function quantityBelowBorrowedMessage(int $borrowedCount): string
    {
        return 'Đang có ' . $borrowedCount . ' cuốn được mượn, số lượng không được nhỏ hơn ' . $borrowedCount . '.';
    }

    /**
     * Update a book under a row lock and return the cover it had before the update.
     * A null $data['cover'] keeps the current cover.
     */
    public function update(int $id, array $data): string
    {
        $this->pdo->beginTransaction();
        try {
            // Lock first: the snapshot used by the loan count below must be taken after the lock,
            // so loans committed by createLoanAtomic() while waiting are included.
            $lockStmt = $this->pdo->prepare('SELECT cover FROM books WHERE id = :id FOR UPDATE');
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

            $stmt = $this->pdo->prepare($sql);
            $stmt->bindValue(':category_id', (int) $data['category_id'], PDO::PARAM_INT);
            if ($data['isbn'] === null) {
                $stmt->bindValue(':isbn', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':isbn', (string) $data['isbn'], PDO::PARAM_STR);
            }
            $stmt->bindValue(':name', (string) $data['name'], PDO::PARAM_STR);
            $stmt->bindValue(':author', (string) $data['author'], PDO::PARAM_STR);
            $stmt->bindValue(':publisher', (string) ($data['publisher'] ?? ''), PDO::PARAM_STR);
            if ($data['publish_year'] === null) {
                $stmt->bindValue(':publish_year', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':publish_year', (int) $data['publish_year'], PDO::PARAM_INT);
            }
            $stmt->bindValue(':shelf', (string) ($data['shelf'] ?? ''), PDO::PARAM_STR);
            $stmt->bindValue(':quantity', (int) $data['quantity'], PDO::PARAM_INT);
            $stmt->bindValue(':cover', (string) ($data['cover'] ?? $previousCover), PDO::PARAM_STR);
            if ($data['description'] === null) {
                $stmt->bindValue(':description', null, PDO::PARAM_NULL);
            } else {
                $stmt->bindValue(':description', (string) $data['description'], PDO::PARAM_STR);
            }
            $stmt->bindValue(':id', $id, PDO::PARAM_INT);
            $stmt->execute();

            $this->pdo->commit();
        } catch (Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        return $previousCover;
    }

    public function deleteById(int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM books WHERE id = :id');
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

    private function escapeLike(string $value): string
    {
        return function_exists('escape_like')
            ? escape_like($value)
            : str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }

    private function normalize(array $row): array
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
