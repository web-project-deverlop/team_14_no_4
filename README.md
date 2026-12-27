# Team 14 — No4: Quản lý Thư viện

Đồ án cuối kỳ học phần **`[2026] MAT3542 2 - Phát triển ứng dụng web`**.

## 1. Thông tin nhóm

| Thành viên | Mã sinh viên | Vai trò chính |
|---|---|---|
| **Nguyễn Công Việt** | `23001953` | Nhóm trưởng, Auth/Session, Thể loại, Bạn đọc, Mail SMTP, Hồ sơ (`15 BB`) |
| **Vũ Quang Anh** | `23001831` | CSDL/Seed, Khung Vue, Sách, Mượn/Trả/Sổ cái, Lịch sử, OPAC, Sách của tôi, Dashboard (`17 BB`) |

- **Đề tài:** `No4 — Quản lý thư viện`
- **Repository:** `team_14_no_4` (nhánh chính `main`)
- **Môi trường mục tiêu:** PHP `8.6.x` (tương thích chạy local XAMPP PHP `8.2+`), MySQL/MariaDB (`final_course`), Vue `3.5.x` + Vite + Vue Router, Node.js `26.x LTS` (hoặc `24+`).

## 2. Cấu trúc thư mục

```text
team_14_no_4/
├── README.md                       # Tài liệu hướng dẫn cài đặt & quy trình nhóm
├── .gitignore
├── sql/
│   ├── schema.sql                  # Tạo DB final_course và 6 bảng chuẩn No4
│   └── seed.sql                    # Dữ liệu mẫu idempotent (chạy lặp an toàn)
├── docs/
│   ├── phan_cong.md                # Bảng phân công 2 thành viên (ánh xạ A/B/C)
│   ├── architecture_contract.md    # Hợp đồng kỹ thuật chung Backend ↔ Frontend
│   └── checklist.md                # Checklist 32 BB + 3 NC và 7 ca test T5
├── final-api/                      # Backend PHP thuần + PDO (giữ nguyên bộ starter)
│   ├── app/common/                 # db.php, api.php (starter), auth.php, upload.php, mail.php, loan_rule.php
│   ├── app/model/                  # Truy vấn DB bằng PDO prepared statements
│   ├── app/controller/             # REST JSON controllers (/app/controller/<name>.php)
│   ├── batch/                      # delete_inactive_users.php (NC1), nhật ký ở batch/log/
│   └── web/                        # Ảnh tải lên: avatar/ và cover/
└── final-frontend/                 # Frontend Vite + Vue 3.5.x + Vue Router (cổng 5173)
```

## 3. Hướng dẫn cài đặt và chạy local

### Bước 1: Khởi tạo CSDL MySQL / MariaDB
1. Khởi động **MySQL** trong XAMPP (cổng `3306`, user `root`, mật khẩu rỗng — khớp `final-api/app/common/db.php`).
2. Import lần lượt 2 tệp SQL qua **phpMyAdmin** hoặc CLI:
   ```powershell
   mysql -u root < sql/schema.sql
   mysql -u root < sql/seed.sql
   ```
   *(Cả hai tệp đều an toàn khi chạy lại nhiều lần, không gây trùng dữ liệu.)*
   *(Máy đã nạp bất kỳ bản dữ liệu mẫu nào trước đây thì `seed.sql` tự dừng với lỗi `Subquery returns more than 1 row`. Sao lưu nếu cần, xóa CSDL `final_course` rồi nạp lại cả 2 tệp.)*

### Bước 2: Chạy Backend PHP (`http://127.0.0.1:8000`)
Mở terminal tại thư mục `final-api`:
```powershell
cd final-api
php -S 127.0.0.1:8000
```

### Bước 3: Chạy Frontend Vue (`http://localhost:5173`)
Mở terminal thứ hai tại thư mục `final-frontend`:
```powershell
cd final-frontend
npm install
npm run dev
```
Truy cập trình duyệt tại **`http://localhost:5173`**.

> **Lưu ý cấu hình SMTP (mốc T4 trở đi):** Không commit mật khẩu email thật lên Git. Tạo tệp cục bộ `final-api/app/common/mail_config.local.php` (đã được `.gitignore` bỏ qua).

### Batch xóa tài khoản chưa kích hoạt (tùy chọn)
`final-api/batch/delete_inactive_users.php` xóa tài khoản `status = 0` đã tạo quá 24 giờ và ghi một dòng vào `final-api/batch/log/delete_inactive_users.log`. Chạy tay (xóa thật trong CSDL `final_course`):
```powershell
php final-api/batch/delete_inactive_users.php
```
Chạy tự động mỗi giờ: thêm lệnh này vào Task Scheduler (Windows), hoặc crontab `0 * * * * php /var/www/final-api/batch/delete_inactive_users.php` (Linux).

## 4. Tài khoản demo (`sql/seed.sql`)

| Vai trò | Tài khoản đăng nhập | Mật khẩu | Trạng thái / Mục đích kiểm thử |
|---|---|---|---|
| **Admin** | `admin001` | `Admin@123` | Hoạt động (`actived_flag = 1`) |
| **Admin** | `admin002` | `Admin@123` | Bị khóa (`actived_flag = 0`) — kiểm thử chặn đăng nhập |
| **Sinh viên** | `sv001@example.com` | `User@1234` | Nguyễn Văn A (`SV001`): đang mượn 2 / 5, 0 quá hạn, 1 phiếu còn gia hạn được, 1 phiếu đã gia hạn |
| **Sinh viên** | `user14@example.com` | `User@1234` | Trần Thu Hà (`SV014`): đang mượn 2 / 5, 0 quá hạn — dùng để lập phiếu mượn |
| **Sinh viên** | `user22@example.com` | `User@1234` | Trần Minh Em (`SV022`): đang mượn đủ 5 / 5, 0 quá hạn — kiểm thử chặn mượn do đã mượn đủ 5 cuốn |
| **Sinh viên** | `user31@example.com` | `User@1234` | Lê Minh Đức (`SV031`): đang mượn 1 / 5, 1 quá hạn — kiểm thử chặn mượn do có sách quá hạn |
| **Giáo viên** | `user05@example.com` | `User@1234` | Phạm Văn Minh (`GV005`): đang mượn đủ 10 / 10, 8 quá hạn — kiểm thử bạn đọc vừa mượn đủ vừa có sách quá hạn |
| **Giáo viên** | `user07@example.com` | `User@1234` | Đang có `reset_requested = 1` |
| **Giáo viên** | `user01@example.com` | `User@1234` | Chưa kích hoạt (`status = 0`), token còn hạn 24h kể từ lúc nạp |
| **Giáo viên** | `user23@example.com` | `User@1234` | Bị khóa (`status = 2`) — kiểm thử chặn đăng nhập |

Dữ liệu lấy từ bản giao diện `No4_quan_ly_thu_vien.html`: 93 thể loại, 93 đầu sách, 93 bạn đọc, 438 phiếu. Các điểm khác bản giao diện ghi ở đầu `sql/seed.sql`.

## 5. Quy trình Git & nguyên tắc làm việc nhóm

1. **Đặt tên nhánh:**
   - Tính năng mới: `feat/<ten-tv>-<ma-chuc-nang>` (ví dụ: `feat/viet-no2-category`, `feat/anh-no13-history`).
   - Sửa lỗi: `fix/<ten-tv>-<mo-ta-ngan>`.
   - Tài liệu / SQL: `docs/<mo-ta-ngan>` hoặc `chore/<mo-ta-ngan>`.
2. **Pull Request & Review chéo:**
   - Không push trực tiếp code tính năng lớn lên `main`; mở PR từ nhánh tính năng vào `main`.
   - Thành viên còn lại review code (kiểm tra quyền sở hữu file, chuẩn PHP 8.6, không sửa file starter, chạy thử thực tế) trước khi merge.
3. **Nguyên tắc không làm thừa:**
   - Thực hiện **đúng và đủ** phạm vi từng mốc **T2 → T4 → T5**.
   - Hoàn thành 100% **32 mục Bắt buộc (BB)** và vượt qua toàn bộ 7 ca kiểm thử T5 trước khi làm 3 mục Nâng cao (NC).

## 6. Tài liệu dự án

- [Bảng phân công 2 thành viên (ánh xạ A/B/C)](docs/phan_cong.md)
- [Hợp đồng kiến trúc & kỹ thuật dùng chung](docs/architecture_contract.md)
- [Checklist tiến độ 32 BB + 3 NC và ca nghiệm thu T5](docs/checklist.md)

## 7. Kiểm thử tự động (CI)

GitHub Actions chạy `.github/workflows/ci.yml` mỗi khi push lên bất kỳ nhánh nào, khi có Pull Request từ fork vào `main`, hoặc khi bấm **Run workflow** trong tab **Actions**. PR từ nhánh trong repo dùng kết quả của lượt push trên cùng commit.

| Job | Nội dung kiểm tra | Chạy tương tự trên máy |
|---|---|---|
| **Cú pháp PHP** | `php -l` mọi tệp trong `final-api` (PHP `8.6`) | `php -l <tệp>` |
| **Kiểm thử API** | Gọi API thật với CSDL tạm `final_course_test` (MariaDB `10.4`) | `node tests/api/run.mjs` |
| **Kiểm thử giao diện** | Chrome thật với CSDL tạm `final_course_test_ui`: mọi màn hình, phân quyền, đăng ký, quên mật khẩu, mượn/trả, thể loại, sách, bạn đọc, hồ sơ, tra cứu, lịch sử | `node tests/ui/run.mjs` (xem bên dưới) |
| **Build frontend** | `npm ci` và `npm run build` (Node.js `26`) | `cd final-frontend`, rồi `npm run build` |

Chạy kiểm thử giao diện trên máy: cài thư viện một lần bằng `npm ci` trong `final-frontend` và trong `tests/ui`, bật MariaDB, rồi chạy `node tests/ui/run.mjs` ở thư mục gốc. Có thể chỉ chạy vài nhóm, ví dụ `node tests/ui/run.mjs loan category`. Bộ test dùng Chrome có sẵn trên máy, không có thì dùng Edge; đặt `BROWSER_CHANNEL=chrome` hoặc `msedge` để chọn. Nếu `mysql` hoặc `php` không nằm trong `PATH` thì đặt `MYSQL_BIN` và `PHP_BIN`.

Chỉ merge khi cả 4 job đều xanh. Job đỏ: mở tab **Actions**, chọn lượt chạy và xem log của bước lỗi. Job **Kiểm thử giao diện** đỏ thì tải thêm ảnh chụp màn hình `ui-screenshots` ở cuối trang lượt chạy (trên máy: `tests/ui/artifacts/`).
