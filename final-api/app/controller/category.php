<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/category.php';

class CategoryController
{
    public function __construct(private CategoryModel $model)
    {
    }

    public function index(array $query): void
    {
        if (array_key_exists('id', $query)) {
            $id = positive_integer($query['id'], 'id');
            $this->show($id);
            return;
        }

        $keyword = search_keyword($query);
        $pagination = pagination_10_20($query);
        $result = $this->model->search($keyword, $pagination['page'], $pagination['per_page']);
        json_response(true, 'OK', $result, 200);
    }

    public function show(int $id): void
    {
        $category = $this->ensureExists($id);
        json_response(true, 'OK', $category, 200);
    }

    public function ensureExists(int $id): array
    {
        $category = $this->model->findById($id);
        if ($category === null) {
            throw new ApiException(404, 'Không tìm thấy thể loại.');
        }
        return $category;
    }

    public function validateInput(array $input, ?int $excludeId = null): array
    {
        $errors = [];
        $code = '';
        $name = '';
        $sortOrder = 0;

        $rawCode = $input['code'] ?? null;
        if (!is_string($rawCode)) {
            $errors['code'] = 'Hãy nhập mã thể loại.';
        } elseif (!mb_check_encoding($rawCode, 'UTF-8')) {
            $errors['code'] = 'Mã chỉ gồm chữ in hoa và số.';
        } else {
            $code = trim($rawCode);
            if ($code === '') {
                $errors['code'] = 'Hãy nhập mã thể loại.';
            } elseif (mb_strlen($code, 'UTF-8') > 10) {
                $errors['code'] = 'Không nhập quá 10 ký tự.';
            } elseif (!preg_match('/^[A-Z0-9]+$/', $code)) {
                $errors['code'] = 'Mã chỉ gồm chữ in hoa và số.';
            } elseif ($this->model->existsByCode($code, $excludeId)) {
                $errors['code'] = 'Mã thể loại đã tồn tại.';
            }
        }

        $rawName = $input['name'] ?? null;
        if (!is_string($rawName)) {
            $errors['name'] = 'Hãy nhập tên thể loại.';
        } elseif (!mb_check_encoding($rawName, 'UTF-8')) {
            $errors['name'] = 'Tên thể loại phải là chuỗi UTF-8 hợp lệ.';
        } else {
            $name = trim($rawName);
            if ($name === '') {
                $errors['name'] = 'Hãy nhập tên thể loại.';
            } elseif (mb_strlen($name, 'UTF-8') > 50) {
                $errors['name'] = 'Không nhập quá 50 ký tự.';
            } elseif ($this->model->existsByName($name, $excludeId)) {
                $errors['name'] = 'Tên thể loại đã tồn tại.';
            }
        }

        if (!array_key_exists('sort_order', $input)
            || $input['sort_order'] === null
            || (is_string($input['sort_order']) && trim($input['sort_order']) === '')) {
            $errors['sort_order'] = 'Hãy nhập thứ tự.';
        } else {
            $rawSortOrder = $input['sort_order'];
            $validatedSort = false;
            if (is_int($rawSortOrder)) {
                $validatedSort = filter_var(
                    $rawSortOrder,
                    FILTER_VALIDATE_INT,
                    ['options' => ['min_range' => 0, 'max_range' => 999]]
                );
            } elseif (is_string($rawSortOrder)) {
                $trimmedSort = trim($rawSortOrder);
                if (preg_match('/^-?\d+$/', $trimmedSort) === 1) {
                    $validatedSort = filter_var(
                        $trimmedSort,
                        FILTER_VALIDATE_INT,
                        ['options' => ['min_range' => 0, 'max_range' => 999]]
                    );
                }
            }

            if ($validatedSort === false) {
                $errors['sort_order'] = 'Thứ tự phải là số nguyên từ 0 đến 999.';
            } else {
                $sortOrder = (int) $validatedSort;
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu thể loại không hợp lệ.', $errors);
        }

        return [
            'code' => $code,
            'name' => $name,
            'sort_order' => $sortOrder,
        ];
    }

    public function validateCreateInput(array $input): array
    {
        return $this->validateInput($input);
    }

    public function validate(array $input, ?int $excludeId = null): void
    {
        if ($excludeId !== null) {
            $this->ensureExists($excludeId);
        }
        $validated = $this->validateInput($input, $excludeId);
        json_response(true, 'Dữ liệu hợp lệ.', $validated, 200);
    }

    public function validateCreate(array $input): void
    {
        $this->validate($input);
    }

    public function store(array $input): void
    {
        $validated = $this->validateInput($input);

        try {
            $created = $this->model->create(
                $validated['code'],
                $validated['name'],
                $validated['sort_order']
            );
        } catch (PDOException $exception) {
            if ($this->isIntegrityConstraintViolation($exception)) {
                $dupErrors = [];
                if ($this->model->existsByCode($validated['code'])) {
                    $dupErrors['code'] = 'Mã thể loại đã tồn tại.';
                }
                if ($this->model->existsByName($validated['name'])) {
                    $dupErrors['name'] = 'Tên thể loại đã tồn tại.';
                }
                if ($dupErrors === []) {
                    $dupErrors['code'] = 'Mã hoặc tên thể loại đã tồn tại.';
                }
                throw new ApiException(422, 'Dữ liệu thể loại không hợp lệ.', $dupErrors);
            }
            throw $exception;
        }

        json_response(true, 'Bạn đã đăng ký thành công thể loại.', $created, 201);
    }

    public function update(int $id, array $input): void
    {
        $this->ensureExists($id);
        $validated = $this->validateInput($input, $id);

        try {
            $updated = $this->model->update(
                $id,
                $validated['code'],
                $validated['name'],
                $validated['sort_order']
            );
        } catch (PDOException $exception) {
            if ($this->isIntegrityConstraintViolation($exception)) {
                $dupErrors = [];
                if ($this->model->existsByCode($validated['code'], $id)) {
                    $dupErrors['code'] = 'Mã thể loại đã tồn tại.';
                }
                if ($this->model->existsByName($validated['name'], $id)) {
                    $dupErrors['name'] = 'Tên thể loại đã tồn tại.';
                }
                if ($dupErrors === []) {
                    $dupErrors['code'] = 'Mã hoặc tên thể loại đã tồn tại.';
                }
                throw new ApiException(422, 'Dữ liệu thể loại không hợp lệ.', $dupErrors);
            }
            throw $exception;
        }

        if ($updated === null) {
            throw new ApiException(404, 'Không tìm thấy thể loại.');
        }

        json_response(true, 'Bạn đã cập nhật thành công thể loại.', $updated, 200);
    }

    public function destroy(int $id): void
    {
        $category = $this->ensureExists($id);
        if ($category['book_count'] > 0) {
            throw new ApiException(409, 'Thể loại đang có sách, không thể xóa.');
        }

        try {
            $deleted = $this->model->delete($id);
        } catch (PDOException $exception) {
            if ($this->isIntegrityConstraintViolation($exception)) {
                throw new ApiException(409, 'Thể loại đang có sách, không thể xóa.');
            }
            throw $exception;
        }

        if (!$deleted) {
            throw new ApiException(404, 'Không tìm thấy thể loại.');
        }

        json_response(true, 'Đã xóa thể loại.', ['deleted_id' => $id], 200);
    }

    private function isIntegrityConstraintViolation(PDOException $exception): bool
    {
        $sqlState = (string) ($exception->errorInfo[0] ?? $exception->getCode());
        return $sqlState === '23000';
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    auth_start_session();
    require_admin();

    $method = require_method(['GET', 'POST', 'PUT', 'DELETE']);
    $controller = new CategoryController(new CategoryModel(db()));

    switch ($method) {
        case 'GET':
            if (array_key_exists('id', $_GET)) {
                $id = positive_integer($_GET['id'], 'id');
                $controller->show($id);
            } else {
                $controller->index($_GET);
            }
            break;

        case 'POST':
            auth_verify_csrf();
            $rawAction = $_GET['action'] ?? null;
            if ($rawAction !== null && !is_string($rawAction)) {
                throw new ApiException(400, 'Tham số action không hợp lệ.');
            }
            $action = $rawAction === null ? '' : trim($rawAction);

            if ($action === 'validate') {
                $excludeId = null;
                if (isset($_GET['id'])) {
                    $excludeId = positive_integer($_GET['id'], 'id');
                    $controller->ensureExists($excludeId);
                }
                $input = read_json_body();
                $controller->validate($input, $excludeId);
            } elseif ($action === '' || $action === 'create') {
                if (array_key_exists('id', $_GET)) {
                    throw new ApiException(400, 'Không truyền tham số id khi tạo mới thể loại.');
                }
                $input = read_json_body();
                $controller->store($input);
            } else {
                throw new ApiException(400, 'Hành động không được hỗ trợ.');
            }
            break;

        case 'PUT':
            auth_verify_csrf();
            $id = positive_integer($_GET['id'] ?? null, 'id');
            $controller->ensureExists($id);
            $input = read_json_body();
            $controller->update($id, $input);
            break;

        case 'DELETE':
            auth_verify_csrf();
            $id = positive_integer($_GET['id'] ?? null, 'id');
            $controller->destroy($id);
            break;
    }
}
