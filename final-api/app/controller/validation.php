<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/common.php';

function require_string_field(
    array $input,
    string $field,
    string $label,
    int $maxLength = 255,
    int $minLength = 1,
    ?string $emptyMessage = null
): string {
    $raw = $input[$field] ?? null;
    if (!is_string($raw)) {
        $message = $emptyMessage ?? ('Hãy nhập ' . $label . '.');
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [$field => $message]);
    }
    if (!mb_check_encoding($raw, 'UTF-8')) {
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [$field => $label . ' phải là chuỗi UTF-8 hợp lệ.']);
    }

    $value = trim($raw);
    if ($value === '') {
        $message = $emptyMessage ?? ('Hãy nhập ' . $label . '.');
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [$field => $message]);
    }

    $length = mb_strlen($value, 'UTF-8');
    if ($length < $minLength) {
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [
            $field => $label . ' tối thiểu ' . $minLength . ' ký tự.',
        ]);
    }
    if ($length > $maxLength) {
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [
            $field => $label . ' tối đa ' . $maxLength . ' ký tự.',
        ]);
    }

    return $value;
}

function optional_string_field(
    array $input,
    string $field,
    string $label,
    int $maxLength = 255
): ?string {
    if (!array_key_exists($field, $input) || $input[$field] === null) {
        return null;
    }
    if (!is_string($input[$field])) {
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [$field => $label . ' phải là chuỗi ký tự.']);
    }
    if (!mb_check_encoding($input[$field], 'UTF-8')) {
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [$field => $label . ' phải là chuỗi UTF-8 hợp lệ.']);
    }

    $value = empty_to_null($input[$field]);
    if ($value === null) {
        return null;
    }
    if (mb_strlen($value, 'UTF-8') > $maxLength) {
        throw new ApiException(422, 'Dữ liệu đầu vào không hợp lệ.', [
            $field => $label . ' tối đa ' . $maxLength . ' ký tự.',
        ]);
    }

    return $value;
}

function pagination_10_20(array $query): array
{
    $page = positive_integer($query['page'] ?? 1, 'page');
    $perPage = positive_integer($query['per_page'] ?? 10, 'per_page');

    if ($page > 1000000) {
        throw new ApiException(422, 'Tham số phân trang vượt quá giới hạn.', [
            'page' => 'Số trang không được vượt quá 1000000.',
        ]);
    }
    if (!in_array($perPage, [10, 20], true)) {
        throw new ApiException(422, 'Tham số phân trang không hợp lệ.', [
            'per_page' => 'Số dòng mỗi trang chỉ chấp nhận 10 hoặc 20.',
        ]);
    }

    return [
        'page' => $page,
        'per_page' => $perPage,
        'offset' => ($page - 1) * $perPage,
    ];
}

function empty_to_null(?string $v): ?string
{
    if ($v === null) {
        return null;
    }
    $trimmed = trim($v);
    return $trimmed === '' ? null : $trimmed;
}

function escape_like(string $v): string
{
    return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $v);
}
