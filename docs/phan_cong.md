# Bảng Phân Công Nhiệm Vụ — Team 14 (`No4 — Quản lý thư viện`)

- **Nhóm gồm 2 thành viên:**
  - **Thành viên 1 (TV1):** Nguyễn Công Việt (`23001953`)
  - **Thành viên 2 (TV2):** Vũ Quang Anh (`23001831`)
- **Nguyên tắc ánh xạ từ `assigne_list.md`:** Đề gốc chia **32 mục Bắt buộc (BB)** cho 3 vai trò `A (11 BB)`, `B (11 BB)`, `C (10 BB)` với yêu cầu chênh lệch giữa các thành viên `≤ 2`. Nhóm 2 người ánh xạ trọn vẹn vai trò `A` cho TV1, trọn vẹn vai trò `C` cho TV2, và tách vai trò `B` theo đúng ranh giới bảng/model để **tuyệt đối không xung đột file** (`15 BB` vs `17 BB`, chênh lệch đúng `2`).

---

## 1. Bảng ánh xạ tổng hợp (A/B/C → 2 thành viên)

| Thành viên | Ánh xạ vai trò gốc | Tổng BB | Mốc T2 | Mốc T4 | Mốc T5 |
|---|---|---:|---|---|---|
| **TV1 — Nguyễn Công Việt** (`23001953`) | Toàn bộ **`A`** (`11 BB`) + phần **`B`** gồm Thể loại & Sửa bạn đọc (`4 BB`: `No2`, `No3`, `No4`, `No10`) | **15 BB** | `No1` (T2), `No2`, `No3` + tầng Auth/Header | `No1` (Quên MK), `No4`, `No8`, `No9`, `No14`, `No15` + `mail.php` | `No10`, `No16` |
| **TV2 — Vũ Quang Anh** (`23001831`) | Toàn bộ **`C`** (`10 BB`) + phần **`B`** gồm Sách & OPAC (`7 BB`: `No5`, `No6`, `No7`, `No17`) | **17 BB** | `schema.sql`, `seed.sql`, khung Vite + UI dùng chung, `No13` (BB) | `upload.php`, `loan_rule.php`, `No5`, `No6`, `No7`, `No11`, `No12` | `No17` (BB), `No18`, Tổng quan Admin (`dashboard.php`) |

---

## 2. Chi tiết 32 mục Bắt buộc (BB) theo vai trò gốc & mốc nộp

| STT | Mã | Tên chức năng | Vai trò gốc | Mốc | Phụ trách |
|---:|---|---|---|---|---|
| 1 | `No1-T2` | Đăng nhập gộp (`users` → `admins`), Đăng xuất, Auth/Session, khung Trang chủ Admin & User | A | T2 | TV1 (Việt) |
| 2 | `No1-T4` | Quên mật khẩu (`reset_requested = 1`, rate limit 5 lần/10 phút/session) | A | T4 | TV1 (Việt) |
| 3 | `No2` | `[Admin]` Thể loại > Tìm kiếm (`q`, `10/20`, `book_count`) & Xóa thể loại (chặn nếu có sách) | B | T2 | TV1 (Việt) |
| 4 | `No3` | `[Admin]` Thể loại > Đăng ký (luồng 3 bước + validate 2 bước) | B | T2 | TV1 (Việt) |
| 5 | `No4` | `[Admin]` Thể loại > Sửa (luồng 3 bước + kiểm trùng trừ chính mình) | B | T4 | TV1 (Việt) |
| 6 | `No8-List` | `[Admin]` Bạn đọc > Tìm kiếm, lọc (`type`, `status`, `q`, `reset_requested`), phân trang | A | T4 | TV1 (Việt) |
| 7 | `No8-Lock` | `[Admin]` Bạn đọc > Khóa / Mở khóa tài khoản (`status 1 ↔ 2`) | A | T4 | TV1 (Việt) |
| 8 | `No8-Reset` | `[Admin]` Bạn đọc > Cấp lại mật khẩu (transaction + gửi email thật qua SMTP) | A | T4 | TV1 (Việt) |
| 9 | `No8-Del` | `[Admin]` Bạn đọc > Xóa bạn đọc (chặn nếu có phiếu mượn/lịch sử, xóa avatar) | A | T4 | TV1 (Việt) |
| 10 | `No9` | `[Admin]` Bạn đọc > Đăng ký mới (3 bước, avatar, tạo ở trạng thái hoạt động) | A | T4 | TV1 (Việt) |
| 11 | `No10` | `[Admin]` Bạn đọc > Sửa thông tin (3 bước, bổ sung `user_code`/`type`, MK & ảnh tùy chọn) | B | T5 | TV1 (Việt) |
| 12 | `No14` | `[Public]` Tự đăng ký bạn đọc (3 bước, gửi email kích hoạt 24h, dọn email `status=0` quá hạn) | A | T4 | TV1 (Việt) |
| 13 | `No15` | `[Public]` Kích hoạt tài khoản qua token (`GET ?token=`, 3 trạng thái chuẩn) | A | T4 | TV1 (Việt) |
| 14 | `No16-Info` | `[User]` Hồ sơ cá nhân > Xem & cập nhật tên, avatar | A | T5 | TV1 (Việt) |
| 15 | `No16-Pass` | `[User]` Hồ sơ cá nhân > Đổi mật khẩu (verify MK cũ, MK mới khác MK cũ, đổi session ID) | A | T5 | TV1 (Việt) |
| 16 | `No5-List` | `[Admin]` Sách > Tìm kiếm, lọc thể loại, lọc nhiều trạng thái (Còn/Hết), tồn kho động | B | T4 | TV2 (Quang Anh) |
| 17 | `No5-Del` | `[Admin]` Sách > Xóa sách (chặn nếu đã từng có phiếu mượn, xóa ảnh bìa) | B | T4 | TV2 (Quang Anh) |
| 18 | `No6` | `[Admin]` Sách > Đăng ký sách mới (3 bước, chuẩn hóa ISBN, upload ảnh bìa) | B | T4 | TV2 (Quang Anh) |
| 19 | `No7` | `[Admin]` Sách > Sửa sách (3 bước, `quantity >= borrowed_count`, giữ/đổi ảnh bìa) | B | T4 | TV2 (Quang Anh) |
| 20 | `No11-Search` | `[Admin]` Mượn sách > Tìm bạn đọc (`status=1`), tìm sách còn cuốn, hiển thị hạn mức | C | T4 | TV2 (Quang Anh) |
| 21 | `No11-Create` | `[Admin]` Mượn sách > Luồng 3 bước, kiểm 4 điều kiện & khóa `SELECT ... FOR UPDATE` | C | T4 | TV2 (Quang Anh) |
| 22 | `No12-List` | `[Admin]` Sổ cái > Danh sách mặc định (Đang mượn + Quá hạn), 5 bộ lọc & 4 nhóm quá hạn | C | T4 | TV2 (Quang Anh) |
| 23 | `No12-Return` | `[Admin]` Sổ cái > Ghi nhận trả sách (chống trả lặp bằng điều kiện `return_actual_date IS NULL`) | C | T4 | TV2 (Quang Anh) |
| 24 | `No12-Renew` | `[Admin]` Sổ cái > Gia hạn phiếu mượn (đúng hạn & còn lượt gia hạn theo `loan_rules`) | C | T4 | TV2 (Quang Anh) |
| 25 | `No13-Sum` | `[Admin]` Lịch sử mượn > Bảng tổng hợp 2 chế độ (`Theo sách` / `Theo bạn đọc`), mặc định 12 tháng | C | T2 | TV2 (Quang Anh) |
| 26 | `No13-Detail` | `[Admin]` Lịch sử mượn > Trang Vue chi tiết phiếu mượn theo sách/bạn đọc (BB) | C | T2 | TV2 (Quang Anh) |
| 27 | `No17-List` | `[Public]` OPAC > Tìm kiếm công khai, lọc thể loại/còn sách, hiển thị ngày dự kiến có lại | B | T5 | TV2 (Quang Anh) |
| 28 | `No17-Detail` | `[Public]` OPAC > Trang Vue chi tiết đầu sách `/books/:id` (BB) | B | T5 | TV2 (Quang Anh) |
| 29 | `No18-List` | `[User]` Sách của tôi > 3 thẻ KPI + bảng Đang mượn + bảng Lịch sử đã trả | C | T5 | TV2 (Quang Anh) |
| 30 | `No18-Renew` | `[User]` Sách của tôi > Tự gia hạn (chống IDOR `AND user_id = :uid`) | C | T5 | TV2 (Quang Anh) |
| 31 | `Dash-KPI` | `[Admin]` Trang chủ > 4 thẻ Tổng quan hôm nay (Sách, Đang mượn, Quá hạn, Đến hạn 3 ngày) | C | T5 | TV2 (Quang Anh) |
| 32 | `Dash-Top5` | `[Admin]` Trang chủ > Bảng Top 5 phiếu quá hạn lâu nhất | C | T5 | TV2 (Quang Anh) |

*(3 mục Nâng cao NC — chỉ làm sau khi pass 100% 32 BB: `NC1` Batch xóa user chưa kích hoạt quá 24h [TV1], `NC2` Popup chi tiết `No13` [TV2], `NC3` Popup + Lightbox `No17` [TV2].)*

---

## 3. Quyền sở hữu bảng CSDL & tệp mã nguồn (Không xung đột)

### Thành viên 1 — Nguyễn Công Việt
- **Bảng CSDL:** `admins`, `users`, `categories`
- **Backend (`final-api/app/`):**
  - `common/auth.php`, `common/mail.php`
  - `model/auth.php`, `model/user.php`, `model/category.php`
  - `controller/auth.php`, `controller/category.php`, `controller/user.php`, `controller/register.php`, `controller/activate.php`, `controller/profile.php`
- **Frontend (`final-frontend/src/`):**
  - `services/api.js`, `stores/auth.js`, `components/AppHeader.vue`
  - `views/auth/*` (`LoginView`, `ForgotPasswordView`, `RegisterView`, `ActivateView`)
  - `views/admin/Category*`, `views/admin/User*`
  - `views/user/ProfileView.vue`

### Thành viên 2 — Vũ Quang Anh
- **Bảng CSDL:** `books`, `loan_rules`, `book_transactions`
- **SQL & Tài liệu nền:** `sql/schema.sql`, `sql/seed.sql`
- **Backend (`final-api/app/`):**
  - `common/upload.php`, `common/loan_rule.php`
  - `model/book.php`, `model/transaction.php`
  - `controller/upload.php`, `controller/book.php`, `controller/loan.php`, `controller/ledger.php`, `controller/ledger_history.php`, `controller/opac.php`, `controller/my_books.php`, `controller/dashboard.php`
- **Frontend (`final-frontend/src/`):**
  - Khung Vite (`package.json`, `vite.config.js`, `index.html`, `main.js`, `App.vue`)
  - `components/StepHeader.vue`, `components/PaginationBar.vue`, `components/ConfirmDialog.vue`, `components/ImageLightbox.vue`
  - `views/admin/AdminHomeView.vue`, `views/admin/Book*`, `views/admin/LoanCreateView.vue`, `views/admin/LedgerView.vue`, `views/admin/History*`
  - `views/user/UserHomeView.vue`, `views/user/Opac*`, `views/user/MyBooksView.vue`

---

## 4. Ranh giới mốc T2 / T4 / T5 & quy tắc chống xung đột

1. **Ranh giới mốc (KHÔNG làm vượt mốc):**
   - **T2:** Chỉ làm `No1` (Login/Logout/Auth/Home khung), `No2`, `No3`, `No13` (BB + trang chi tiết riêng), `schema.sql`, `seed.sql`. Không mở nút/API của `No4–No12`, `No14–No18`, Dashboard hay Popup NC.
   - **T4:** Hoàn tất toàn bộ nghiệp vụ cốt lõi (`No1` Quên MK, `No4`, `No5–No7`, `No8–No9`, `No11–No12`, `No14–No15`, `upload.php`, `mail.php`, `loan_rule.php`).
   - **T5:** Hoàn tất `No10`, `No16`, `No17` (BB), `No18`, Dashboard Admin, kiểm thử đủ 7 ca nghiệm thu rồi mới xét 3 mục NC.
2. **Tệp dùng chung (`router/index.js`, `controller/validation.php`):**
   - Chỉ bổ sung thêm route/helper ở cuối khối theo nhóm chức năng của mình; không sửa đổi chữ ký hàm hay route của thành viên kia.
   - Khi cần thay đổi hợp đồng chung (JSON shape, tên trường, hàm helper dùng chéo), thống nhất và cập nhật `docs/architecture_contract.md` trước khi code.
3. **Bộ starter `final-api/`:** Cả hai thành viên **tuyệt đối không sửa** 5 tệp starter (`db.php`, `api.php`, `controller/common.php`, `controller/announcement.php`, `model/announcement.php`).
