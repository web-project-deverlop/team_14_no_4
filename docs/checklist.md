# Master Checklist — Team 14 (`No4 — Quản lý thư viện`)

Theo dõi đầy đủ **32 mục Bắt buộc (BB)**, **3 mục Nâng cao (NC)** theo vai trò gốc (`A`/`B`/`C`), mốc nộp (`T2`/`T4`/`T5`) và **7 ca nghiệm thu bắt buộc T5**.

---

## 1. Mốc T2 — Khởi tạo & 4 chức năng nền tảng (Khởi đầu Base + 4 màn T2)

| Trạng thái | Mã | Vai trò gốc | Phụ trách | Nội dung kiểm tra |
|---:|---|---|---|---|
| [x] | `No1-T2` | A | TV1 (Việt) | Đăng nhập gộp (`users` → `admins`, không fallback), Đăng xuất, phân quyền server-side, khung Trang chủ Admin & User |
| [x] | `No2` | B | TV1 (Việt) | `[Admin]` Thể loại > Tìm kiếm (`q`, phân trang `10/20`, `ORDER BY id DESC`, `book_count`) & Xóa thể loại (chặn nếu `book_count > 0`) |
| [x] | `No3` | B | TV1 (Việt) | `[Admin]` Thể loại > Đăng ký (3 bước: Nhập → Xác nhận → Hoàn tất, validate PHP cả 2 bước) |
| [x] | `No13-Sum` | C | TV2 (Quang Anh) | `[Admin]` Lịch sử mượn > 4 bộ lọc, mặc định 12 tháng, chuyển `Theo sách` / `Theo bạn đọc` không tải lại trang |
| [x] | `No13-Detail` | C | TV2 (Quang Anh) | `[Admin]` Lịch sử mượn > Trang Vue chi tiết riêng theo sách / bạn đọc (BB) |
| [x] | `T2-Infra` | Shared | TV2 + TV1 | `sql/schema.sql` (6 bảng) + `sql/seed.sql` (idempotent) + khung Vite/Vue + `docs/phan_cong.md` |

---

## 2. Mốc T4 — Nghiệp vụ cốt lõi (18 BB)

### Phần A & B-Thể loại (TV1 — Nguyễn Công Việt)
| Trạng thái | Mã | Vai trò gốc | Nội dung kiểm tra |
|---:|---|---|---|
| [ ] | `No1-T4` | A | Quên mật khẩu (`reset_requested = 1` nếu `status = 1`, 1 thông báo chung, rate limit 5 lần / 10 phút / session) |
| [ ] | `No4` | B | `[Admin]` Thể loại > Sửa (3 bước, kiểm trùng loại trừ chính mình, ID không tồn tại về `No2`) |
| [ ] | `No8-List` | A | `[Admin]` Bạn đọc > Tìm kiếm, lọc `type`/`status`/`q`/`reset_requested`, phân trang `10/20` |
| [ ] | `No8-Lock` | A | `[Admin]` Bạn đọc > Khóa / Mở khóa (`status 1 ↔ 2`, ẩn khi `status = 0`) |
| [ ] | `No8-Reset` | A | `[Admin]` Bạn đọc > Cấp lại mật khẩu (transaction + `random_int()` + gửi email thật qua SMTP, lỗi mail rollback) |
| [ ] | `No8-Del` | A | `[Admin]` Bạn đọc > Xóa bạn đọc (chặn nếu có phiếu mượn/lịch sử, xóa file avatar) |
| [ ] | `No9` | A | `[Admin]` Bạn đọc > Đăng ký mới (3 bước, upload avatar tách riêng, tạo `status = 1`) |
| [ ] | `No14` | A | `[Public]` Tự đăng ký bạn đọc (3 bước, xóa bản ghi `status = 0` quá hạn trùng email, gửi email link kích hoạt 24h) |
| [ ] | `No15` | A | `[Public]` Kích hoạt tài khoản qua `GET ?token=` (đủ 3 trạng thái: thành công / sai-đã dùng / hết hạn) |

### Phần B-Sách & C-Mượn/Trả (TV2 — Vũ Quang Anh)
| Trạng thái | Mã | Vai trò gốc | Nội dung kiểm tra |
|---:|---|---|---|
| [ ] | `No5-List` | B | `[Admin]` Sách > Tìm kiếm, lọc thể loại, lọc nhiều trạng thái Còn/Hết, tính động `borrowed_count`/`available_count` |
| [ ] | `No5-Del` | B | `[Admin]` Sách > Xóa sách (chặn nếu đã từng có phiếu mượn kể cả đã trả, xóa file bìa) |
| [ ] | `No6` | B | `[Admin]` Sách > Đăng ký sách mới (3 bước, bỏ `-` ISBN kiểm 10/13 số không trùng, upload bìa ≤ 2MB) |
| [ ] | `No7` | B | `[Admin]` Sách > Sửa sách (3 bước, `quantity >= borrowed_count`, giữ ảnh cũ nếu không đổi) |
| [ ] | `No11-Search` | C | `[Admin]` Mượn sách > Tìm bạn đọc `status = 1`, tìm sách còn cuốn, hiển thị hạn mức & hạn trả mặc định |
| [ ] | `No11-Create` | C | `[Admin]` Mượn sách > 3 bước, kiểm đủ 4 điều kiện, khóa `SELECT ... FOR UPDATE` khi lưu |
| [ ] | `No12-List` | C | `[Admin]` Sổ cái > Mặc định Đang mượn + Quá hạn, `ORDER BY return_plan_date ASC`, lọc đủ 4 nhóm quá hạn |
| [ ] | `No12-Return` | C | `[Admin]` Sổ cái > Ghi nhận trả sách (`WHERE return_actual_date IS NULL`, chống trả lặp) |
| [ ] | `No12-Renew` | C | `[Admin]` Sổ cái > Gia hạn phiếu (đúng hạn, chưa quá `max_renew`, dùng chung `loan_rule.php`) |

---

## 3. Mốc T5 — Hoàn thiện Bạn đọc, OPAC & Dashboard (9 BB)

| Trạng thái | Mã | Vai trò gốc | Phụ trách | Nội dung kiểm tra |
|---:|---|---|---|---|
| [ ] | `No10` | B | TV1 (Việt) | `[Admin]` Bạn đọc > Sửa thông tin (3 bước, MK mới & avatar tùy chọn, bổ sung `user_code`/`type`) |
| [ ] | `No16-Info` | A | TV1 (Việt) | `[User]` Hồ sơ cá nhân > Xem (`user_code` rỗng hiện `"(chưa cấp)"`), cập nhật tên & avatar |
| [ ] | `No16-Pass` | A | TV1 (Việt) | `[User]` Hồ sơ cá nhân > Đổi mật khẩu (verify MK cũ, MK mới khác MK cũ, `session_regenerate_id(true)`) |
| [ ] | `No17-List` | B | TV2 (Quang Anh) | `[Public]` OPAC > Tìm kiếm công khai, lọc thể loại/còn sách, sách hết hiện `MIN(return_plan_date)` |
| [ ] | `No17-Detail` | B | TV2 (Quang Anh) | `[Public]` OPAC > Trang Vue chi tiết sách `/books/:id` (BB) |
| [ ] | `No18-List` | C | TV2 (Quang Anh) | `[User]` Sách của tôi > 3 thẻ KPI + bảng Đang mượn + bảng Lịch sử đã trả (phân trang `10`) |
| [ ] | `No18-Renew` | C | TV2 (Quang Anh) | `[User]` Sách của tôi > Tự gia hạn (dùng chung `loan_rule.php`, bắt buộc `AND user_id = :uid`) |
| [ ] | `Dash-KPI` | C | TV2 (Quang Anh) | `[Admin]` Trang chủ > 4 thẻ Tổng quan hôm nay (Sách, Đang mượn, Quá hạn, Đến hạn trong 3 ngày) |
| [ ] | `Dash-Top5` | C | TV2 (Quang Anh) | `[Admin]` Trang chủ > Bảng Top 5 phiếu quá hạn lâu nhất |

---

## 4. Mục Nâng cao (3 NC — CHỈ làm sau khi pass 100% 32 BB)

| Trạng thái | Mã | Vai trò gốc | Phụ trách | Nội dung kiểm tra |
|---:|---|---|---|---|
| [ ] | `NC1` | A | TV1 (Việt) | Batch CLI `final-api/batch/delete_inactive_users.php` xóa user `status = 0` quá 24h + ghi log |
| [ ] | `NC2` | C | TV2 (Quang Anh) | Nâng cấp chi tiết `No13` sang Popup `#pop-ls` ngay trên màn hình Lịch sử mượn |
| [ ] | `NC3` | B | TV2 (Quang Anh) | Nâng cấp chi tiết `No17` sang Popup `#pop-sach` + `ImageLightbox.vue` xem ảnh bìa cỡ lớn |

---

## 5. Bảy ca kiểm thử nghiệm thu bắt buộc (T5)

| Trạng thái | Ca kiểm thử | Kịch bản & kết quả kỳ vọng |
|---:|---|---|
| [ ] | **TC-01** | **Luồng nghiệp vụ trọn vẹn:** Bạn đọc → Sách → Mượn → Gia hạn → Trả → kiểm tra tồn kho động và lịch sử mượn cập nhật chính xác. |
| [ ] | **TC-02** | **Mượn đồng thời cuốn cuối cùng (`book_id = 9`, `quantity = 1`):** Mở 2 trình duyệt cùng xác nhận mượn đồng thời → chỉ 1 phiếu được lưu nhờ `FOR UPDATE`, request còn lại bị từ chối hợp lệ. |
| [ ] | **TC-03** | **Quá hạn:** Bạn đọc đang có phiếu quá hạn bị chặn mượn thêm sách mới; sổ cái phân loại đúng cả 4 nhóm `1–3`, `4–7`, `8–14`, `>14` ngày. |
| [ ] | **TC-04** | **Gia hạn sai điều kiện:** Từ chối gia hạn đối với phiếu đã quá hạn, phiếu đã đạt `max_renew` (`renew_count = 1`), và phiếu đã trả. |
| [ ] | **TC-05** | **Chống IDOR khi bạn đọc tự gia hạn:** User A gọi trực tiếp `POST /app/controller/my_books.php?action=renew` với `id` phiếu của User B → bị từ chối, không thay đổi DB. |
| [ ] | **TC-06** | **Chống trả lặp:** Gửi 2 request trả cùng một phiếu đang mở → request 1 thành công, request 2 trả lỗi `"Phiếu đã được trả trước đó."`. |
| [ ] | **TC-07** | **Thu hồi phiên khi bị khóa:** Admin khóa tài khoản User đang đăng nhập (`status = 2`) → request kế tiếp của User đó bị trả `401` và đăng xuất ngay lập tức. |
