<?php
declare(strict_types=1);

/**
 * BATCH: xoa user chua kich hoat (status = 0) da tao qua 24 gio. Chay moi gio, phut 0.
 *
 * Linux:           0 * * * * php /var/www/final-api/batch/delete_inactive_users.php
 * Windows / XAMPP: C:\xampp\php\php.exe C:\xampp\htdocs\final-api\batch\delete_inactive_users.php
 */
if (php_sapi_name() !== 'cli') {
    http_response_code(403);
    exit;
}

require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/upload.php';

date_default_timezone_set('Asia/Ho_Chi_Minh');

function batch_log(string $message): void
{
    $dir = __DIR__ . '/log';
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }

    $line = date('Y-m-d H:i:s') . '  ' . preg_replace('/\s+/', ' ', $message) . PHP_EOL;
    if (@file_put_contents($dir . '/delete_inactive_users.log', $line, FILE_APPEND | LOCK_EX) === false) {
        error_log('delete_inactive_users: khong ghi duoc nhat ky. ' . trim($line));
    }
}

$db = null;

try {
    $db = db();
    $db->beginTransaction();

    // Mot moc thoi gian cho ca hai cau lenh, de user vua qua 24 gio o giua khong bi xoa ma sot anh.
    $cutoff = (string) $db->query('SELECT NOW() - INTERVAL 1 DAY')->fetchColumn();
    $condition = ' FROM users WHERE status = 0 AND created < :cutoff';

    // FOR UPDATE: user dang kich hoat phai cho, nen danh sach anh luon khop voi cac dong bi xoa.
    $selectStmt = $db->prepare('SELECT id, email, avatar' . $condition . ' FOR UPDATE');
    $selectStmt->execute([':cutoff' => $cutoff]);
    $users = $selectStmt->fetchAll();

    $deleteStmt = $db->prepare('DELETE' . $condition);
    $deleteStmt->execute([':cutoff' => $cutoff]);
    $deleted = $deleteStmt->rowCount();

    $db->commit();
} catch (Throwable $exception) {
    if ($db !== null && $db->inTransaction()) {
        $db->rollBack();
    }
    error_log((string) $exception);
    batch_log('ERROR ' . $exception->getMessage());
    exit(1);
}

foreach ($users as $user) {
    upload_delete_file('avatar', (string) $user['avatar']);
}

batch_log("deleted {$deleted} users");
exit(0);
