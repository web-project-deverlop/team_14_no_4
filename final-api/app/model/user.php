<?php
declare(strict_types=1);

class UserModel
{
    public function __construct(private PDO $pdo)
    {
    }

    public function search(array $filters, int $page, int $perPage): array
    {
        $page = max(1, $page);
        $perPage = max(1, $perPage);

        $where = [];
        $params = [];

        if (isset($filters['type']) && $filters['type'] !== null && $filters['type'] !== '') {
            $type = (int) $filters['type'];
            if (in_array($type, [1, 2], true)) {
                $where[] = 'u.type = :type';
                $params[':type'] = [$type, PDO::PARAM_INT];
            }
        }

        if (isset($filters['status']) && $filters['status'] !== null && $filters['status'] !== '') {
            $status = (int) $filters['status'];
            if (in_array($status, [0, 1, 2], true)) {
                $where[] = 'u.status = :status';
                $params[':status'] = [$status, PDO::PARAM_INT];
            }
        }

        if (
            isset($filters['reset_requested'])
            && ($filters['reset_requested'] === true || $filters['reset_requested'] === 1 || $filters['reset_requested'] === '1')
        ) {
            $where[] = 'u.reset_requested = 1';
        }

        if (isset($filters['q']) && is_string($filters['q'])) {
            $q = trim($filters['q']);
            if ($q !== '') {
                $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $q);
                $kw = '%' . $escaped . '%';
                $where[] = "(u.name LIKE :kw1 ESCAPE '!' OR u.email LIKE :kw2 ESCAPE '!' OR u.user_code LIKE :kw3 ESCAPE '!' OR u.description LIKE :kw4 ESCAPE '!')";
                $params[':kw1'] = [$kw, PDO::PARAM_STR];
                $params[':kw2'] = [$kw, PDO::PARAM_STR];
                $params[':kw3'] = [$kw, PDO::PARAM_STR];
                $params[':kw4'] = [$kw, PDO::PARAM_STR];
            }
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';

        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM users u {$whereSql}");
        foreach ($params as $key => [$value, $paramType]) {
            $countStmt->bindValue($key, $value, $paramType);
        }
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $totalPages = max(1, (int) ceil($total / $perPage));
        $effectivePage = min($page, $totalPages);
        $offset = ($effectivePage - 1) * $perPage;

        $sql = 'SELECT u.id, u.type, u.name, u.user_code, u.avatar, u.description, u.email, '
            . 'u.status, u.last_login, u.reset_requested, u.reset_requested_at, u.created, u.updated, '
            . '(SELECT COUNT(*) FROM book_transactions bt WHERE bt.user_id = u.id AND bt.return_actual_date IS NULL) AS active_loan_count, '
            . '(SELECT COUNT(*) FROM book_transactions bt2 WHERE bt2.user_id = u.id) AS total_loan_count '
            . "FROM users u {$whereSql} "
            . 'ORDER BY u.id DESC '
            . 'LIMIT :limit OFFSET :offset';

        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $key => [$value, $paramType]) {
            $stmt->bindValue($key, $value, $paramType);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $rows = $stmt->fetchAll();
        $items = [];
        foreach ($rows as $row) {
            $items[] = $this->normalizeRow($row, true);
        }

        return [
            'items' => $items,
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
        $stmt = $this->pdo->prepare(
            'SELECT id, type, name, user_code, avatar, description, email, '
            . 'status, last_login, reset_requested, reset_requested_at, created, updated '
            . 'FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $this->normalizeRow($row);
    }

    public function findByIdWithPassword(int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, type, name, user_code, avatar, description, email, password, '
            . 'status, last_login, reset_requested, reset_requested_at, created, updated '
            . 'FROM users WHERE id = :id LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $this->normalizeRow($row);
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, type, name, user_code, avatar, description, email, '
            . 'status, last_login, reset_requested, reset_requested_at, created, updated '
            . 'FROM users WHERE email = :email LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();
        return $row === false ? null : $this->normalizeRow($row);
    }

    public function existsByEmail(string $email, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->pdo->prepare(
                'SELECT 1 FROM users WHERE email = :email AND id <> :exclude_id LIMIT 1'
            );
            $stmt->execute([
                ':email' => $email,
                ':exclude_id' => $excludeId,
            ]);
        } else {
            $stmt = $this->pdo->prepare('SELECT 1 FROM users WHERE email = :email LIMIT 1');
            $stmt->execute([':email' => $email]);
        }

        return $stmt->fetchColumn() !== false;
    }

    public function existsByUserCode(string $userCode, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->pdo->prepare(
                'SELECT 1 FROM users WHERE user_code = :user_code AND id <> :exclude_id LIMIT 1'
            );
            $stmt->execute([
                ':user_code' => $userCode,
                ':exclude_id' => $excludeId,
            ]);
        } else {
            $stmt = $this->pdo->prepare('SELECT 1 FROM users WHERE user_code = :user_code LIMIT 1');
            $stmt->execute([':user_code' => $userCode]);
        }

        return $stmt->fetchColumn() !== false;
    }

    public function isExpiredUnactivatedEmail(string $email): bool
    {
        $stmt = $this->pdo->prepare(
            'SELECT 1 FROM users WHERE email = :email AND status = 0 AND created < NOW() - INTERVAL 1 DAY LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        return $stmt->fetchColumn() !== false;
    }

    public function deleteExpiredUnactivatedByEmail(string $email): ?string
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, avatar FROM users WHERE email = :email AND status = 0 AND created < NOW() - INTERVAL 1 DAY LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch();
        if ($row === false) {
            return null;
        }

        // Repeat the full condition: the account may have been activated or replaced since the SELECT.
        $deleteStmt = $this->pdo->prepare(
            'DELETE FROM users WHERE id = :id AND status = 0 AND created < NOW() - INTERVAL 1 DAY'
        );
        $deleteStmt->execute([':id' => (int) $row['id']]);
        if ($deleteStmt->rowCount() === 0) {
            return null;
        }

        $avatar = $row['avatar'] ?? null;
        return is_string($avatar) && $avatar !== '' ? $avatar : null;
    }

    public function setResetRequestedByEmail(string $email): bool
    {
        $stmt = $this->pdo->prepare(
            'UPDATE users SET reset_requested = 1, reset_requested_at = NOW(), updated = NOW() '
            . 'WHERE email = :email AND status = 1'
        );
        $stmt->execute([':email' => $email]);
        return $stmt->rowCount() > 0;
    }

    public function createByAdmin(
        int $type,
        string $name,
        string $userCode,
        string $email,
        string $passwordHash,
        string $description,
        string $avatar
    ): array {
        $stmt = $this->pdo->prepare(
            'INSERT INTO users '
            . '(type, name, user_code, email, password, description, avatar, status, activation_token, token_expired, reset_requested, created, updated) '
            . "VALUES (:type, :name, :user_code, :email, :password, :description, :avatar, 1, '', NULL, 0, NOW(), NOW())"
        );
        $stmt->execute([
            ':type' => $type,
            ':name' => $name,
            ':user_code' => $userCode,
            ':email' => $email,
            ':password' => $passwordHash,
            ':description' => $description,
            ':avatar' => $avatar,
        ]);

        return $this->findById((int) $this->pdo->lastInsertId()) ?? [];
    }

    public function updateByAdmin(
        int $id,
        int $type,
        string $name,
        string $userCode,
        string $email,
        string $description,
        string $avatar,
        ?string $passwordHash = null
    ): ?array {
        $params = [
            ':id' => $id,
            ':type' => $type,
            ':name' => $name,
            ':user_code' => $userCode,
            ':email' => $email,
            ':description' => $description,
            ':avatar' => $avatar,
        ];

        if ($passwordHash !== null) {
            $sql = 'UPDATE users '
                . 'SET type = :type, name = :name, user_code = :user_code, email = :email, '
                . 'description = :description, avatar = :avatar, password = :password, updated = NOW() '
                . 'WHERE id = :id';
            $params[':password'] = $passwordHash;
        } else {
            $sql = 'UPDATE users '
                . 'SET type = :type, name = :name, user_code = :user_code, email = :email, '
                . 'description = :description, avatar = :avatar, updated = NOW() '
                . 'WHERE id = :id';
        }

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $this->findById($id);
    }

    public function updateProfile(int $id, string $name, string $avatar): ?array
    {
        $stmt = $this->pdo->prepare(
            'UPDATE users SET name = :name, avatar = :avatar, updated = NOW() WHERE id = :id'
        );
        $stmt->execute([
            ':name' => $name,
            ':avatar' => $avatar,
            ':id' => $id,
        ]);

        return $this->findById($id);
    }

    public function updatePassword(int $id, string $passwordHash): bool
    {
        $stmt = $this->pdo->prepare(
            'UPDATE users SET password = :password, updated = NOW() WHERE id = :id'
        );
        $stmt->execute([
            ':password' => $passwordHash,
            ':id' => $id,
        ]);

        return $stmt->rowCount() > 0;
    }

    public function updateStatusIfCurrent(int $id, int $expectedStatus, int $newStatus): bool
    {
        $stmt = $this->pdo->prepare(
            'UPDATE users SET status = :new_status, updated = NOW() '
            . 'WHERE id = :id AND status = :expected_status'
        );
        $stmt->execute([
            ':new_status' => $newStatus,
            ':id' => $id,
            ':expected_status' => $expectedStatus,
        ]);
        return $stmt->rowCount() > 0;
    }

    public function resetPasswordWithRequest(int $id, string $passwordHash): bool
    {
        $stmt = $this->pdo->prepare(
            'UPDATE users SET password = :password, reset_requested = 0, updated = NOW() '
            . 'WHERE id = :id AND reset_requested = 1'
        );
        $stmt->execute([
            ':password' => $passwordHash,
            ':id' => $id,
        ]);
        return $stmt->rowCount() > 0;
    }

    public function getLoanCounts(int $id): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT '
            . 'SUM(CASE WHEN return_actual_date IS NULL THEN 1 ELSE 0 END) AS active_count, '
            . 'COUNT(*) AS total_count '
            . 'FROM book_transactions WHERE user_id = :id'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();

        return [
            'active' => (int) ($row['active_count'] ?? 0),
            'total' => (int) ($row['total_count'] ?? 0),
        ];
    }

    public function deleteById(int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute([':id' => $id]);
        return $stmt->rowCount() > 0;
    }

    public function createSelfRegistered(
        string $email,
        string $passwordHash,
        string $name,
        string $avatar,
        string $activationToken
    ): array {
        $stmt = $this->pdo->prepare(
            'INSERT INTO users '
            . '(type, user_code, description, email, password, name, avatar, status, activation_token, token_expired, reset_requested, created, updated) '
            . 'VALUES (1, NULL, NULL, :email, :password, :name, :avatar, 0, :token, DATE_ADD(NOW(), INTERVAL 24 HOUR), 0, NOW(), NOW())'
        );
        $stmt->execute([
            ':email' => $email,
            ':password' => $passwordHash,
            ':name' => $name,
            ':avatar' => $avatar,
            ':token' => $activationToken,
        ]);

        return $this->findById((int) $this->pdo->lastInsertId()) ?? [];
    }

    public function findByActivationToken(string $token): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, email, name, status, token_expired, (token_expired < NOW()) AS is_expired '
            . 'FROM users WHERE activation_token = :token AND status = 0 LIMIT 1'
        );
        $stmt->execute([':token' => $token]);
        $row = $stmt->fetch();
        if ($row === false) {
            return null;
        }

        $row['id'] = (int) $row['id'];
        $row['status'] = (int) $row['status'];
        $row['is_expired'] = (int) ($row['is_expired'] ?? 0);
        return $row;
    }

    public function activateById(int $id): bool
    {
        $stmt = $this->pdo->prepare(
            "UPDATE users SET status = 1, activation_token = '', token_expired = NULL, updated = NOW() "
            . 'WHERE id = :id AND status = 0'
        );
        $stmt->execute([':id' => $id]);
        return $stmt->rowCount() > 0;
    }

    private function normalizeRow(array $row, bool $withLoanCounts = false): array
    {
        $row['id'] = (int) $row['id'];
        $row['type'] = (int) $row['type'];
        $row['status'] = (int) $row['status'];
        $row['reset_requested'] = (int) $row['reset_requested'];
        if ($withLoanCounts) {
            $row['active_loan_count'] = (int) ($row['active_loan_count'] ?? 0);
            $row['total_loan_count'] = (int) ($row['total_loan_count'] ?? 0);
        }
        return $row;
    }
}
