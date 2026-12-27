<?php
declare(strict_types=1);

require_once __DIR__ . '/api.php';

/**
 * Tra ve thu muc luu tru tuyet doi cho loai anh hop le ('avatar' | 'cover').
 */
function upload_dir(string $target): string
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        throw new ApiException(400, 'Loại tệp tải lên không hợp lệ.');
    }

    $webRoot = realpath(__DIR__ . '/../../web');
    if ($webRoot === false) {
        $webRoot = __DIR__ . '/../../web';
    }

    $dir = $webRoot . DIRECTORY_SEPARATOR . $target;
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new ApiException(500, 'Không thể tạo thư mục lưu trữ ảnh.');
    }

    return $dir;
}

/**
 * Kiem tra ten tep anh luu tru chi gom ky tu an toan va phan mo rong cho phep.
 */
function upload_is_valid_filename(string $filename, ?string $target = null): bool
{
    if ($target === 'cover') {
        return preg_match('/^[A-Za-z0-9_-]+\.(jpg|jpeg|png)$/i', $filename) === 1;
    }

    return preg_match('/^[A-Za-z0-9_-]+\.(jpg|jpeg|png|gif)$/i', $filename) === 1;
}

/**
 * Kiem tra tep anh co ton tai an toan trong thu muc web/{target} hay khong.
 */
function upload_file_exists(string $target, string $filename): bool
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        return false;
    }
    if (!upload_is_valid_filename($filename, $target)) {
        return false;
    }

    $path = upload_dir($target) . DIRECTORY_SEPARATOR . $filename;
    return is_file($path);
}

/**
 * Xoa tep anh an toan neu ten tep hop le va dang ton tai.
 */
function upload_delete_file(string $target, ?string $filename): void
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        return;
    }
    if ($filename === null || $filename === '' || !upload_is_valid_filename($filename, $target)) {
        return;
    }

    $path = upload_dir($target) . DIRECTORY_SEPARATOR . $filename;
    if (is_file($path)) {
        @unlink($path);
    }
}

/**
 * Danh sach ten tep da upload trong phien hien tai nhung chua gan vao ban ghi DB.
 *
 * @return list<string>
 */
function upload_pending_files(string $target): array
{
    $files = $_SESSION['pending_uploads'][$target] ?? [];
    if (!is_array($files)) {
        return [];
    }

    return array_values(array_filter($files, 'is_string'));
}

/**
 * Ghi nhan tep vua luu vao danh sach tam cua phien hien tai de don tep rac neu can.
 */
function upload_mark_pending(string $target, string $filename): void
{
    $files = upload_pending_files($target);
    $files[] = $filename;

    while (count($files) > 10) {
        $evicted = array_shift($files);
        if (is_string($evicted) && $evicted !== '') {
            upload_delete_file($target, $evicted);
        }
    }

    $_SESSION['pending_uploads'][$target] = $files;
}

/**
 * Kiem tra tep co thuoc phien upload tam hien tai va ton tai tren dia khong.
 */
function upload_is_pending(string $target, string $filename): bool
{
    return in_array($filename, upload_pending_files($target), true)
        && upload_file_exists($target, $filename);
}

/**
 * Go ten tep khoi danh sach tam sau khi da gan vao ban ghi DB thanh cong.
 */
function upload_consume_pending(string $target, string $filename): void
{
    $_SESSION['pending_uploads'][$target] = array_values(array_filter(
        upload_pending_files($target),
        static fn (string $item): bool => $item !== $filename
    ));
}

/**
 * Xoa tep upload tam neu thao tac luu DB that bai.
 */
function upload_discard_pending(string $target, string $filename): void
{
    if (!upload_is_pending($target, $filename)) {
        return;
    }

    upload_delete_file($target, $filename);
    upload_consume_pending($target, $filename);
}

/**
 * Kiem tra dinh dang, MIME thuc, kich thuoc toi da 2MB va luu tep anh (hoac dry_run).
 *
 * @return array{valid: bool, filename: ?string, url?: string}
 */
function upload_validate_and_store(array $file, string $target, bool $dryRun = false): array
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        throw new ApiException(400, 'Loại tệp tải lên không hợp lệ.');
    }

    $maxBytes = 2 * 1024 * 1024; // 2MB

    if ($target === 'avatar') {
        $field = 'avatar';
        $missingMsg = 'Hãy chọn avatar.';
        $sizeMsg = 'Avatar không vượt quá 2MB.';
        $typeMsg = 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.';
        $allowedExts = ['jpg', 'jpeg', 'png', 'gif'];
        $allowedMimes = ['image/jpeg', 'image/png', 'image/gif'];
        $allowedImageTypes = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_GIF];
    } else {
        $field = 'cover';
        $missingMsg = 'Hãy chọn ảnh bìa.';
        $sizeMsg = 'Ảnh bìa phải là jpg, jpeg, png và không quá 2MB.';
        $typeMsg = 'Ảnh bìa phải là jpg, jpeg, png và không quá 2MB.';
        $allowedExts = ['jpg', 'jpeg', 'png'];
        $allowedMimes = ['image/jpeg', 'image/png'];
        $allowedImageTypes = [IMAGETYPE_JPEG, IMAGETYPE_PNG];
    }

    // Truong hop request vuot post_max_size khien PHP bo trong $_FILES.
    if ($file === [] && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maxBytes) {
        throw new ApiException(422, $sizeMsg, [$field => $sizeMsg]);
    }
    if ($file === [] || !isset($file['error']) || !is_int($file['error'])) {
        throw new ApiException(422, $missingMsg, [$field => $missingMsg]);
    }

    $errorCode = $file['error'];
    if ($errorCode === UPLOAD_ERR_NO_FILE) {
        throw new ApiException(422, $missingMsg, [$field => $missingMsg]);
    }
    if ($errorCode === UPLOAD_ERR_INI_SIZE || $errorCode === UPLOAD_ERR_FORM_SIZE) {
        throw new ApiException(422, $sizeMsg, [$field => $sizeMsg]);
    }
    if ($errorCode !== UPLOAD_ERR_OK) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $tmpPath = isset($file['tmp_name']) && is_string($file['tmp_name']) ? $file['tmp_name'] : '';
    $originalName = isset($file['name']) && is_string($file['name']) ? $file['name'] : '';
    $reportedSize = isset($file['size']) && is_int($file['size'])
        ? $file['size']
        : (isset($file['size']) && is_string($file['size']) && ctype_digit($file['size']) ? (int) $file['size'] : 0);

    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $actualSize = @filesize($tmpPath);
    if ($reportedSize <= 0 || $actualSize === false || $actualSize <= 0) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }
    if ($reportedSize > $maxBytes || $actualSize > $maxBytes) {
        throw new ApiException(422, $sizeMsg, [$field => $sizeMsg]);
    }

    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    if ($ext === '' || !in_array($ext, $allowedExts, true)) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $realMime = $finfo->file($tmpPath);
    if (!is_string($realMime) || !in_array($realMime, $allowedMimes, true)) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $imageInfo = @getimagesize($tmpPath);
    if ($imageInfo === false || !isset($imageInfo[2]) || !in_array($imageInfo[2], $allowedImageTypes, true)) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    if ($dryRun) {
        return [
            'valid' => true,
            'filename' => null,
        ];
    }

    $filename = str_replace('.', '', uniqid('', true)) . '.' . $ext;
    $destination = upload_dir($target) . DIRECTORY_SEPARATOR . $filename;
    if (!move_uploaded_file($tmpPath, $destination)) {
        throw new ApiException(500, 'Không thể lưu tệp ảnh tải lên.');
    }

    return [
        'valid' => true,
        'filename' => $filename,
        'url' => '/web/' . $target . '/' . $filename,
    ];
}
