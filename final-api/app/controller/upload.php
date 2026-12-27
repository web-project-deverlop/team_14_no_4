<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/upload.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    if (ob_get_level() > 0) {
        ob_clean();
    }

    api_init();
    auth_start_session();
    require_method(['POST']);
    auth_verify_csrf();

    $rawTarget = $_GET['target'] ?? '';
    if (!is_string($rawTarget)) {
        throw new ApiException(400, 'Tham số target không hợp lệ.');
    }

    $target = trim($rawTarget);
    if ($target === 'cover') {
        require_admin();
    } elseif ($target !== 'avatar') {
        throw new ApiException(400, 'Tham số target không hợp lệ.');
    }

    $dryRun = (($_GET['dry_run'] ?? '') === '1');
    $uploadedFile = $_FILES['file'] ?? ($_FILES['image'] ?? ($_FILES[$target] ?? []));
    if (!is_array($uploadedFile)) {
        $uploadedFile = [];
    }

    $result = upload_validate_and_store($uploadedFile, $target, $dryRun);
    if (!$dryRun && is_string($result['filename'])) {
        upload_mark_pending($target, $result['filename']);
    }

    $message = $dryRun ? 'Tệp ảnh hợp lệ.' : 'Tải ảnh lên thành công.';
    json_response(true, $message, $result, 200);
}
