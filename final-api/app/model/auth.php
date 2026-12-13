<?php
declare(strict_types=1);

class AuthModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    public function findUserByEmail(string $email): ?array
    {
        $statement = $this->db->prepare(
            'SELECT id, email, password, name, user_code, type, avatar, status, last_login '
            . 'FROM users WHERE email = :email LIMIT 1'
        );
        $statement->execute(['email' => $email]);
        $row = $statement->fetch();
        return $row === false ? null : $this->normalizeUser($row);
    }

    public function findUserById(int $id): ?array
    {
        $statement = $this->db->prepare(
            'SELECT id, email, password, name, user_code, type, avatar, status, last_login '
            . 'FROM users WHERE id = :id LIMIT 1'
        );
        $statement->execute(['id' => $id]);
        $row = $statement->fetch();
        return $row === false ? null : $this->normalizeUser($row);
    }

    public function findActiveAdminByLoginId(string $loginId): ?array
    {
        $statement = $this->db->prepare(
            'SELECT id, login_id, password, actived_flag '
            . 'FROM admins WHERE login_id = :login_id AND actived_flag = 1 LIMIT 1'
        );
        $statement->execute(['login_id' => $loginId]);
        $row = $statement->fetch();
        return $row === false ? null : $this->normalizeAdmin($row);
    }

    public function findAdminById(int $id): ?array
    {
        $statement = $this->db->prepare(
            'SELECT id, login_id, password, actived_flag '
            . 'FROM admins WHERE id = :id LIMIT 1'
        );
        $statement->execute(['id' => $id]);
        $row = $statement->fetch();
        return $row === false ? null : $this->normalizeAdmin($row);
    }

    public function touchUserLastLogin(int $id): void
    {
        $statement = $this->db->prepare(
            'UPDATE users SET last_login = NOW(), updated = NOW() WHERE id = :id'
        );
        $statement->execute(['id' => $id]);
    }

    private function normalizeUser(array $row): array
    {
        $row['id'] = (int) $row['id'];
        $row['type'] = (int) $row['type'];
        $row['status'] = (int) $row['status'];
        return $row;
    }

    private function normalizeAdmin(array $row): array
    {
        $row['id'] = (int) $row['id'];
        $row['actived_flag'] = (int) $row['actived_flag'];
        return $row;
    }
}
