<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../model/user.php';

class ActivateController
{
    public function __construct(private UserModel $userModel)
    {
    }

    public function activate(string $token): void
    {
        $token = trim($token);
        if ($token === '') {
            json_response(
                false,
                'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.',
                ['state' => 'invalid'],
                400
            );
        }

        $row = $this->userModel->findByActivationToken($token);
        if ($row === null) {
            json_response(
                false,
                'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.',
                ['state' => 'invalid'],
                400
            );
        }

        if ((int) $row['is_expired'] === 1) {
            json_response(
                false,
                'Liên kết kích hoạt đã hết hạn. Vui lòng đăng ký lại.',
                ['state' => 'expired'],
                410
            );
        }

        if (!$this->userModel->activateById((int) $row['id'])) {
            json_response(
                false,
                'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.',
                ['state' => 'invalid'],
                400
            );
        }

        json_response(
            true,
            'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.',
            ['state' => 'success'],
            200
        );
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);

    $token = isset($_GET['token']) && is_string($_GET['token']) ? trim($_GET['token']) : '';
    $controller = new ActivateController(new UserModel(db()));
    $controller->activate($token);
}
