<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../model/auth.php';
require_once __DIR__ . '/../model/user.php';

class AuthController
{
    private AuthModel $model;

    public function __construct(AuthModel $model)
    {
        $this->model = $model;
    }

    public function me(): void
    {
        json_response(true, 'OK', auth_current_session(), 200);
    }

    public function login(array $input): void
    {
        $errors = [];
        $rawLogin = $input['login'] ?? '';
        $rawPassword = $input['password'] ?? '';

        $login = is_string($rawLogin) ? trim($rawLogin) : '';
        $password = is_string($rawPassword) ? $rawPassword : '';

        if (!is_string($rawLogin) || $login === '') {
            $errors['login'] = 'Hãy nhập login id';
        } elseif (!mb_check_encoding($login, 'UTF-8') || mb_strlen($login, 'UTF-8') < 4) {
            $errors['login'] = 'Hãy nhập login id tối thiểu 4 ký tự';
        }

        if (!is_string($rawPassword) || trim($password) === '') {
            $errors['password'] = 'Hãy nhập password';
        } elseif (!mb_check_encoding($password, 'UTF-8') || mb_strlen($password, 'UTF-8') < 6) {
            $errors['password'] = 'Hãy nhập mật khẩu tối thiểu 6 ký tự';
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu đăng nhập không hợp lệ.', $errors);
        }

        // (1) Search users by email first. If found, do NOT fall back to admins.
        $user = $this->model->findUserByEmail($login);
        if ($user !== null) {
            if (!password_verify($password, (string) $user['password'])) {
                throw new ApiException(401, 'Tài khoản hoặc mật khẩu không đúng.', [
                    'login' => 'Tài khoản hoặc mật khẩu không đúng.',
                ]);
            }

            $status = (int) $user['status'];
            if ($status === 0) {
                throw new ApiException(403, 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.', [
                    'login' => 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.',
                ]);
            }
            if ($status === 2) {
                throw new ApiException(403, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.', [
                    'login' => 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.',
                ]);
            }
            if ($status !== 1) {
                throw new ApiException(403, 'Tài khoản không thể đăng nhập.', [
                    'login' => 'Tài khoản không thể đăng nhập.',
                ]);
            }

            session_regenerate_id(true);
            $this->model->touchUserLastLogin((int) $user['id']);
            unset($_SESSION['admin']);
            $_SESSION['user'] = [
                'id' => (int) $user['id'],
                'email' => (string) $user['email'],
                'name' => (string) $user['name'],
                'user_code' => $user['user_code'],
                'type' => (int) $user['type'],
                'avatar' => $user['avatar'],
                'role' => 'user',
                'login_at' => date('Y-m-d H:i'),
            ];
            auth_rotate_csrf_token();
            json_response(true, 'Đăng nhập thành công.', auth_current_session(), 200);
        }

        // (2) Only if not found in users, search active admins by login_id.
        $admin = $this->model->findActiveAdminByLoginId($login);
        if ($admin !== null && password_verify($password, (string) $admin['password'])) {
            session_regenerate_id(true);
            unset($_SESSION['user']);
            $_SESSION['admin'] = [
                'id' => (int) $admin['id'],
                'login_id' => (string) $admin['login_id'],
                'role' => 'admin',
                'login_at' => date('Y-m-d H:i'),
            ];
            auth_rotate_csrf_token();
            json_response(true, 'Đăng nhập thành công.', auth_current_session(), 200);
        }

        // (3) Neither matched.
        throw new ApiException(401, 'Tài khoản hoặc mật khẩu không đúng.', [
            'login' => 'Tài khoản hoặc mật khẩu không đúng.',
        ]);
    }

    public function logout(): void
    {
        auth_verify_csrf();
        unset($_SESSION['admin'], $_SESSION['user']);
        session_regenerate_id(true);
        auth_rotate_csrf_token();
        json_response(true, 'Đăng xuất thành công.', auth_current_session(), 200);
    }

    public function forgotPassword(array $input): void
    {
        auth_verify_csrf();

        $rawEmail = $input['email'] ?? null;
        $email = is_string($rawEmail) ? trim($rawEmail) : '';
        if (!is_string($rawEmail) || $email === '') {
            throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [
                'email' => 'Hãy nhập email.',
            ]);
        }
        if (
            !mb_check_encoding($email, 'UTF-8')
            || mb_strlen($email, 'UTF-8') > 100
            || filter_var($email, FILTER_VALIDATE_EMAIL) === false
        ) {
            throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [
                'email' => 'Email không đúng định dạng.',
            ]);
        }

        $now = time();
        $hits = isset($_SESSION['forgot_pw_hits']) && is_array($_SESSION['forgot_pw_hits'])
            ? $_SESSION['forgot_pw_hits']
            : [];
        $hits = array_values(array_filter(
            $hits,
            static fn (mixed $timestamp): bool => is_int($timestamp) && ($now - $timestamp) < 600
        ));

        if (count($hits) >= 5) {
            $_SESSION['forgot_pw_hits'] = $hits;
            throw new ApiException(429, 'Vui lòng thử lại sau.');
        }

        $hits[] = $now;
        $_SESSION['forgot_pw_hits'] = $hits;

        (new UserModel(db()))->setResetRequestedByEmail($email);

        json_response(
            true,
            'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.',
            null,
            200
        );
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();

    $method = require_method(['GET', 'POST']);
    $action = is_string($_GET['action'] ?? null) ? trim($_GET['action']) : '';
    $controller = new AuthController(new AuthModel(db()));

    if ($method === 'GET') {
        if ($action === '' || $action === 'me') {
            $controller->me();
        }
        throw new ApiException(404, 'Không tìm thấy hành động yêu cầu.');
    }

    if ($action === 'login') {
        $controller->login(read_json_body());
    }
    if ($action === 'logout') {
        $controller->logout();
    }
    if ($action === 'forgot_password') {
        $controller->forgotPassword(read_json_body());
    }
    throw new ApiException(404, 'Không tìm thấy hành động yêu cầu.');
}
