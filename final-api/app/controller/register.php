<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/mail.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/../model/user.php';

class RegisterController
{
    public function __construct(private UserModel $userModel)
    {
    }

    public function validate(array $input): void
    {
        $this->ensureNotLoggedInUser();
        $data = $this->validateInput($input, true);

        json_response(true, 'Dữ liệu hợp lệ.', [
            'email' => $data['email'],
            'name' => $data['name'],
        ], 200);
    }

    public function create(array $input): void
    {
        $this->ensureNotLoggedInUser();
        $submittedAvatar = isset($input['avatar']) && is_string($input['avatar'])
            ? trim($input['avatar'])
            : '';

        try {
            $data = $this->validateInput($input, false);

            $oldAvatar = $this->userModel->deleteExpiredUnactivatedByEmail($data['email']);
            if ($oldAvatar !== null && $oldAvatar !== '' && $oldAvatar !== $data['avatar']) {
                upload_delete_file('avatar', $oldAvatar);
            }

            $token = bin2hex(random_bytes(32));
            $passwordHash = password_hash($data['password'], PASSWORD_DEFAULT);

            $created = $this->userModel->createSelfRegistered(
                $data['email'],
                $passwordHash,
                $data['name'],
                $data['avatar'],
                $token
            );
        } catch (Throwable $exception) {
            upload_discard_pending('avatar', $submittedAvatar);
            // Two simultaneous registrations can both pass validation; the unique key rejects the second.
            if ($exception instanceof PDOException
                && (string) ($exception->errorInfo[0] ?? $exception->getCode()) === '23000') {
                throw new ApiException(422, 'Dữ liệu đăng ký không hợp lệ.', [
                    'email' => 'Email đã được đăng ký.',
                ]);
            }
            throw $exception;
        }

        $activateUrl = mail_app_frontend_url() . '/activate?token=' . $token;
        $body = "Xin chào {$data['name']},\n"
            . "Bạn vừa đăng ký tài khoản bằng email này. Bấm vào liên kết sau để kích hoạt (hiệu lực 24 giờ; quá hạn tài khoản sẽ bị xóa):\n"
            . "{$activateUrl}\n"
            . 'Nếu bạn không đăng ký, hãy bỏ qua email này.';

        $sent = mail_send($data['email'], '[Quản lý thư viện] Kích hoạt tài khoản', $body);
        if (!$sent) {
            if (isset($created['id'])) {
                $this->userModel->deleteById((int) $created['id']);
            }
            upload_discard_pending('avatar', $data['avatar']);
            error_log(sprintf(
                '[register] Failed to send activation email for user_id=%d.',
                isset($created['id']) ? (int) $created['id'] : 0
            ));
            throw new ApiException(500, 'Không gửi được email kích hoạt, vui lòng thử lại sau.');
        }

        upload_consume_pending('avatar', $data['avatar']);
        json_response(
            true,
            "Đăng ký thành công. Email kích hoạt đã được gửi tới {$data['email']}. Vui lòng bấm vào liên kết trong email trong vòng 24 giờ.",
            ['email' => $data['email']],
            201
        );
    }

    private function ensureNotLoggedInUser(): void
    {
        if (isset($_SESSION['user'])) {
            $session = auth_current_session();
            if ($session['authenticated'] === true && $session['role'] === 'user') {
                throw new ApiException(403, 'Bạn đã đăng nhập.', ['redirect' => '/user/profile']);
            }
        }
    }

    private function validateInput(array $input, bool $isValidateOnly): array
    {
        $errors = [];

        $rawEmail = $input['email'] ?? null;
        $email = is_string($rawEmail) ? trim($rawEmail) : '';
        if (!is_string($rawEmail) || $email === '') {
            $errors['email'] = 'Hãy nhập email.';
        } elseif (!mb_check_encoding($email, 'UTF-8') || mb_strlen($email, 'UTF-8') > 100) {
            $errors['email'] = 'Không nhập quá 100 ký tự.';
        } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $errors['email'] = 'Email không đúng định dạng.';
        } elseif (
            $this->userModel->existsByEmail($email)
            && !$this->userModel->isExpiredUnactivatedEmail($email)
        ) {
            $errors['email'] = 'Email đã được đăng ký.';
        }

        $rawPassword = $input['password'] ?? null;
        $password = is_string($rawPassword) ? $rawPassword : '';
        if (!is_string($rawPassword) || trim($password) === '') {
            $errors['password'] = 'Hãy nhập mật khẩu.';
        } elseif (
            !mb_check_encoding($password, 'UTF-8')
            || mb_strlen($password, 'UTF-8') < 8
            || mb_strlen($password, 'UTF-8') > 32
        ) {
            $errors['password'] = 'Mật khẩu từ 8 đến 32 ký tự.';
        } elseif (preg_match('/[A-Za-z]/', $password) !== 1 || preg_match('/[0-9]/', $password) !== 1) {
            $errors['password'] = 'Mật khẩu phải có cả chữ và số.';
        }

        $rawConfirm = $input['password_confirm'] ?? null;
        $confirm = is_string($rawConfirm) ? $rawConfirm : '';
        if (!is_string($rawConfirm) || trim($confirm) === '') {
            $errors['password_confirm'] = 'Hãy nhập lại mật khẩu.';
        } elseif ($confirm !== $password) {
            $errors['password_confirm'] = 'Mật khẩu nhập lại không khớp.';
        }

        $rawName = $input['name'] ?? null;
        $name = is_string($rawName) ? trim($rawName) : '';
        if (!is_string($rawName) || $name === '') {
            $errors['name'] = 'Hãy nhập họ và tên.';
        } elseif (!mb_check_encoding($name, 'UTF-8') || mb_strlen($name, 'UTF-8') > 100) {
            $errors['name'] = 'Không nhập quá 100 ký tự.';
        }

        $avatar = '';
        if (array_key_exists('avatar', $input) && $input['avatar'] !== null && $input['avatar'] !== '') {
            if (!is_string($input['avatar'])) {
                $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
            } else {
                $candidate = trim($input['avatar']);
                if ($candidate !== '') {
                    $validAvatar = $isValidateOnly
                        ? upload_is_valid_filename($candidate)
                        : upload_is_pending('avatar', $candidate);
                    if (!$validAvatar) {
                        $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
                    } else {
                        $avatar = $candidate;
                    }
                }
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu đăng ký không hợp lệ.', $errors);
        }

        return [
            'email' => $email,
            'password' => $password,
            'name' => $name,
            'avatar' => $avatar,
        ];
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();
    require_method(['POST']);
    auth_verify_csrf();

    $action = is_string($_GET['action'] ?? null) ? trim($_GET['action']) : '';
    $controller = new RegisterController(new UserModel(db()));

    if ($action === 'validate') {
        $controller->validate(read_json_body());
    }
    if ($action === '') {
        $controller->create(read_json_body());
    }
    throw new ApiException(404, 'Không tìm thấy hành động yêu cầu.');
}
