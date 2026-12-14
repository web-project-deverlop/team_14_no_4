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
│   ├── batch/                      # Script CLI tùy chọn (NC T5)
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

### Bước 2: Chạy Backend PHP (`http://127.0.0.1:8000`)
Mở terminal tại thư mục `final-api`:
```powershell
cd final-api
php -S 127.0.0.1:8000
```

### Bước 3: Chạy Frontend Vue (`http://127.0.0.1:5173`)
Mở terminal thứ hai tại thư mục `final-frontend`:
```powershell
cd final-frontend
npm install
npm run dev
```
Truy cập trình duyệt tại **`http://127.0.0.1:5173`** *(dùng cùng host `127.0.0.1` với Backend `127.0.0.1:8000` để trình duyệt gửi cookie phiên `SameSite=Lax` khi F5 và gọi API)*.

> **Lưu ý cấu hình SMTP (mốc T4 trở đi):** Không commit mật khẩu email thật lên Git. Tạo tệp cục bộ `final-api/app/common/mail_config.local.php` (đã được `.gitignore` bỏ qua).

## 4. Tài khoản demo (`sql/seed.sql`)

| Vai trò | Tài khoản đăng nhập | Mật khẩu | Trạng thái / Mục đích kiểm thử |
|---|---|---|---|
| **Admin** | `admin001` | `Admin@123` | Hoạt động (`actived_flag = 1`) |
| **Admin** | `admin002` | `Admin@123` | Bị khóa (`actived_flag = 0`) — kiểm thử chặn đăng nhập |
| **Giáo viên** | `gv01@hus.edu.vn` | `User@1234` | Hoạt động (`GV001`), đang mượn đúng hạn, 0 quá hạn |
| **Sinh viên** | `sv01@hus.edu.vn` | `User@1234` | Hoạt động (`SV23001`), có phiếu đã gia hạn & quá hạn `1–3` ngày |
| **Sinh viên** | `sv02@hus.edu.vn` | `User@1234` | Hoạt động (`SV23002`), đang có `reset_requested = 1` & quá hạn `4–7`, `8–14` ngày |
| **Giáo viên** | `reader03@hus.edu.vn` | `User@1234` | Hoạt động, tự đăng ký (`user_code = NULL`), quá hạn `>14` ngày |
| **Sinh viên** | `pending@hus.edu.vn` | `User@1234` | Chưa kích hoạt (`status = 0`), có token kích hoạt còn hạn 24h |
| **Sinh viên** | `locked@hus.edu.vn` | `User@1234` | Bị khóa (`status = 2`) — kiểm thử chặn đăng nhập |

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
