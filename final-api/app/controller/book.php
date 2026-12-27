<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/auth.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/../model/book.php';

class BookController
{
    private BookModel $model;

    public function __construct(BookModel $model)
    {
        $this->model = $model;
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
        $statuses = $this->parseStatuses($query);
        $pagination = pagination_10_20($query);

        $result = $this->model->search([
            'q' => $q,
            'category_id' => $categoryId,
            'statuses' => $statuses,
        ], $pagination);

        json_response(true, 'Tải danh sách sách thành công.', [
            'items' => $result['items'],
            'pagination' => $result['pagination'],
            'categories' => $this->model->listCategories(),
        ], 200);
    }

    public function show(int $id): void
    {
        $book = $this->ensureExists($id);
        json_response(true, 'Tải thông tin sách thành công.', [
            'book' => $book,
            'categories' => $this->model->listCategories(),
        ], 200);
    }

    public function ensureExists(int $id): array
    {
        $book = $this->model->findById($id);
        if ($book === null) {
            throw new ApiException(404, 'Không tìm thấy sách.');
        }

        return $book;
    }

    public function validate(array $input, ?int $id = null): void
    {
        $existing = $id !== null ? $this->ensureExists($id) : null;
        $normalized = $this->validateInput($input, $existing);

        json_response(true, 'Dữ liệu sách hợp lệ.', [
            'valid' => true,
            'normalized' => $normalized,
        ], 200);
    }

    public function store(array $input): void
    {
        $data = $this->validateInput($input);

        try {
            $newId = $this->model->create($data);
        } catch (PDOException $exception) {
            if ($data['cover'] !== '') {
                upload_discard_pending('cover', $data['cover']);
                upload_delete_file('cover', $data['cover']);
            }
            if ($this->isIntegrityConstraintViolation($exception)) {
                if ($data['isbn'] !== null && $this->model->isbnExists($data['isbn'])) {
                    throw new ApiException(422, 'Dữ liệu sách không hợp lệ.', [
                        'isbn' => 'ISBN đã tồn tại.',
                    ]);
                }
            }
            throw $exception;
        } catch (Throwable $exception) {
            if ($data['cover'] !== '') {
                upload_discard_pending('cover', $data['cover']);
                upload_delete_file('cover', $data['cover']);
            }
            throw $exception;
        }

        if ($data['cover'] !== '') {
            upload_consume_pending('cover', $data['cover']);
        }

        $book = $this->model->findById($newId);
        json_response(true, 'Bạn đã đăng ký thành công sách.', ['book' => $book], 201);
    }

    public function update(int $id, array $input): void
    {
        $existing = $this->ensureExists($id);
        $data = $this->validateInput($input, $existing);
        $newCover = $data['cover'] !== (string) $existing['cover'] ? $data['cover'] : null;

        try {
            $previousCover = $this->model->update($id, array_merge($data, ['cover' => $newCover]));
        } catch (PDOException $exception) {
            if ($newCover !== null && $newCover !== '') {
                upload_discard_pending('cover', $newCover);
                upload_delete_file('cover', $newCover);
            }
            if ($this->isIntegrityConstraintViolation($exception)) {
                if ($data['isbn'] !== null && $this->model->isbnExists($data['isbn'], $id)) {
                    throw new ApiException(422, 'Dữ liệu sách không hợp lệ.', [
                        'isbn' => 'ISBN đã tồn tại.',
                    ]);
                }
            }
            throw $exception;
        } catch (Throwable $exception) {
            if ($newCover !== null && $newCover !== '') {
                upload_discard_pending('cover', $newCover);
                upload_delete_file('cover', $newCover);
            }
            throw $exception;
        }

        if ($newCover !== null && $newCover !== '') {
            upload_consume_pending('cover', $newCover);
        }
        if ($newCover !== null && $previousCover !== '' && $previousCover !== $newCover) {
            upload_delete_file('cover', $previousCover);
        }

        $book = $this->model->findById($id);
        json_response(true, 'Bạn đã cập nhật thành công sách.', ['book' => $book], 200);
    }

    public function destroy(int $id): void
    {
        $existing = $this->ensureExists($id);
        if ($this->model->hasAnyTransactions($id)) {
            throw new ApiException(409, 'Sách đã có lịch sử mượn, không thể xóa.');
        }

        try {
            $deleted = $this->model->deleteById($id);
        } catch (PDOException $exception) {
            if ($this->isIntegrityConstraintViolation($exception)) {
                throw new ApiException(409, 'Sách đã có lịch sử mượn, không thể xóa.');
            }
            throw $exception;
        }

        if (!$deleted) {
            throw new ApiException(404, 'Không tìm thấy sách.');
        }

        if ($existing['cover'] !== '') {
            upload_delete_file('cover', (string) $existing['cover']);
        }

        json_response(true, 'Đã xóa sách.', ['deleted_id' => $id], 200);
    }

    private function validateInput(array $input, ?array $existing = null): array
    {
        $errors = [];
        $excludeId = $existing !== null ? (int) $existing['id'] : null;
        $minQuantity = $existing !== null ? (int) $existing['borrowed_count'] : 0;

        // 1. The loai (bat buoc, ton tai trong categories)
        $categoryId = 0;
        $categoryName = '';
        if (!array_key_exists('category_id', $input)
            || $input['category_id'] === null
            || (is_string($input['category_id']) && trim($input['category_id']) === '')) {
            $errors['category_id'] = 'Hãy chọn thể loại.';
        } else {
            $validatedCategoryId = $this->parseIntRange($input['category_id'], 1, 2147483647);
            if ($validatedCategoryId === null) {
                $errors['category_id'] = 'Thể loại không hợp lệ.';
            } else {
                $category = $this->model->findCategoryById($validatedCategoryId);
                if ($category === null) {
                    $errors['category_id'] = 'Thể loại không hợp lệ.';
                } else {
                    $categoryId = $category['id'];
                    $categoryName = $category['name'];
                }
            }
        }

        // 2. ISBN (khong bat buoc, bo dau '-' va khoang trang, 10 hoac 13 chu so, khong trung)
        $isbn = null;
        if (array_key_exists('isbn', $input) && $input['isbn'] !== null) {
            if (!is_string($input['isbn'])) {
                $errors['isbn'] = 'ISBN phải là chuỗi ký tự.';
            } elseif (!mb_check_encoding($input['isbn'], 'UTF-8')) {
                $errors['isbn'] = 'ISBN phải là chuỗi UTF-8 hợp lệ.';
            } else {
                $cleanedIsbn = preg_replace('/[\s-]+/', '', $input['isbn']);
                if ($cleanedIsbn === null) {
                    $cleanedIsbn = '';
                }
                if ($cleanedIsbn !== '') {
                    if (preg_match('/^(?:\d{10}|\d{13})$/', $cleanedIsbn) !== 1) {
                        $errors['isbn'] = 'ISBN phải gồm 10 hoặc 13 chữ số.';
                    } elseif ($this->model->isbnExists($cleanedIsbn, $excludeId)) {
                        $errors['isbn'] = 'ISBN đã tồn tại.';
                    } else {
                        $isbn = $cleanedIsbn;
                    }
                }
            }
        }

        // 3. Ten sach (bat buoc, toi da 250)
        $name = $this->parseTextField($input, 'name', 'tên sách', 250, true, $errors) ?? '';

        // 4. Tac gia (bat buoc, toi da 250)
        $author = $this->parseTextField($input, 'author', 'tác giả', 250, true, $errors) ?? '';

        // 5. Nha xuat ban (khong bat buoc, toi da 100)
        $publisher = $this->parseTextField($input, 'publisher', 'nhà xuất bản', 100, false, $errors) ?? '';

        // 6. Nam xuat ban (khong bat buoc, so nguyen 1900..nam hien tai)
        $publishYear = null;
        if (array_key_exists('publish_year', $input)
            && $input['publish_year'] !== null
            && !(is_string($input['publish_year']) && trim($input['publish_year']) === '')) {
            $validatedYear = $this->parseIntRange($input['publish_year'], 1900, (int) date('Y'));
            if ($validatedYear === null) {
                $errors['publish_year'] = 'Năm xuất bản không hợp lệ.';
            } else {
                $publishYear = $validatedYear;
            }
        }

        // 7. Vi tri ke (khong bat buoc, toi da 20)
        $shelf = $this->parseTextField($input, 'shelf', 'vị trí kệ', 20, false, $errors) ?? '';

        // 8. So luong (bat buoc, 1..999; khi sua >= borrowed_count)
        $quantity = 0;
        if (!array_key_exists('quantity', $input)
            || $input['quantity'] === null
            || (is_string($input['quantity']) && trim($input['quantity']) === '')) {
            $errors['quantity'] = 'Hãy nhập số lượng.';
        } else {
            $validatedQty = $this->parseIntRange($input['quantity'], 1, 999);
            if ($validatedQty === null) {
                $errors['quantity'] = 'Số lượng phải là số nguyên từ 1 đến 999.';
            } elseif ($existing !== null && $validatedQty < $minQuantity) {
                $errors['quantity'] = BookModel::quantityBelowBorrowedMessage($minQuantity);
            } else {
                $quantity = $validatedQty;
            }
        }

        // 9. Mo ta (khong bat buoc, toi da 2000)
        $description = $this->parseTextField($input, 'description', 'mô tả', 2000, false, $errors);

        // 10. Anh bia (khong bat buoc; khi sua neu null/khong truyen -> giu anh cu)
        $cover = $existing !== null ? (string) $existing['cover'] : '';
        if (array_key_exists('cover', $input) && $input['cover'] !== null) {
            if (!is_string($input['cover'])) {
                $errors['cover'] = 'Tên tệp ảnh bìa không hợp lệ.';
            } else {
                $trimmedCover = trim($input['cover']);
                if ($trimmedCover === '') {
                    $cover = '';
                } elseif (!upload_is_valid_filename($trimmedCover, 'cover') || !upload_file_exists('cover', $trimmedCover)) {
                    $errors['cover'] = 'Ảnh bìa không hợp lệ hoặc chưa được tải lên.';
                } else {
                    $cover = $trimmedCover;
                }
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Dữ liệu sách không hợp lệ.', $errors);
        }

        return [
            'category_id' => $categoryId,
            'category_name' => $categoryName,
            'isbn' => $isbn,
            'name' => $name,
            'author' => $author,
            'publisher' => $publisher,
            'publish_year' => $publishYear,
            'shelf' => $shelf,
            'quantity' => $quantity,
            'description' => $description,
            'cover' => $cover,
        ];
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

    /**
     * @return list<string>
     */
    private function parseStatuses(array $query): array
    {
        $tokens = [];

        if (array_key_exists('status', $query) && $query['status'] !== null) {
            if (!is_string($query['status'])) {
                throw new ApiException(422, 'Tham số status không hợp lệ.', [
                    'status' => 'Trạng thái lọc không hợp lệ.',
                ]);
            }
            foreach (explode(',', $query['status']) as $part) {
                $part = trim($part);
                if ($part !== '') {
                    $tokens[] = $part;
                }
            }
        }

        if (array_key_exists('statuses', $query) && $query['statuses'] !== null) {
            if (is_array($query['statuses'])) {
                foreach ($query['statuses'] as $item) {
                    if (!is_string($item)) {
                        throw new ApiException(422, 'Tham số statuses không hợp lệ.', [
                            'statuses' => 'Trạng thái lọc không hợp lệ.',
                        ]);
                    }
                    foreach (explode(',', $item) as $part) {
                        $part = trim($part);
                        if ($part !== '') {
                            $tokens[] = $part;
                        }
                    }
                }
            } elseif (is_string($query['statuses'])) {
                foreach (explode(',', $query['statuses']) as $part) {
                    $part = trim($part);
                    if ($part !== '') {
                        $tokens[] = $part;
                    }
                }
            } else {
                throw new ApiException(422, 'Tham số statuses không hợp lệ.', [
                    'statuses' => 'Trạng thái lọc không hợp lệ.',
                ]);
            }
        }

        $allowed = ['available', 'out_of_stock'];
        $result = [];
        foreach ($tokens as $token) {
            if (!in_array($token, $allowed, true)) {
                throw new ApiException(422, 'Trạng thái lọc không hợp lệ.', [
                    'status' => 'Trạng thái chỉ chấp nhận available hoặc out_of_stock.',
                ]);
            }
            if (!in_array($token, $result, true)) {
                $result[] = $token;
            }
        }

        return $result;
    }

    /**
     * @param array<string, string> $errors
     */
    private function parseTextField(
        array $input,
        string $field,
        string $label,
        int $maxLength,
        bool $required,
        array &$errors
    ): ?string {
        try {
            $value = $required
                ? require_string_field($input, $field, $label, PHP_INT_MAX)
                : optional_string_field($input, $field, $label, PHP_INT_MAX);
        } catch (ApiException $e) {
            $errors = array_merge($errors, $e->errors);
            return null;
        }

        if ($value !== null && mb_strlen($value, 'UTF-8') > $maxLength) {
            $errors[$field] = 'Không nhập quá ' . $maxLength . ' ký tự.';
            return null;
        }

        return $value;
    }

    private function parseIntRange(mixed $raw, int $min, int $max): ?int
    {
        $validated = false;
        if (is_int($raw)) {
            $validated = filter_var(
                $raw,
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => $min, 'max_range' => $max]]
            );
        } elseif (is_string($raw)) {
            $trimmed = trim($raw);
            if (preg_match('/^-?\d+$/', $trimmed) === 1) {
                $validated = filter_var(
                    $trimmed,
                    FILTER_VALIDATE_INT,
                    ['options' => ['min_range' => $min, 'max_range' => $max]]
                );
            }
        }

        return $validated === false ? null : (int) $validated;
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
    $controller = new BookController(new BookModel(db()));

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
                $id = null;
                if (array_key_exists('id', $_GET) && $_GET['id'] !== '') {
                    $id = positive_integer($_GET['id'], 'id');
                    $controller->ensureExists($id);
                }
                $input = read_json_body();
                $controller->validate($input, $id);
            } elseif ($action === '' || $action === 'create') {
                if (array_key_exists('id', $_GET)) {
                    throw new ApiException(400, 'Không truyền tham số id khi tạo mới sách.');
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
