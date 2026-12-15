<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/transaction.php';

class LedgerHistoryController
{
    private TransactionModel $model;

    public function __construct(TransactionModel $model)
    {
        $this->model = $model;
    }

    public function summary(array $query): void
    {
        $mode = $this->parseMode($query);
        $filters = $this->parseFilters($query);
        $pagination = pagination_10_20($query);

        $result = $this->model->searchHistorySummary($mode, $filters, $pagination);
        $result['filters'] = $filters;

        json_response(true, 'Tải lịch sử mượn thành công.', $result, 200);
    }

    public function detailByBook(int $bookId, array $query): void
    {
        $target = $this->model->findBookTarget($bookId);
        if ($target === null) {
            throw new ApiException(404, 'Không tìm thấy đầu sách.');
        }

        $filters = $this->parseFilters($query);
        $pagination = pagination_10_20($query);
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');
        $detail = $this->model->findHistoryDetail('book', $bookId, $filters, $pagination, $today);

        json_response(true, 'Tải chi tiết lịch sử mượn theo sách thành công.', [
            'target_type' => 'book',
            'target' => $target,
            'summary' => $detail['summary'],
            'filters' => [
                'book' => '',
                'reader' => $filters['reader'],
                'from_date' => $filters['from_date'],
                'to_date' => $filters['to_date'],
            ],
            'items' => $detail['items'],
            'pagination' => $detail['pagination'],
        ], 200);
    }

    public function detailByUser(int $userId, array $query): void
    {
        $target = $this->model->findUserTarget($userId);
        if ($target === null) {
            throw new ApiException(404, 'Không tìm thấy bạn đọc.');
        }

        $filters = $this->parseFilters($query);
        $pagination = pagination_10_20($query);
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');
        $detail = $this->model->findHistoryDetail('user', $userId, $filters, $pagination, $today);

        json_response(true, 'Tải chi tiết lịch sử mượn theo bạn đọc thành công.', [
            'target_type' => 'user',
            'target' => $target,
            'summary' => $detail['summary'],
            'filters' => [
                'book' => $filters['book'],
                'reader' => '',
                'from_date' => $filters['from_date'],
                'to_date' => $filters['to_date'],
            ],
            'items' => $detail['items'],
            'pagination' => $detail['pagination'],
        ], 200);
    }

    private function parseMode(array $query): string
    {
        $raw = $query['mode'] ?? 'book';
        if (!is_string($raw)) {
            throw new ApiException(422, 'Chế độ hiển thị không hợp lệ.', [
                'mode' => 'Chế độ hiển thị chỉ chấp nhận book hoặc user.',
            ]);
        }

        $mode = trim($raw);
        if ($mode === '') {
            return 'book';
        }
        if (!in_array($mode, ['book', 'user'], true)) {
            throw new ApiException(422, 'Chế độ hiển thị không hợp lệ.', [
                'mode' => 'Chế độ hiển thị chỉ chấp nhận book hoặc user.',
            ]);
        }

        return $mode;
    }

    /**
     * @return array{book: string, reader: string, from_date: ?string, to_date: ?string}
     */
    private function parseFilters(array $query): array
    {
        $errors = [];

        $book = $this->parseKeywordParam($query, 'book', 'Từ khóa sách', $errors);
        $reader = $this->parseKeywordParam($query, 'reader', 'Từ khóa bạn đọc', $errors);

        $hasFromParam = array_key_exists('from_date', $query);
        $hasToParam = array_key_exists('to_date', $query);

        if (!$hasFromParam && !$hasToParam) {
            $today = new DateTimeImmutable('today');
            $fromDate = $today->modify('-12 months')->format('Y-m-d');
            $toDate = $today->format('Y-m-d');
        } else {
            $fromDate = $this->parseDateParam($query, 'from_date', 'Ngày mượn từ', $errors);
            $toDate = $this->parseDateParam($query, 'to_date', 'Ngày mượn đến', $errors);
        }

        if ($fromDate !== null && $toDate !== null && $fromDate > $toDate) {
            $errors['to_date'] = 'Ngày mượn đến phải lớn hơn hoặc bằng ngày mượn từ.';
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Điều kiện lọc không hợp lệ.', $errors);
        }

        return [
            'book' => $book,
            'reader' => $reader,
            'from_date' => $fromDate,
            'to_date' => $toDate,
        ];
    }

    /**
     * @param array<string, string> $errors
     */
    private function parseKeywordParam(array $query, string $field, string $label, array &$errors): string
    {
        if (!array_key_exists($field, $query) || $query[$field] === null) {
            return '';
        }
        if (!is_string($query[$field])) {
            $errors[$field] = $label . ' phải là chuỗi ký tự.';
            return '';
        }
        if (!mb_check_encoding($query[$field], 'UTF-8')) {
            $errors[$field] = $label . ' phải là chuỗi UTF-8 hợp lệ.';
            return '';
        }

        $value = trim($query[$field]);
        if (mb_strlen($value, 'UTF-8') > 100) {
            $errors[$field] = $label . ' tối đa 100 ký tự.';
            return '';
        }

        return $value;
    }

    /**
     * @param array<string, string> $errors
     */
    private function parseDateParam(array $query, string $field, string $label, array &$errors): ?string
    {
        if (!array_key_exists($field, $query) || $query[$field] === null) {
            return null;
        }
        if (!is_string($query[$field])) {
            $errors[$field] = $label . ' phải có định dạng YYYY-MM-DD.';
            return null;
        }

        $value = trim($query[$field]);
        if ($value === '') {
            return null;
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            $errors[$field] = $label . ' không đúng định dạng YYYY-MM-DD.';
            return null;
        }

        $dt = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if ($dt === false || $dt->format('Y-m-d') !== $value) {
            $errors[$field] = $label . ' không phải ngày hợp lệ.';
            return null;
        }

        return $value;
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    require_admin();

    $hasBookId = array_key_exists('book_id', $_GET);
    $hasUserId = array_key_exists('user_id', $_GET);

    if ($hasBookId && $hasUserId) {
        throw new ApiException(422, 'Tham số không hợp lệ.', [
            'book_id' => 'Chỉ truyền book_id hoặc user_id, không truyền đồng thời cả hai.',
        ]);
    }

    $controller = new LedgerHistoryController(new TransactionModel(db()));

    if ($hasBookId) {
        $bookId = positive_integer($_GET['book_id'], 'book_id');
        $controller->detailByBook($bookId, $_GET);
    } elseif ($hasUserId) {
        $userId = positive_integer($_GET['user_id'], 'user_id');
        $controller->detailByUser($userId, $_GET);
    } else {
        $controller->summary($_GET);
    }
}
