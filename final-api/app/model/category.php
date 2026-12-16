<?php
declare(strict_types=1);

class CategoryModel
{
    public function __construct(private PDO $pdo)
    {
    }

    public function search(string $keyword, int $page, int $perPage): array
    {
        $where = '';
        $pattern = '';
        if ($keyword !== '') {
            $escaped = function_exists('escape_like')
                ? escape_like($keyword)
                : str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $keyword);
            $pattern = '%' . $escaped . '%';
            $where = " WHERE c.code LIKE :kw_code ESCAPE '!' OR c.name LIKE :kw_name ESCAPE '!'";
        }

        $countStmt = $this->pdo->prepare('SELECT COUNT(*) FROM categories c' . $where);
        if ($keyword !== '') {
            $countStmt->bindValue(':kw_code', $pattern, PDO::PARAM_STR);
            $countStmt->bindValue(':kw_name', $pattern, PDO::PARAM_STR);
        }
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $totalPages = max(1, (int) ceil($total / $perPage));
        $effectivePage = max(1, min($page, $totalPages));
        $offset = ($effectivePage - 1) * $perPage;

        $sql = 'SELECT c.id, c.code, c.name, c.sort_order, COUNT(b.id) AS book_count, c.created, c.updated'
            . ' FROM categories c'
            . ' LEFT JOIN books b ON b.category_id = c.id'
            . $where
            . ' GROUP BY c.id'
            . ' ORDER BY c.id DESC'
            . ' LIMIT :limit OFFSET :offset';

        $stmt = $this->pdo->prepare($sql);
        if ($keyword !== '') {
            $stmt->bindValue(':kw_code', $pattern, PDO::PARAM_STR);
            $stmt->bindValue(':kw_name', $pattern, PDO::PARAM_STR);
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

    public function findById(int $id): ?array
    {
        $sql = 'SELECT c.id, c.code, c.name, c.sort_order, COUNT(b.id) AS book_count, c.created, c.updated'
            . ' FROM categories c'
            . ' LEFT JOIN books b ON b.category_id = c.id'
            . ' WHERE c.id = :id'
            . ' GROUP BY c.id';

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();

        $row = $stmt->fetch();
        return $row === false ? null : $this->normalize($row);
    }

    public function existsByCode(string $code, ?int $excludeId = null): bool
    {
        $sql = 'SELECT 1 FROM categories WHERE code = :code';
        if ($excludeId !== null) {
            $sql .= ' AND id <> :exclude_id';
        }
        $sql .= ' LIMIT 1';

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':code', $code, PDO::PARAM_STR);
        if ($excludeId !== null) {
            $stmt->bindValue(':exclude_id', $excludeId, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchColumn() !== false;
    }

    public function existsByName(string $name, ?int $excludeId = null): bool
    {
        $sql = 'SELECT 1 FROM categories WHERE name = :name';
        if ($excludeId !== null) {
            $sql .= ' AND id <> :exclude_id';
        }
        $sql .= ' LIMIT 1';

        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':name', $name, PDO::PARAM_STR);
        if ($excludeId !== null) {
            $stmt->bindValue(':exclude_id', $excludeId, PDO::PARAM_INT);
        }
        $stmt->execute();

        return $stmt->fetchColumn() !== false;
    }

    public function create(string $code, string $name, int $sortOrder): array
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO categories (code, name, sort_order, created, updated)'
            . ' VALUES (:code, :name, :sort_order, NOW(), NOW())'
        );
        $stmt->bindValue(':code', $code, PDO::PARAM_STR);
        $stmt->bindValue(':name', $name, PDO::PARAM_STR);
        $stmt->bindValue(':sort_order', $sortOrder, PDO::PARAM_INT);
        $stmt->execute();

        $created = $this->findById((int) $this->pdo->lastInsertId());
        if ($created === null) {
            throw new RuntimeException('Failed to load newly created category.');
        }
        return $created;
    }

    public function update(int $id, string $code, string $name, int $sortOrder): ?array
    {
        $stmt = $this->pdo->prepare(
            'UPDATE categories'
            . ' SET code = :code, name = :name, sort_order = :sort_order, updated = NOW()'
            . ' WHERE id = :id'
        );
        $stmt->bindValue(':code', $code, PDO::PARAM_STR);
        $stmt->bindValue(':name', $name, PDO::PARAM_STR);
        $stmt->bindValue(':sort_order', $sortOrder, PDO::PARAM_INT);
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();

        return $this->findById($id);
    }

    public function delete(int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM categories WHERE id = :id');
        $stmt->bindValue(':id', $id, PDO::PARAM_INT);
        $stmt->execute();

        return $stmt->rowCount() > 0;
    }

    private function normalize(array $row): array
    {
        $row['id'] = (int) $row['id'];
        $row['sort_order'] = (int) $row['sort_order'];
        $row['book_count'] = (int) $row['book_count'];
        return $row;
    }
}
