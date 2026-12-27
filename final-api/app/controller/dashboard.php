<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../model/transaction.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    require_admin();

    $today = (new DateTimeImmutable('today'))->format('Y-m-d');
    $model = new TransactionModel(db());
    $data = $model->getAdminDashboard($today);

    json_response(true, 'Tải tổng quan hôm nay thành công.', $data, 200);
}
