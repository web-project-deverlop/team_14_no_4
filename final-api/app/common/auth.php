<?php
declare(strict_types=1);

require_once __DIR__ . '/api.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/../model/auth.php';

function auth_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function auth_csrf_token(): string
{
    auth_start_session();
    if (!isset($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token']) || $_SESSION['csrf_token'] === '') {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function auth_rotate_csrf_token(): string
{
    auth_start_session();
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

function auth_verify_csrf(): void
{
    auth_start_session();
    $header = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($header) || !hash_equals(auth_csrf_token(), $header)) {
        throw new ApiException(403, 'CSRF token không hợp lệ.');
    }
}

function auth_current_session(): array
{
    auth_start_session();

    if (isset($_SESSION['admin']) && is_array($_SESSION['admin'])) {
        $adminId = isset($_SESSION['admin']['id']) ? (int) $_SESSION['admin']['id'] : 0;
        $model = new AuthModel(db());
        $admin = $adminId > 0 ? $model->findAdminById($adminId) : null;

        if ($admin === null || (int) $admin['actived_flag'] !== 1) {
            unset($_SESSION['admin']);
        } else {
            $account = [
                'id' => (int) $admin['id'],
                'login_id' => (string) $admin['login_id'],
                'role' => 'admin',
                'login_at' => (string) ($_SESSION['admin']['login_at'] ?? ''),
            ];
            $_SESSION['admin'] = $account;
            return [
                'authenticated' => true,
                'role' => 'admin',
                'account' => $account,
                'csrf_token' => auth_csrf_token(),
            ];
        }
    } elseif (isset($_SESSION['user']) && is_array($_SESSION['user'])) {
        $userId = isset($_SESSION['user']['id']) ? (int) $_SESSION['user']['id'] : 0;
        $model = new AuthModel(db());
        $user = $userId > 0 ? $model->findUserById($userId) : null;

        if ($user === null || (int) $user['status'] !== 1) {
            unset($_SESSION['user']);
        } else {
            $account = [
                'id' => (int) $user['id'],
                'email' => (string) $user['email'],
                'name' => (string) $user['name'],
                'user_code' => $user['user_code'],
                'type' => (int) $user['type'],
                'avatar' => $user['avatar'],
                'role' => 'user',
                'login_at' => (string) ($_SESSION['user']['login_at'] ?? ''),
            ];
            $_SESSION['user'] = $account;
            return [
                'authenticated' => true,
                'role' => 'user',
                'account' => $account,
                'csrf_token' => auth_csrf_token(),
            ];
        }
    }

    return [
        'authenticated' => false,
        'role' => null,
        'account' => null,
        'csrf_token' => auth_csrf_token(),
    ];
}

function require_admin(): array
{
    $session = auth_current_session();
    if ($session['role'] === 'admin' && is_array($session['account'])) {
        return $session['account'];
    }
    if ($session['role'] === 'user') {
        throw new ApiException(403, 'Bạn không có quyền truy cập chức năng quản trị.');
    }
    throw new ApiException(401, 'Vui lòng đăng nhập bằng tài khoản quản trị viên.');
}

function require_user(): array
{
    $session = auth_current_session();
    if ($session['role'] === 'user' && is_array($session['account'])) {
        return $session['account'];
    }
    if ($session['role'] === 'admin') {
        throw new ApiException(403, 'Chức năng này chỉ dành cho bạn đọc.');
    }
    throw new ApiException(401, 'Vui lòng đăng nhập bằng tài khoản bạn đọc.');
}
