# Hợp Đồng Kiến Trúc & Kỹ Thuật Dùng Chung — Team 14 (`No4`)

Tài liệu này khóa cứng các quy ước giao tiếp giữa **Backend (`final-api`)** và **Frontend (`final-frontend`)** để hai thành viên phát triển song song không xung đột.

---

## 1. Bộ Starter `final-api` — Bất khả xâm phạm

Tuyệt đối **KHÔNG chỉnh sửa** 5 tệp starter giảng viên cung cấp:
1. `final-api/app/common/db.php` — hàm `db(): PDO` kết nối `127.0.0.1:3306`, DB `final_course`, `root`, mật khẩu rỗng, `utf8mb4`, `ERRMODE_EXCEPTION`, `FETCH_ASSOC`, tắt `EMULATE_PREPARES` và `STRINGIFY_FETCHES`.
2. `final-api/app/common/api.php` — `api_init()`, `handle_cors()`, `json_response()`, `read_json_body()`.
3. `final-api/app/controller/common.php` — `positive_integer()`, `pagination_params()`, `search_keyword()`.
4. `final-api/app/controller/announcement.php` — mẫu controller chuẩn.
5. `final-api/app/model/announcement.php` — mẫu model chuẩn.

Mọi helper validate mở rộng cho No4 đặt tại tệp mới `final-api/app/controller/validation.php`.

---

## 2. Định dạng phản hồi JSON (Envelope)

Tất cả endpoint gọi `json_response(bool $success, string $message, mixed $data = null, int $status = 200, array $errors = [])` từ `api.php`:

```json
{
  "success": true,
  "code": 200,
  "message": "Thành công.",
  "data": {},
  "errors": {}
}
```

- **`code`**: luôn là **số nguyên HTTP status** (`200`, `201`, `400`, `401`, `403`, `404`, `405`, `409`, `415`, `422`, `429`, `500`).
- **`errors`**: luôn là JSON object (`(object) $errors`), key là tên field (ví dụ `{"code": "Mã thể loại đã tồn tại."}`).
- **Danh sách có phân trang (`data`):**
  ```json
  {
    "items": [],
    "pagination": {
      "page": 1,
      "per_page": 10,
      "total": 42,
      "total_pages": 5
    }
  }
  ```

---

## 3. CORS, Session, CSRF & Phân quyền

1. **CORS:**
   - Backend chạy tại `http://127.0.0.1:8000`; Frontend Vite cố định tại `http://localhost:5173` (`strictPort: true`).
   - `api_init()` cho phép origin `http://localhost:5173` và `http://127.0.0.1:5173`, bật `Access-Control-Allow-Credentials: true` và header `Content-Type, X-CSRF-Token`.
   - Frontend `fetch` trong `src/services/api.js` **luôn** gửi `credentials: 'include'`.
   - Trong môi trường phát triển, Vite cấu hình same-origin proxy chuyển tiếp `/app` và `/web` sang `http://127.0.0.1:8000` để tránh vấn đề cookie cross-site.
   - `src/services/api.js` sử dụng `API_BASE = '/app/controller'` để mọi request API đi qua proxy cùng origin.
2. **Xác thực gộp (`No1`):**
   - Tìm `users WHERE email = :login` **trước**. Nếu tồn tại nhưng sai mật khẩu → trả `"Tài khoản hoặc mật khẩu không đúng."` và **dừng ngay (không fallback sang `admins`)**.
   - Nếu đúng mật khẩu `users`: kiểm `status` (`0` = chưa kích hoạt, `2` = bị khóa, `1` = hợp lệ → `session_regenerate_id(true)`, cập nhật `last_login = NOW()`, lưu `$_SESSION['user']`, xóa `$_SESSION['admin']`).
   - Chỉ khi không có trong `users` mới tìm `admins WHERE login_id = :login AND actived_flag = 1`.
3. **Kiểm tra trạng thái mỗi request (`app/common/auth.php`):**
   - `require_admin()`: kiểm `$_SESSION['admin']` và truy vấn DB `admins.actived_flag = 1`.
   - `require_user()`: kiểm `$_SESSION['user']` và truy vấn DB `users.status = 1`; nếu khác `1` → hủy session và trả `401`.
4. **CSRF Protection:**
   - Sinh `$_SESSION['csrf_token'] = bin2hex(random_bytes(32))` và trả trong `GET /app/controller/auth.php?action=me`.
   - Mọi request ghi (`POST`, `PUT`, `DELETE`) trên endpoint có phiên bắt buộc gửi header `X-CSRF-Token` khớp `hash_equals()`.

---

## 4. Quy ước Luồng 3 Bước & Upload Ảnh Tách Riêng

Vì `read_json_body()` trong starter chỉ nhận `application/json` và PHP không parse `$_FILES` với `PUT multipart/form-data`, toàn bộ form 3 bước (`No3`, `No4`, `No6`, `No7`, `No9`, `No10`, `No11`, `No14`) tuân thủ chung mẫu sau:

1. **Bước 1 → Bước 2 (`Xác nhận`):**
   - Frontend gửi JSON tới `POST /app/controller/<resource>.php?action=validate` (khi sửa truyền thêm `id`).
   - Server kiểm tra đầy đủ định dạng, miền giá trị, trùng lặp (và 4 điều kiện mượn đối với `No11`).
   - Nếu có ảnh mới chọn: frontend kiểm tra trước qua `POST /app/controller/upload.php?target=cover|avatar&dry_run=1` (kiểm đuôi, `finfo` MIME thực, `getimagesize()`, dung lượng `≤ 2MB`, **không ghi file ra đĩa**).
2. **Bước 2 → Bước 3 (`Đăng ký` / `Cập nhật` / `Lưu phiếu mượn`):**
   - Nếu có ảnh mới: gọi `POST /app/controller/upload.php?target=cover|avatar` → lưu vào `web/cover/` (`jpg/jpeg/png`, ≤ 2MB) hoặc `web/avatar/` (`jpg/jpeg/png/gif`, ≤ 2MB) với tên `uniqid('', true) . '.' . $ext`, trả `{ "filename": "..." }`.
   - Gọi endpoint lưu JSON (`POST` tạo mới / `PUT ?id=` cập nhật). Server **kiểm tra lại** toàn bộ điều kiện trước khi ghi DB.
   - Nếu ghi DB thất bại → xóa ngay tệp ảnh vừa upload. Nếu cập nhật thành công với ảnh mới → xóa tệp ảnh cũ sau khi commit.

---

## 5. Quy ước Phân trang, Lọc & Công thức Nghiệp vụ

- **Phân trang:** Query `page` (nguyên `≥ 1`, mặc định `1`) và `per_page` chỉ nhận **`10` hoặc `20`** (mặc định `10`; riêng bảng lịch sử đã trả ở `No18` cố định `10`).
- **Tìm kiếm `LIKE`:** Escape ký tự `%`, `_`, `!` bằng `ESCAPE '!'` trong mọi truy vấn model.
- **Cột `UNIQUE` cho phép rỗng:** `users.user_code` và `books.isbn` khi rỗng phải lưu `NULL`; `books.isbn` loại bỏ dấu `-` trước khi validate 10 hoặc 13 chữ số.
- **Tồn kho động:**
  - `borrowed_count = COUNT(book_transactions WHERE book_id = books.id AND return_actual_date IS NULL)`
  - `available_count = books.quantity - borrowed_count`
- **4 nhóm quá hạn (`return_actual_date IS NULL`):**
  - `1–3 ngày`: `DATEDIFF(CURDATE(), return_plan_date) BETWEEN 1 AND 3`
  - `4–7 ngày`: `DATEDIFF(CURDATE(), return_plan_date) BETWEEN 4 AND 7`
  - `8–14 ngày`: `DATEDIFF(CURDATE(), return_plan_date) BETWEEN 8 AND 14`
  - `>14 ngày`: `DATEDIFF(CURDATE(), return_plan_date) > 14`
- **Chống race condition khi mượn sách (`No11`):** Dùng transaction + `SELECT quantity FROM books WHERE id = :id FOR UPDATE`, kiểm tra lại đủ 4 điều kiện trước khi `INSERT`.
- **Chống trả lặp (`No12`) & chống IDOR (`No18`):**
  - Trả sách: `UPDATE book_transactions SET ... WHERE id = :id AND return_actual_date IS NULL` (`rowCount() === 0` → trả lỗi `"Phiếu đã được trả trước đó."`).
  - Bạn đọc tự gia hạn: luôn kèm `AND user_id = :session_user_id`.

---

## 6. Quy chuẩn code PHP 8.6 & Vue 3.5

- **PHP (tương thích 8.2 → 8.6):**
  - Mọi file PHP mới khai báo `declare(strict_types=1);`.
  - Tham số mặc định `null` **bắt buộc** ghi kiểu nullable tường minh: `?string $q = null`, `?int $id = null` (cấm kiểu implicit nullable bị loại bỏ ở PHP 8.4+).
  - Không dùng dynamic properties; không dùng `is_numeric()` để kiểm tra số nguyên (dùng `FILTER_VALIDATE_INT` / `ctype_digit`).
  - Controller chỉ thực thi router khi `realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)`.
  - Model không đọc `$_GET`/`$_POST`/`$_SESSION` và không gọi `json_response()`.
- **Vue 3.5:**
  - Dùng Vue 3 + Vue Router 4, giữ giao diện đơn giản, rõ ràng bằng tiếng Việt, không hardcode dữ liệu mẫu trong UI.
  - Không gọi API bằng đường dẫn tuyệt đối cứng ở nhiều nơi; đi qua duy nhất `src/services/api.js`.
