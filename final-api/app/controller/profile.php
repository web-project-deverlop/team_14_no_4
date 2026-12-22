<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/../model/user.php';

class ProfileController
{
    public function __construct(private UserModel $model)
    {
    }

    public function show(int $userId): void
    {
        $user = $this->model->findById($userId);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        json_response(true, 'OK', $user, 200);
    }

    public function update(int $userId, array $input): void
    {
        $existing = $this->model->findById($userId);
        if ($existing === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        $oldAvatar = isset($existing['avatar']) && is_string($existing['avatar'])
            ? trim($existing['avatar'])
            : '';
        $submittedAvatar = isset($input['avatar']) && is_string($input['avatar'])
            ? trim($input['avatar'])
            : '';
        $isNewUploadedAvatar = $submittedAvatar !== '' && $submittedAvatar !== $oldAvatar;

        try {
            $errors = [];
            $name = '';
            $finalAvatar = $oldAvatar;

            $rawName = $input['name'] ?? null;
            if (!is_string($rawName)) {
                $errors['name'] = 'Hãy nhập họ và tên.';
            } elseif (!mb_check_encoding($rawName, 'UTF-8')) {
                $errors['name'] = 'Họ và tên phải là chuỗi UTF-8 hợp lệ.';
            } else {
                $name = trim($rawName);
                if ($name === '') {
                    $errors['name'] = 'Hãy nhập họ và tên.';
                } elseif (mb_strlen($name, 'UTF-8') > 100) {
                    $errors['name'] = 'Không nhập quá 100 ký tự.';
                }
            }

            $rawAvatar = $input['avatar'] ?? null;
            if ($rawAvatar !== null && !is_string($rawAvatar)) {
                $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
            } elseif ($submittedAvatar === '' || $submittedAvatar === $oldAvatar) {
                $finalAvatar = $oldAvatar;
            } elseif (!upload_is_pending('avatar', $submittedAvatar)) {
                $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
            } else {
                $finalAvatar = $submittedAvatar;
            }

            if ($errors !== []) {
                throw new ApiException(422, 'Dữ liệu hồ sơ không hợp lệ.', $errors);
            }

            $updated = $this->model->updateProfile($userId, $name, $finalAvatar);
            if ($updated === null) {
                throw new ApiException(404, 'Không tìm thấy người dùng.');
            }
        } catch (Throwable $exception) {
            if ($isNewUploadedAvatar) {
                upload_discard_pending('avatar', $submittedAvatar);
            }
            throw $exception;
        }

        upload_consume_pending('avatar', $finalAvatar);
        if ($finalAvatar !== '' && $oldAvatar !== '' && $finalAvatar !== $oldAvatar) {
            upload_delete_file('avatar', $oldAvatar);
        }

        if (isset($_SESSION['user']) && is_array($_SESSION['user'])) {
            $_SESSION['user']['name'] = (string) $updated['name'];
            $_SESSION['user']['avatar'] = $updated['avatar'];
        }

        json_response(true, 'Đã cập nhật hồ sơ.', [
            'user' => $updated,
            'session' => auth_current_session(),
        ], 200);
    }

    public function changePassword(int $userId, array $input): void
    {
        $user = $this->model->findByIdWithPassword($userId);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        $storedHash = is_string($user['password'] ?? null) ? $user['password'] : '';
        $errors = [];

        $rawCurrent = $input['current_password'] ?? null;
        $currentPw = is_string($rawCurrent) ? $rawCurrent : '';
        if (!is_string($rawCurrent) || $rawCurrent === '') {
            $errors['current_password'] = 'Hãy nhập mật khẩu hiện tại.';
        } elseif ($storedHash === '' || !password_verify($currentPw, $storedHash)) {
            $errors['current_password'] = 'Mật khẩu hiện tại không đúng.';
        }

        $rawNew = $input['new_password'] ?? null;
        $newPw = is_string($rawNew) ? $rawNew : '';
        if (!is_string($rawNew) || $rawNew === '') {
            $errors['new_password'] = 'Hãy nhập mật khẩu mới.';
        } elseif (!mb_check_encoding($newPw, 'UTF-8')) {
            $errors['new_password'] = 'Mật khẩu phải có cả chữ và số.';
        } else {
            $newLength = mb_strlen($newPw, 'UTF-8');
            if ($newLength < 8 || $newLength > 32) {
                $errors['new_password'] = 'Mật khẩu từ 8 đến 32 ký tự.';
            } elseif (preg_match('/[A-Za-z]/', $newPw) !== 1 || preg_match('/[0-9]/', $newPw) !== 1) {
                $errors['new_password'] = 'Mật khẩu phải có cả chữ và số.';
            } elseif (($currentPw !== '' && $newPw === $currentPw)
                || ($storedHash !== '' && password_verify($newPw, $storedHash))) {
                $errors['new_password'] = 'Mật khẩu mới phải khác mật khẩu hiện tại.';
            }
        }

        $rawConfirm = $input['confirm_password'] ?? null;
        $confirmPw = is_string($rawConfirm) ? $rawConfirm : '';
        if (!is_string($rawConfirm) || $rawConfirm === '') {
            $errors['confirm_password'] = 'Hãy nhập lại mật khẩu mới.';
        } elseif ($confirmPw !== $newPw) {
            $errors['confirm_password'] = 'Mật khẩu nhập lại không khớp.';
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu đổi mật khẩu không hợp lệ.', $errors);
        }

        $passwordHash = password_hash($newPw, PASSWORD_DEFAULT);
        $saved = $this->model->updatePassword($userId, $passwordHash);
        if (!$saved) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        session_regenerate_id(true);
        $newCsrf = auth_rotate_csrf_token();

        json_response(true, 'Đã đổi mật khẩu.', ['csrf_token' => $newCsrf], 200);
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();
    $sessionUser = require_user();
    $userId = (int) $sessionUser['id'];

    $method = require_method(['GET', 'POST']);
    $controller = new ProfileController(new UserModel(db()));

    switch ($method) {
        case 'GET':
            $controller->show($userId);
            break;

        case 'POST':
            auth_verify_csrf();
            $rawAction = $_GET['action'] ?? null;
            if ($rawAction !== null && !is_string($rawAction)) {
                throw new ApiException(400, 'Tham số action không hợp lệ.');
            }
            $action = $rawAction === null ? '' : trim($rawAction);

            if ($action === 'update') {
                $input = read_json_body();
                $controller->update($userId, $input);
            } elseif ($action === 'change_password') {
                $input = read_json_body();
                $controller->changePassword($userId, $input);
            } else {
                throw new ApiException(400, 'Hành động không được hỗ trợ.');
            }
            break;
    }
}
