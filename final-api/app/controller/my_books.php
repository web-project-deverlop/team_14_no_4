<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../common/loan_rule.php';
require_once __DIR__ . '/../model/transaction.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();
    $method = require_method(['GET', 'POST']);
    $user = require_user();

    $today = (new DateTimeImmutable('today'))->format('Y-m-d');
    $con = db();
    $model = new TransactionModel($con);

    if ($method === 'GET') {
        $page = positive_integer($_GET['page'] ?? 1, 'page');
        $result = $model->getUserMyBooks((int) $user['id'], $page, $today);
        json_response(true, 'Lấy danh sách sách của tôi thành công.', $result);
    }

    if (($_GET['action'] ?? '') !== 'renew') {
        throw new ApiException(400, 'Hành động không được hỗ trợ.');
    }

    auth_verify_csrf();
    $body = read_json_body();
    $txId = positive_integer($body['id'] ?? null, 'id');
    $tx = $model->renewLoanAtomic($txId, (int) $user['id'], $today);
    json_response(true, 'Gia hạn phiếu mượn thành công.', ['transaction' => $tx]);
}
