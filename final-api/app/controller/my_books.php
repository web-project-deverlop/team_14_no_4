<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/loan_rule.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/transaction.php';

class MyBooksController
{
    private TransactionModel $model;

    public function __construct(TransactionModel $model)
    {
        $this->model = $model;
    }

    public function index(array $query, int $userId): void
    {
        $rawPage = $query['history_page'] ?? $query['page'] ?? 1;
        $historyPage = positive_integer($rawPage, 'history_page');
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $data = $this->model->getUserMyBooks($userId, $historyPage, $today);
        json_response(true, 'Tải danh sách sách của tôi thành công.', $data, 200);
    }

    public function renew(array $body, array $query, int $userId): void
    {
        $id = positive_integer($body['id'] ?? $query['id'] ?? null, 'id');
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $transaction = $this->model->renewLoanAtomic($id, $userId, $today);
        json_response(true, 'Gia hạn phiếu mượn thành công.', [
            'transaction' => $transaction,
        ], 200);
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'POST']);
    $user = require_user();

    $controller = new MyBooksController(new TransactionModel(db()));

    if ($method === 'GET') {
        $controller->index($_GET, (int) $user['id']);
    } else {
        auth_verify_csrf();
        $action = isset($_GET['action']) && is_string($_GET['action']) ? trim($_GET['action']) : '';
        if ($action !== 'renew') {
            throw new ApiException(400, 'Tham số action không hợp lệ.', [
                'action' => 'POST chỉ hỗ trợ action=renew.',
            ]);
        }
        $body = read_json_body();
        $controller->renew($body, $_GET, (int) $user['id']);
    }
}
