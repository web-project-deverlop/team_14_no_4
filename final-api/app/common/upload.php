<?php
declare(strict_types=1);

require_once __DIR__ . '/api.php';

/**
 * Return the absolute storage directory for an allowed upload target and ensure it exists.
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
 * Validate that a stored filename contains only safe characters and an allowed image extension.
 */
function upload_is_valid_filename(string $filename): bool
{
    return preg_match('/^[A-Za-z0-9_-]+\.(jpg|jpeg|png|gif)$/i', $filename) === 1;
}

/**
 * Check whether a stored upload file exists safely within the target directory.
 */
function upload_file_exists(string $target, string $filename): bool
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        return false;
    }
    if (!upload_is_valid_filename($filename)) {
        return false;
    }

    $path = upload_dir($target) . DIRECTORY_SEPARATOR . $filename;
    return is_file($path);
}

/**
 * Safely delete an existing uploaded file when valid.
 */
function upload_delete_file(string $target, ?string $filename): void
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        return;
    }
    if ($filename === null || $filename === '' || !upload_is_valid_filename($filename)) {
        return;
    }

    $path = upload_dir($target) . DIRECTORY_SEPARATOR . $filename;
    if (is_file($path)) {
        @unlink($path);
    }
}

/**
 * Return the filenames uploaded by the current session that are not attached to a record yet.
 */
function upload_pending_files(string $target): array
{
    $files = $_SESSION['pending_uploads'][$target] ?? [];
    return is_array($files) ? array_values(array_filter($files, 'is_string')) : [];
}

/**
 * Remember a newly stored file as a pending upload of the current session.
 */
function upload_mark_pending(string $target, string $filename): void
{
    $files = upload_pending_files($target);
    $files[] = $filename;

    while (count($files) > 10) {
        $evicted = array_shift($files);
        // Avatars leave this list once attached, so an evicted avatar is an orphan.
        // Covers are attached without being consumed, so their files must be kept.
        if ($target === 'avatar') {
            upload_delete_file($target, $evicted);
        }
    }

    $_SESSION['pending_uploads'][$target] = $files;
}

/**
 * Check that a file exists and was uploaded, but not attached yet, by the current session.
 */
function upload_is_pending(string $target, string $filename): bool
{
    return in_array($filename, upload_pending_files($target), true)
        && upload_file_exists($target, $filename);
}

/**
 * Forget a pending upload once it has been attached to a record.
 */
function upload_consume_pending(string $target, string $filename): void
{
    $_SESSION['pending_uploads'][$target] = array_values(array_filter(
        upload_pending_files($target),
        static fn (string $file): bool => $file !== $filename
    ));
}

/**
 * Delete an unused upload, but only when it is pending in the current session.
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
 * Validate an uploaded image file for avatar or book cover, and optionally persist it to disk.
 */
function upload_validate_and_store(array $file, string $target, bool $dryRun = false): array
{
    if (!in_array($target, ['avatar', 'cover'], true)) {
        throw new ApiException(400, 'Loại tệp tải lên không hợp lệ.');
    }

    $maxBytes = 2097152; // 2 MB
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

    // PHP drops the whole body, so no file arrives, when a request exceeds post_max_size.
    if ($file === [] && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maxBytes) {
        throw new ApiException(422, $sizeMsg, [$field => $sizeMsg]);
    }
    if ($file === [] || !isset($file['error']) || !is_int($file['error'])) {
        throw new ApiException(422, $missingMsg, [$field => $missingMsg]);
    }

    $error = $file['error'];
    if ($error === UPLOAD_ERR_NO_FILE) {
        throw new ApiException(422, $missingMsg, [$field => $missingMsg]);
    }
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        throw new ApiException(422, $sizeMsg, [$field => $sizeMsg]);
    }
    if ($error !== UPLOAD_ERR_OK) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $tmp = isset($file['tmp_name']) && is_string($file['tmp_name']) ? $file['tmp_name'] : '';
    $originalName = isset($file['name']) && is_string($file['name']) ? $file['name'] : '';
    $reportedSize = isset($file['size']) && is_int($file['size'])
        ? $file['size']
        : (isset($file['size']) && is_numeric($file['size']) ? (int) $file['size'] : 0);

    if ($tmp === '' || !is_uploaded_file($tmp)) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $actualSize = @filesize($tmp);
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
    $mime = $finfo->file($tmp);
    if (!is_string($mime) || !in_array($mime, $allowedMimes, true)) {
        throw new ApiException(422, $typeMsg, [$field => $typeMsg]);
    }

    $imageInfo = @getimagesize($tmp);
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
    if (!move_uploaded_file($tmp, $destination)) {
        throw new ApiException(500, 'Không thể lưu tệp ảnh tải lên.');
    }

    return [
        'valid' => true,
        'filename' => $filename,
        'url' => '/web/' . $target . '/' . $filename,
    ];
}
