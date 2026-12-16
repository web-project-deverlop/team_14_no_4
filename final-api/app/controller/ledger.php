<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/loan_rule.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/transaction.php';

class LedgerController
{
    private TransactionModel $model;

    public function __construct(TransactionModel $model)
    {
        $this->model = $model;
    }

    public function index(array $query): void
    {
        $filters = $this->parseFilters($query);
        $pagination = pagination_10_20($query);
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $result = $this->model->searchLedger($filters, $pagination, $today);
        json_response(true, 'Tải sổ mượn trả thành công.', $result, 200);
    }

    public function returnLoan(array $body, array $query, int $adminId): void
    {
        $id = positive_integer($body['id'] ?? $query['id'] ?? null, 'id');
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $transaction = $this->model->returnLoanAtomic($id, $adminId, $today);
        json_response(true, 'Xác nhận trả sách thành công.', [
            'transaction' => $transaction,
        ], 200);
    }

    public function renewLoan(array $body, array $query): void
    {
        $id = positive_integer($body['id'] ?? $query['id'] ?? null, 'id');
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $transaction = $this->model->renewLoanAtomic($id, null, $today);
        json_response(true, 'Gia hạn phiếu mượn thành công.', [
            'transaction' => $transaction,
        ], 200);
    }

    /**
     * @return array{status: string, overdue_group: string, book: string, reader: string, from_date: ?string, to_date: ?string}
     */
    private function parseFilters(array $query): array
    {
        $errors = [];

        $allowedStatuses = ['active', 'borrowing', 'overdue', 'returned', 'returned_late', 'all'];
        $status = 'active';
        if (array_key_exists('status', $query) && $query['status'] !== null) {
            if (!is_string($query['status'])) {
                $errors['status'] = 'Trạng thái lọc không hợp lệ.';
            } else {
                $trimmedStatus = trim($query['status']);
                if ($trimmedStatus !== '') {
                    if (!in_array($trimmedStatus, $allowedStatuses, true)) {
                        $errors['status'] = 'Trạng thái chỉ chấp nhận: active, borrowing, overdue, returned, returned_late, all.';
                    } else {
                        $status = $trimmedStatus;
                    }
                }
            }
        }

        $allowedOverdueGroups = ['', '1-3', '4-7', '8-14', '>14'];
        $overdueGroup = '';
        if (array_key_exists('overdue_group', $query) && $query['overdue_group'] !== null) {
            if (!is_string($query['overdue_group'])) {
                $errors['overdue_group'] = 'Nhóm quá hạn không hợp lệ.';
            } else {
                $trimmedGroup = trim($query['overdue_group']);
                if (!in_array($trimmedGroup, $allowedOverdueGroups, true)) {
                    $errors['overdue_group'] = 'Nhóm quá hạn chỉ chấp nhận: 1-3, 4-7, 8-14, >14.';
                } else {
                    $overdueGroup = $trimmedGroup;
                }
            }
        }

        $book = $this->parseKeywordParam($query, 'book', 'Từ khóa sách', $errors);
        $reader = $this->parseKeywordParam($query, 'reader', 'Từ khóa bạn đọc', $errors);
        $fromDate = $this->parseDateParam($query, 'from_date', 'Ngày mượn từ', $errors);
        $toDate = $this->parseDateParam($query, 'to_date', 'Ngày mượn đến', $errors);

        if ($fromDate !== null && $toDate !== null && $fromDate > $toDate) {
            $errors['to_date'] = 'Ngày mượn đến phải lớn hơn hoặc bằng ngày mượn từ.';
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Điều kiện lọc không hợp lệ.', $errors);
        }

        return [
            'status' => $status,
            'overdue_group' => $overdueGroup,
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
    $method = require_method(['GET', 'POST', 'PUT']);
    $admin = require_admin();
    $action = isset($_GET['action']) && is_string($_GET['action']) ? trim($_GET['action']) : '';

    $controller = new LedgerController(new TransactionModel(db()));

    if ($method === 'GET') {
        $controller->index($_GET);
    } else {
        auth_verify_csrf();
        $body = read_json_body();
        if ($action === 'return' && ($method === 'POST' || $method === 'PUT')) {
            $controller->returnLoan($body, $_GET, (int) $admin['id']);
        } elseif ($action === 'renew' && $method === 'POST') {
            $controller->renewLoan($body, $_GET);
        } else {
            throw new ApiException(400, 'Tham số action không hợp lệ.', [
                'action' => 'Chỉ hỗ trợ POST/PUT với action=return hoặc POST với action=renew.',
            ]);
        }
    }
}
