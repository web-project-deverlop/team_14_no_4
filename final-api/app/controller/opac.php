<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/book.php';

class OpacController
{
    public function __construct(private BookModel $model)
    {
    }

    public function index(array $query): void
    {
        if (array_key_exists('id', $query)) {
            $id = positive_integer($query['id'], 'id');
            $this->show($id);
            return;
        }

        $q = search_keyword($query);
        $categoryId = $this->parseOptionalCategoryId($query);
        $availableOnly = $this->parseAvailableOnly($query);
        $pagination = pagination_10_20($query);

        $result = $this->model->search([
            'q' => $q,
            'category_id' => $categoryId,
            'available_only' => $availableOnly,
        ], $pagination);

        json_response(true, 'OK', [
            'items' => $result['items'],
            'pagination' => $result['pagination'],
            'categories' => $this->model->listCategories(),
        ], 200);
    }

    public function show(int $id): void
    {
        $book = $this->model->findById($id);
        if ($book === null) {
            throw new ApiException(404, 'Không tìm thấy sách.');
        }

        json_response(true, 'OK', ['book' => $book], 200);
    }

    private function parseOptionalCategoryId(array $query): ?int
    {
        if (!array_key_exists('category_id', $query) || $query['category_id'] === null) {
            return null;
        }
        if (is_string($query['category_id']) && trim($query['category_id']) === '') {
            return null;
        }
        return positive_integer($query['category_id'], 'category_id');
    }

    private function parseAvailableOnly(array $query): bool
    {
        if (!array_key_exists('available_only', $query) || $query['available_only'] === null) {
            return false;
        }
        if (is_bool($query['available_only'])) {
            return $query['available_only'];
        }
        if (!is_string($query['available_only']) && !is_int($query['available_only'])) {
            throw new ApiException(422, 'Tham số available_only không hợp lệ.', [
                'available_only' => 'Giá trị phải là 1, 0, true hoặc false.',
            ]);
        }

        $value = strtolower(trim((string) $query['available_only']));
        if ($value === '' || $value === '0' || $value === 'false') {
            return false;
        }
        if ($value === '1' || $value === 'true') {
            return true;
        }

        throw new ApiException(422, 'Tham số available_only không hợp lệ.', [
            'available_only' => 'Giá trị phải là 1, 0, true hoặc false.',
        ]);
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);

    $controller = new OpacController(new BookModel(db()));
    if (array_key_exists('id', $_GET)) {
        $id = positive_integer($_GET['id'], 'id');
        $controller->show($id);
    } else {
        $controller->index($_GET);
    }
}
