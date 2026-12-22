<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../model/transaction.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();
    require_method(['GET']);
    require_admin();

    $today = (new DateTimeImmutable('today'))->format('Y-m-d');
    $con = db();
    $model = new TransactionModel($con);
    $data = $model->getAdminDashboard($today);
    $data['today'] = $today;
    json_response(true, 'Lấy tổng quan quản trị thành công.', $data);
}
