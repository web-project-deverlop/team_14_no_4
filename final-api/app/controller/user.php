<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/mail.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/user.php';

class UserController
{
    public function __construct(private UserModel $model)
    {
    }

    public function index(array $query): void
    {
        if (array_key_exists('id', $query)) {
            $this->show(positive_integer($query['id'], 'id'));
            return;
        }

        $type = null;
        if (array_key_exists('type', $query) && $query['type'] !== null) {
            if (!is_string($query['type']) && !is_int($query['type'])) {
                throw new ApiException(422, 'Tham số lọc không hợp lệ.', ['type' => 'Phân loại chỉ chấp nhận 1 hoặc 2.']);
            }
            $rawType = trim((string) $query['type']);
            if ($rawType !== '') {
                if ($rawType !== '1' && $rawType !== '2') {
                    throw new ApiException(422, 'Tham số lọc không hợp lệ.', ['type' => 'Phân loại chỉ chấp nhận 1 hoặc 2.']);
                }
                $type = (int) $rawType;
            }
        }

        $status = null;
        if (array_key_exists('status', $query) && $query['status'] !== null) {
            if (!is_string($query['status']) && !is_int($query['status'])) {
                throw new ApiException(422, 'Tham số lọc không hợp lệ.', ['status' => 'Trạng thái chỉ chấp nhận 0, 1 hoặc 2.']);
            }
            $rawStatus = trim((string) $query['status']);
            if ($rawStatus !== '') {
                if (!in_array($rawStatus, ['0', '1', '2'], true)) {
                    throw new ApiException(422, 'Tham số lọc không hợp lệ.', ['status' => 'Trạng thái chỉ chấp nhận 0, 1 hoặc 2.']);
                }
                $status = (int) $rawStatus;
            }
        }

        $resetRequested = ($query['reset_requested'] ?? '') === '1';
        $keyword = search_keyword($query);
        $pagination = pagination_10_20($query);

        $filters = [
            'type' => $type,
            'status' => $status,
            'reset_requested' => $resetRequested,
            'q' => $keyword,
        ];

        $result = $this->model->search($filters, $pagination['page'], $pagination['per_page']);
        json_response(true, 'OK', $result, 200);
    }

    public function requireExistingUser(int $id): array
    {
        $user = $this->model->findById($id);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }
        return $user;
    }

    public function show(int $id): void
    {
        $user = $this->requireExistingUser($id);
        json_response(true, 'OK', $user, 200);
    }

    public function validateAdminCreateInput(array $input, bool $isValidateStep): array
    {
        $errors = [];
        $name = '';
        $type = 0;
        $userCode = '';
        $email = '';
        $password = '';
        $description = '';
        $avatar = '';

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

        $rawType = $input['type'] ?? null;
        if (is_int($rawType) && ($rawType === 1 || $rawType === 2)) {
            $type = $rawType;
        } elseif (is_string($rawType)) {
            $trimmedType = trim($rawType);
            if ($trimmedType === '1' || $trimmedType === '2') {
                $type = (int) $trimmedType;
            } else {
                $errors['type'] = 'Hãy chọn phân loại.';
            }
        } else {
            $errors['type'] = 'Hãy chọn phân loại.';
        }

        $rawUserCode = $input['user_code'] ?? null;
        if (!is_string($rawUserCode)) {
            $errors['user_code'] = 'Hãy nhập ID.';
        } elseif (!mb_check_encoding($rawUserCode, 'UTF-8')) {
            $errors['user_code'] = 'Chỉ nhập không quá 10 ký tự chữ hoặc số tiếng Anh.';
        } else {
            $userCode = trim($rawUserCode);
            if ($userCode === '') {
                $errors['user_code'] = 'Hãy nhập ID.';
            } elseif (preg_match('/^[A-Za-z0-9]{1,10}$/', $userCode) !== 1) {
                $errors['user_code'] = 'Chỉ nhập không quá 10 ký tự chữ hoặc số tiếng Anh.';
            } elseif ($this->model->existsByUserCode($userCode)) {
                $errors['user_code'] = 'ID đã tồn tại.';
            }
        }

        $rawEmail = $input['email'] ?? null;
        if (!is_string($rawEmail)) {
            $errors['email'] = 'Hãy nhập email.';
        } elseif (!mb_check_encoding($rawEmail, 'UTF-8')) {
            $errors['email'] = 'Email không đúng định dạng.';
        } else {
            $email = trim($rawEmail);
            if ($email === '') {
                $errors['email'] = 'Hãy nhập email.';
            } elseif (mb_strlen($email, 'UTF-8') > 100) {
                $errors['email'] = 'Không nhập quá 100 ký tự.';
            } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
                $errors['email'] = 'Email không đúng định dạng.';
            } elseif ($this->model->existsByEmail($email)) {
                $errors['email'] = 'Email đã được đăng ký.';
            }
        }

        $rawPassword = $input['password'] ?? null;
        if (!is_string($rawPassword) || trim($rawPassword) === '') {
            $errors['password'] = 'Hãy nhập mật khẩu ban đầu.';
        } elseif (!mb_check_encoding($rawPassword, 'UTF-8')) {
            $errors['password'] = 'Mật khẩu phải có cả chữ và số.';
        } else {
            $password = $rawPassword;
            $passwordLength = mb_strlen($password, 'UTF-8');
            if ($passwordLength < 8 || $passwordLength > 32) {
                $errors['password'] = 'Mật khẩu từ 8 đến 32 ký tự.';
            } elseif (preg_match('/[A-Za-z]/', $password) !== 1 || preg_match('/[0-9]/', $password) !== 1) {
                $errors['password'] = 'Mật khẩu phải có cả chữ và số.';
            }
        }

        $rawDescription = $input['description'] ?? null;
        if (!is_string($rawDescription)) {
            $errors['description'] = 'Hãy nhập mô tả chi tiết.';
        } elseif (!mb_check_encoding($rawDescription, 'UTF-8')) {
            $errors['description'] = 'Mô tả chi tiết phải là chuỗi UTF-8 hợp lệ.';
        } else {
            $description = trim($rawDescription);
            if ($description === '') {
                $errors['description'] = 'Hãy nhập mô tả chi tiết.';
            } elseif (mb_strlen($description, 'UTF-8') > 1000) {
                $errors['description'] = 'Không nhập quá 1000 ký tự.';
            }
        }

        $rawAvatar = $input['avatar'] ?? null;
        $trimmedAvatar = is_string($rawAvatar) ? trim($rawAvatar) : '';
        if ($isValidateStep) {
            $avatarPending = ($input['avatar_pending'] ?? false) === true;
            $hasValidAvatar = $trimmedAvatar !== '' && upload_is_valid_filename($trimmedAvatar);
            if (!$avatarPending && !$hasValidAvatar) {
                $errors['avatar'] = 'Hãy chọn avatar.';
            } else {
                $avatar = $hasValidAvatar ? $trimmedAvatar : '';
            }
        } else {
            if ($trimmedAvatar === '' || !upload_is_pending('avatar', $trimmedAvatar)) {
                $errors['avatar'] = 'Hãy chọn avatar.';
            } else {
                $avatar = $trimmedAvatar;
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu người dùng không hợp lệ.', $errors);
        }

        return [
            'name' => $name,
            'type' => $type,
            'user_code' => $userCode,
            'email' => $email,
            'password' => $password,
            'description' => $description,
            'avatar' => $avatar,
        ];
    }

    public function validateCreate(array $input): void
    {
        $validated = $this->validateAdminCreateInput($input, true);
        unset($validated['password']);
        json_response(true, 'Dữ liệu hợp lệ.', $validated, 200);
    }

    public function store(array $input): void
    {
        $submittedAvatar = isset($input['avatar']) && is_string($input['avatar'])
            ? trim($input['avatar'])
            : '';

        try {
            $validated = $this->validateAdminCreateInput($input, false);
            $passwordHash = password_hash($validated['password'], PASSWORD_DEFAULT);

            $created = $this->model->createByAdmin(
                $validated['type'],
                $validated['name'],
                $validated['user_code'],
                $validated['email'],
                $passwordHash,
                $validated['description'],
                $validated['avatar']
            );
        } catch (PDOException $exception) {
            $this->cleanupOrphanAvatar($submittedAvatar);
            if ($this->isIntegrityConstraintViolation($exception)) {
                $dupErrors = [];
                $candidateCode = isset($input['user_code']) && is_string($input['user_code']) ? trim($input['user_code']) : '';
                $candidateEmail = isset($input['email']) && is_string($input['email']) ? trim($input['email']) : '';
                if ($candidateCode !== '' && $this->model->existsByUserCode($candidateCode)) {
                    $dupErrors['user_code'] = 'ID đã tồn tại.';
                }
                if ($candidateEmail !== '' && $this->model->existsByEmail($candidateEmail)) {
                    $dupErrors['email'] = 'Email đã được đăng ký.';
                }
                if ($dupErrors === []) {
                    $dupErrors['email'] = 'ID hoặc email đã tồn tại.';
                }
                throw new ApiException(422, 'Dữ liệu người dùng không hợp lệ.', $dupErrors);
            }
            throw $exception;
        } catch (Throwable $exception) {
            $this->cleanupOrphanAvatar($submittedAvatar);
            throw $exception;
        }

        upload_consume_pending('avatar', $validated['avatar']);
        json_response(true, 'Bạn đã đăng ký thành công người dùng.', $created, 201);
    }

    public function validateAdminUpdateInput(array $input, array $existingUser, bool $isValidateStep): array
    {
        $errors = [];
        $id = (int) $existingUser['id'];
        $existingAvatar = isset($existingUser['avatar']) && is_string($existingUser['avatar'])
            ? trim($existingUser['avatar'])
            : '';

        $name = '';
        $type = 0;
        $userCode = '';
        $email = '';
        $password = null;
        $description = '';
        $avatar = $existingAvatar;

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

        $rawType = $input['type'] ?? null;
        if (is_int($rawType) && ($rawType === 1 || $rawType === 2)) {
            $type = $rawType;
        } elseif (is_string($rawType)) {
            $trimmedType = trim($rawType);
            if ($trimmedType === '1' || $trimmedType === '2') {
                $type = (int) $trimmedType;
            } else {
                $errors['type'] = 'Hãy chọn phân loại.';
            }
        } else {
            $errors['type'] = 'Hãy chọn phân loại.';
        }

        $rawUserCode = $input['user_code'] ?? null;
        if (!is_string($rawUserCode)) {
            $errors['user_code'] = 'Hãy nhập ID.';
        } elseif (!mb_check_encoding($rawUserCode, 'UTF-8')) {
            $errors['user_code'] = 'Chỉ nhập không quá 10 ký tự chữ hoặc số tiếng Anh.';
        } else {
            $userCode = trim($rawUserCode);
            if ($userCode === '') {
                $errors['user_code'] = 'Hãy nhập ID.';
            } elseif (preg_match('/^[A-Za-z0-9]{1,10}$/', $userCode) !== 1) {
                $errors['user_code'] = 'Chỉ nhập không quá 10 ký tự chữ hoặc số tiếng Anh.';
            } elseif ($this->model->existsByUserCode($userCode, $id)) {
                $errors['user_code'] = 'ID đã tồn tại.';
            }
        }

        $rawEmail = $input['email'] ?? null;
        if (!is_string($rawEmail)) {
            $errors['email'] = 'Hãy nhập email.';
        } elseif (!mb_check_encoding($rawEmail, 'UTF-8')) {
            $errors['email'] = 'Email không đúng định dạng.';
        } else {
            $email = trim($rawEmail);
            if ($email === '') {
                $errors['email'] = 'Hãy nhập email.';
            } elseif (mb_strlen($email, 'UTF-8') > 100) {
                $errors['email'] = 'Không nhập quá 100 ký tự.';
            } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
                $errors['email'] = 'Email không đúng định dạng.';
            } elseif ($this->model->existsByEmail($email, $id)) {
                $errors['email'] = 'Email đã được đăng ký.';
            }
        }

        $rawPassword = $input['password'] ?? null;
        if ($rawPassword === null || $rawPassword === '') {
            $password = null;
        } elseif (!is_string($rawPassword) || !mb_check_encoding($rawPassword, 'UTF-8')) {
            $errors['password'] = 'Mật khẩu phải có cả chữ và số.';
        } else {
            $passwordLength = mb_strlen($rawPassword, 'UTF-8');
            if ($passwordLength < 8 || $passwordLength > 32) {
                $errors['password'] = 'Mật khẩu từ 8 đến 32 ký tự.';
            } elseif (preg_match('/[A-Za-z]/', $rawPassword) !== 1 || preg_match('/[0-9]/', $rawPassword) !== 1) {
                $errors['password'] = 'Mật khẩu phải có cả chữ và số.';
            } else {
                $password = $rawPassword;
            }
        }

        $rawDescription = $input['description'] ?? null;
        if (!is_string($rawDescription)) {
            $errors['description'] = 'Hãy nhập mô tả chi tiết.';
        } elseif (!mb_check_encoding($rawDescription, 'UTF-8')) {
            $errors['description'] = 'Mô tả chi tiết phải là chuỗi UTF-8 hợp lệ.';
        } else {
            $description = trim($rawDescription);
            if ($description === '') {
                $errors['description'] = 'Hãy nhập mô tả chi tiết.';
            } elseif (mb_strlen($description, 'UTF-8') > 1000) {
                $errors['description'] = 'Không nhập quá 1000 ký tự.';
            }
        }

        $rawAvatar = $input['avatar'] ?? null;
        if ($rawAvatar !== null && !is_string($rawAvatar)) {
            $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
        } else {
            $trimmedAvatar = is_string($rawAvatar) ? trim($rawAvatar) : '';
            if ($isValidateStep) {
                $avatarPending = ($input['avatar_pending'] ?? false) === true;
                if ($trimmedAvatar === '') {
                    $avatar = $avatarPending ? '' : $existingAvatar;
                } elseif (!upload_is_valid_filename($trimmedAvatar)) {
                    $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
                } else {
                    $avatar = $trimmedAvatar;
                }
            } else {
                if ($trimmedAvatar === '' || $trimmedAvatar === $existingAvatar) {
                    $avatar = $existingAvatar;
                } elseif (!upload_is_pending('avatar', $trimmedAvatar)) {
                    $errors['avatar'] = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
                } else {
                    $avatar = $trimmedAvatar;
                }
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu người dùng không hợp lệ.', $errors);
        }

        return [
            'name' => $name,
            'type' => $type,
            'user_code' => $userCode,
            'email' => $email,
            'password' => $password,
            'description' => $description,
            'avatar' => $avatar,
        ];
    }

    public function validateUpdate(int $id, array $input, ?array $existing = null): void
    {
        $existingUser = $existing ?? $this->requireExistingUser($id);
        $validated = $this->validateAdminUpdateInput($input, $existingUser, true);
        unset($validated['password']);
        json_response(true, 'Dữ liệu hợp lệ.', $validated, 200);
    }

    public function update(int $id, array $input, ?array $existing = null): void
    {
        $existingUser = $existing ?? $this->requireExistingUser($id);
        $oldAvatar = isset($existingUser['avatar']) && is_string($existingUser['avatar'])
            ? trim($existingUser['avatar'])
            : '';
        $submittedAvatar = isset($input['avatar']) && is_string($input['avatar'])
            ? trim($input['avatar'])
            : '';
        $isNewUploadedAvatar = $submittedAvatar !== '' && $submittedAvatar !== $oldAvatar;

        try {
            $validated = $this->validateAdminUpdateInput($input, $existingUser, false);
            $passwordHash = $validated['password'] !== null
                ? password_hash($validated['password'], PASSWORD_DEFAULT)
                : null;

            $updated = $this->model->updateByAdmin(
                $id,
                $validated['type'],
                $validated['name'],
                $validated['user_code'],
                $validated['email'],
                $validated['description'],
                $validated['avatar'],
                $passwordHash
            );
            if ($updated === null) {
                throw new ApiException(404, 'Không tìm thấy người dùng.');
            }
        } catch (PDOException $exception) {
            if ($isNewUploadedAvatar) {
                $this->cleanupOrphanAvatar($submittedAvatar);
            }
            if ($this->isIntegrityConstraintViolation($exception)) {
                $dupErrors = [];
                $candidateCode = isset($input['user_code']) && is_string($input['user_code']) ? trim($input['user_code']) : '';
                $candidateEmail = isset($input['email']) && is_string($input['email']) ? trim($input['email']) : '';
                if ($candidateCode !== '' && $this->model->existsByUserCode($candidateCode, $id)) {
                    $dupErrors['user_code'] = 'ID đã tồn tại.';
                }
                if ($candidateEmail !== '' && $this->model->existsByEmail($candidateEmail, $id)) {
                    $dupErrors['email'] = 'Email đã được đăng ký.';
                }
                if ($dupErrors === []) {
                    $dupErrors['email'] = 'ID hoặc email đã tồn tại.';
                }
                throw new ApiException(422, 'Dữ liệu người dùng không hợp lệ.', $dupErrors);
            }
            throw $exception;
        } catch (Throwable $exception) {
            if ($isNewUploadedAvatar) {
                $this->cleanupOrphanAvatar($submittedAvatar);
            }
            throw $exception;
        }

        $newAvatar = $validated['avatar'];
        upload_consume_pending('avatar', $newAvatar);
        if ($newAvatar !== '' && $oldAvatar !== '' && $newAvatar !== $oldAvatar) {
            upload_delete_file('avatar', $oldAvatar);
        }

        json_response(true, 'Bạn đã cập nhật thành công người dùng.', $updated, 200);
    }

    public function lock(int $id): void
    {
        $user = $this->model->findById($id);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        if (!$this->model->updateStatusIfCurrent($id, 1, 2)) {
            throw new ApiException(409, 'Không thể khóa tài khoản ở trạng thái hiện tại.');
        }

        json_response(true, 'Đã khóa tài khoản.', ['id' => $id, 'status' => 2], 200);
    }

    public function unlock(int $id): void
    {
        $user = $this->model->findById($id);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        if (!$this->model->updateStatusIfCurrent($id, 2, 1)) {
            throw new ApiException(409, 'Không thể mở khóa tài khoản ở trạng thái hiện tại.');
        }

        json_response(true, 'Đã mở khóa tài khoản.', ['id' => $id, 'status' => 1], 200);
    }

    public function resetPassword(int $id): void
    {
        $user = $this->model->findById($id);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        if ((int) ($user['reset_requested'] ?? 0) !== 1) {
            throw new ApiException(409, 'Người dùng không có yêu cầu cấp lại mật khẩu.');
        }

        $newPassword = $this->generateTemporaryPassword(10);
        $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
        $userName = (string) ($user['name'] ?? '');
        $userEmail = (string) ($user['email'] ?? '');

        $pdo = db();
        $pdo->beginTransaction();
        try {
            $updated = $this->model->resetPasswordWithRequest($id, $passwordHash);
            if (!$updated) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw new ApiException(409, 'Yêu cầu cấp lại mật khẩu đã được xử lý trước đó.');
            }

            $body = "Xin chào {$userName},\n"
                . "Theo yêu cầu của bạn, quản trị viên đã cấp lại mật khẩu.\n"
                . "Mật khẩu mới: {$newPassword}\n"
                . "Hãy đăng nhập và đổi mật khẩu ngay tại màn hình Hồ sơ.\n"
                . "Nếu bạn không yêu cầu, hãy liên hệ quản trị viên.";

            $sent = mail_send($userEmail, '[Quản lý thư viện] Mật khẩu mới của bạn', $body);
            if (!$sent) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                error_log(sprintf('[user] Failed to send reset password email for user_id=%d (%s).', $id, $userEmail));
                throw new ApiException(500, 'Không gửi được email, vui lòng thử lại.');
            }

            $pdo->commit();
        } catch (Throwable $exception) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $exception;
        }

        json_response(true, "Đã gửi mật khẩu mới tới {$userEmail}.", ['id' => $id], 200);
    }

    public function destroy(int $id): void
    {
        $user = $this->model->findById($id);
        if ($user === null) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        $loanCounts = $this->model->getLoanCounts($id);
        if ((int) ($loanCounts['active'] ?? 0) > 0) {
            throw new ApiException(409, 'Người dùng đang mượn sách, không thể xóa. Hãy khóa tài khoản.');
        }
        if ((int) ($loanCounts['total'] ?? 0) > 0) {
            throw new ApiException(409, 'Người dùng đã có lịch sử mượn, không thể xóa. Hãy khóa tài khoản.');
        }

        try {
            $deleted = $this->model->deleteById($id);
        } catch (PDOException $exception) {
            if ($this->isIntegrityConstraintViolation($exception)) {
                throw new ApiException(409, 'Người dùng đã có lịch sử mượn, không thể xóa. Hãy khóa tài khoản.');
            }
            throw $exception;
        }

        if (!$deleted) {
            throw new ApiException(404, 'Không tìm thấy người dùng.');
        }

        $avatar = isset($user['avatar']) && is_string($user['avatar']) ? $user['avatar'] : null;
        upload_delete_file('avatar', $avatar);

        json_response(true, 'Đã xóa tài khoản.', ['deleted_id' => $id], 200);
    }

    private function generateTemporaryPassword(int $length = 10): string
    {
        $upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        $lower = 'abcdefghijklmnopqrstuvwxyz';
        $digits = '0123456789';
        $all = $upper . $lower . $digits;

        $chars = [
            $upper[random_int(0, strlen($upper) - 1)],
            $lower[random_int(0, strlen($lower) - 1)],
            $digits[random_int(0, strlen($digits) - 1)],
        ];

        $allMax = strlen($all) - 1;
        for ($i = count($chars); $i < $length; $i++) {
            $chars[] = $all[random_int(0, $allMax)];
        }

        for ($i = count($chars) - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            [$chars[$i], $chars[$j]] = [$chars[$j], $chars[$i]];
        }

        return implode('', $chars);
    }

    private function cleanupOrphanAvatar(string $avatar): void
    {
        upload_discard_pending('avatar', $avatar);
    }

    private function isIntegrityConstraintViolation(PDOException $exception): bool
    {
        $sqlState = (string) ($exception->errorInfo[0] ?? $exception->getCode());
        return $sqlState === '23000';
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();
    require_admin();

    $method = require_method(['GET', 'POST', 'PUT', 'DELETE']);
    $controller = new UserController(new UserModel(db()));

    switch ($method) {
        case 'GET':
            if (array_key_exists('id', $_GET)) {
                $id = positive_integer($_GET['id'], 'id');
                $controller->show($id);
            } else {
                $controller->index($_GET);
            }
            break;

        case 'POST':
            auth_verify_csrf();
            $rawAction = $_GET['action'] ?? null;
            if ($rawAction !== null && !is_string($rawAction)) {
                throw new ApiException(400, 'Tham số action không hợp lệ.');
            }
            $action = $rawAction === null ? '' : trim($rawAction);

            if ($action === 'validate') {
                if (array_key_exists('id', $_GET)) {
                    $id = positive_integer($_GET['id'], 'id');
                    $existing = $controller->requireExistingUser($id);
                    $input = read_json_body();
                    $controller->validateUpdate($id, $input, $existing);
                } else {
                    $input = read_json_body();
                    $controller->validateCreate($input);
                }
            } elseif ($action === '' || $action === 'create') {
                if (array_key_exists('id', $_GET)) {
                    throw new ApiException(400, 'Không truyền tham số id khi tạo mới người dùng.');
                }
                $input = read_json_body();
                $controller->store($input);
            } elseif ($action === 'lock') {
                $id = positive_integer($_GET['id'] ?? null, 'id');
                $controller->lock($id);
            } elseif ($action === 'unlock') {
                $id = positive_integer($_GET['id'] ?? null, 'id');
                $controller->unlock($id);
            } elseif ($action === 'reset_password') {
                $id = positive_integer($_GET['id'] ?? null, 'id');
                $controller->resetPassword($id);
            } else {
                throw new ApiException(400, 'Hành động không được hỗ trợ.');
            }
            break;

        case 'PUT':
            auth_verify_csrf();
            $id = positive_integer($_GET['id'] ?? null, 'id');
            $existing = $controller->requireExistingUser($id);
            $input = read_json_body();
            $controller->update($id, $input, $existing);
            break;

        case 'DELETE':
            auth_verify_csrf();
            $id = positive_integer($_GET['id'] ?? null, 'id');
            $controller->destroy($id);
            break;
    }
}
