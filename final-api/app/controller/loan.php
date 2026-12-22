<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/loan_rule.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/transaction.php';

class LoanController
{
    private TransactionModel $model;

    public function __construct(TransactionModel $model)
    {
        $this->model = $model;
    }

    public function readers(array $query): void
    {
        $q = search_keyword($query);
        $limit = $this->parseLimit($query, 15);
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $items = $this->model->searchActiveReadersForLoan($q, $today, $limit);
        json_response(true, 'Tải danh sách bạn đọc thành công.', [
            'items' => $items,
            'today' => $today,
        ], 200);
    }

    public function books(array $query): void
    {
        $q = search_keyword($query);
        $limit = $this->parseLimit($query, 15);

        $items = $this->model->searchAvailableBooksForLoan($q, $limit);
        json_response(true, 'Tải danh sách sách có sẵn thành công.', [
            'items' => $items,
        ], 200);
    }

    public function validate(array $body): void
    {
        [$userId, $bookId, $returnPlanDate, $description] = $this->parseLoanPayload($body);
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $preview = $this->model->validateLoanCreation($userId, $bookId, $returnPlanDate, $description, $today);
        json_response(true, 'Thông tin phiếu mượn hợp lệ.', [
            'valid' => true,
            'preview' => $preview,
        ], 200);
    }

    public function create(array $body, int $adminId): void
    {
        [$userId, $bookId, $returnPlanDate, $description] = $this->parseLoanPayload($body);
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        $transaction = $this->model->createLoanAtomic($userId, $bookId, $adminId, $returnPlanDate, $description, $today);
        json_response(true, 'Lập phiếu mượn thành công.', [
            'transaction' => $transaction,
        ], 201);
    }

    private function parseLimit(array $query, int $default): int
    {
        if (!array_key_exists('limit', $query) || $query['limit'] === null || $query['limit'] === '') {
            return $default;
        }
        $limit = positive_integer($query['limit'], 'limit');
        if ($limit > 100) {
            throw new ApiException(422, 'Tham số không hợp lệ.', [
                'limit' => 'Giới hạn kết quả không được vượt quá 100.',
            ]);
        }
        return $limit;
    }

    /**
     * @return array{0: int, 1: int, 2: ?string, 3: string}
     */
    private function parseLoanPayload(array $body): array
    {
        $errors = [];

        $rawUserId = $body['user_id'] ?? null;
        if ((!is_int($rawUserId) && !is_string($rawUserId))
            || filter_var($rawUserId, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false) {
            $errors['user_id'] = 'Hãy chọn bạn đọc.';
            $userId = 0;
        } else {
            $userId = (int) $rawUserId;
        }

        $rawBookId = $body['book_id'] ?? null;
        if ((!is_int($rawBookId) && !is_string($rawBookId))
            || filter_var($rawBookId, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false) {
            $errors['book_id'] = 'Hãy chọn sách.';
            $bookId = 0;
        } else {
            $bookId = (int) $rawBookId;
        }

        $returnPlanDate = null;
        $rawReturnPlanDate = $body['return_plan_date'] ?? null;
        if ($rawReturnPlanDate === null || (is_string($rawReturnPlanDate) && trim($rawReturnPlanDate) === '')) {
            $errors['return_plan_date'] = 'Hãy chọn hạn trả.';
        } elseif (!is_string($rawReturnPlanDate)) {
            $errors['return_plan_date'] = 'Ngày hẹn trả phải là chuỗi định dạng YYYY-MM-DD.';
        } else {
            $returnPlanDate = $rawReturnPlanDate;
        }

        $description = '';
        if (array_key_exists('description', $body) && $body['description'] !== null) {
            if (!is_string($body['description'])) {
                $errors['description'] = 'Ghi chú phải là chuỗi ký tự.';
            } else {
                $description = $body['description'];
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu lập phiếu mượn không hợp lệ.', $errors);
        }

        return [$userId, $bookId, $returnPlanDate, $description];
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'POST']);
    $admin = require_admin();
    $action = isset($_GET['action']) && is_string($_GET['action']) ? trim($_GET['action']) : '';

    $controller = new LoanController(new TransactionModel(db()));

    if ($method === 'GET') {
        if ($action === 'readers') {
            $controller->readers($_GET);
        } elseif ($action === 'books') {
            $controller->books($_GET);
        } else {
            throw new ApiException(400, 'Tham số action không hợp lệ.', [
                'action' => 'GET chỉ hỗ trợ action=readers hoặc action=books.',
            ]);
        }
    } else {
        auth_verify_csrf();
        $body = read_json_body();
        if ($action === 'validate') {
            $controller->validate($body);
        } elseif ($action === '') {
            $controller->create($body, (int) $admin['id']);
        } else {
            throw new ApiException(400, 'Tham số action không hợp lệ.', [
                'action' => 'POST chỉ hỗ trợ action=validate hoặc không truyền action để lập phiếu.',
            ]);
        }
    }
}
