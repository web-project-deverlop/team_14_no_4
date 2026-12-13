-- ============================================================================
-- Team 14 - No4: Quan ly thu vien
-- Du lieu mau (Idempotent - chay lap an toan khong trung ban ghi)
-- Mat khau mau:
--   Admin (admin001, admin002): Admin@123
--   User  (cac tai khoan ban doc): User@1234
-- ============================================================================

USE final_course;

SET NAMES utf8mb4;

-- 1. Quan tri vien (2 ban ghi)
INSERT INTO admins (id, login_id, password, actived_flag)
VALUES
    (1, 'admin001', '$2y$10$KTkZSbBCxLuLWvqwlfv7Ne6R9bfKgvDZxr9ui3qRn/.6UDQKRpeHy', 1),
    (2, 'admin002', '$2y$10$KTkZSbBCxLuLWvqwlfv7Ne6R9bfKgvDZxr9ui3qRn/.6UDQKRpeHy', 0)
ON DUPLICATE KEY UPDATE id = id;

-- 2. Quy dinh muon tra (2 ban ghi: 1=Giao vien, 2=Sinh vien)
INSERT INTO loan_rules (id, user_type, max_books, loan_days, renew_days, max_renew)
VALUES
    (1, 1, 10, 30, 7, 1),
    (2, 2, 5, 14, 7, 1)
ON DUPLICATE KEY UPDATE id = id;

-- 3. Ban doc (6 ban ghi)
INSERT INTO users (
    id, type, name, user_code, avatar, description, email, password,
    status, activation_token, token_expired, last_login,
    reset_requested, reset_requested_at
)
VALUES
    (
        1, 1, 'TS. Nguyễn Văn An', 'GV001', '',
        'Giảng viên Khoa Toán - Cơ - Tin học',
        'gv01@hus.edu.vn',
        '$2y$10$4OGBpEjW3B/k6vuec1h69OWsCZVD/CsJJYxjo32UPAxk/9QeAjiQq',
        1, '', NULL, NULL, 0, NULL
    ),
    (
        2, 2, 'Trần Minh Khôi', 'SV23001', '',
        'Sinh viên K68 Khoa học máy tính',
        'sv01@hus.edu.vn',
        '$2y$10$4OGBpEjW3B/k6vuec1h69OWsCZVD/CsJJYxjo32UPAxk/9QeAjiQq',
        1, '', NULL, NULL, 0, NULL
    ),
    (
        3, 2, 'Lê Thu Hà', 'SV23002', '',
        'Sinh viên K68 Toán tin - đã gửi yêu cầu cấp lại mật khẩu',
        'sv02@hus.edu.vn',
        '$2y$10$4OGBpEjW3B/k6vuec1h69OWsCZVD/CsJJYxjo32UPAxk/9QeAjiQq',
        1, '', NULL, NULL, 1, NOW()
    ),
    (
        4, 1, 'Phạm Quốc Bảo', NULL, '',
        'Bạn đọc tự đăng ký, chưa được cấp mã bạn đọc',
        'reader03@hus.edu.vn',
        '$2y$10$4OGBpEjW3B/k6vuec1h69OWsCZVD/CsJJYxjo32UPAxk/9QeAjiQq',
        1, '', NULL, NULL, 0, NULL
    ),
    (
        5, 2, 'Hoàng Lan Anh', NULL, '',
        'Tài khoản chờ kích hoạt qua email',
        'pending@hus.edu.vn',
        '$2y$10$4OGBpEjW3B/k6vuec1h69OWsCZVD/CsJJYxjo32UPAxk/9QeAjiQq',
        0,
        'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
        DATE_ADD(NOW(), INTERVAL 24 HOUR),
        NULL, 0, NULL
    ),
    (
        6, 2, 'Đỗ Văn Hùng', 'SV23099', '',
        'Tài khoản bị khóa do vi phạm nội quy',
        'locked@hus.edu.vn',
        '$2y$10$4OGBpEjW3B/k6vuec1h69OWsCZVD/CsJJYxjo32UPAxk/9QeAjiQq',
        2, '', NULL, NULL, 0, NULL
    )
ON DUPLICATE KEY UPDATE id = id;

-- 4. The loai sach (6 ban ghi; id=6 TC01 khong co sach de test Xoa o No2)
INSERT INTO categories (id, code, name, sort_order)
VALUES
    (1, 'CNTT', 'Công nghệ thông tin', 10),
    (2, 'TOAN', 'Toán học', 20),
    (3, 'VL01', 'Vật lý', 30),
    (4, 'KT01', 'Kinh tế', 40),
    (5, 'VH01', 'Văn học', 50),
    (6, 'TC01', 'Tạp chí khoa học', 60)
ON DUPLICATE KEY UPDATE id = id;

-- 5. Dau sach (10 ban ghi; phan bo trong categories 1..5)
--    id=8: isbn = NULL
--    id=9: quantity = 1, 0 dang muon (test muon dong thoi cuon cuoi cung)
--    id=10: quantity = 1, 1 dang muon -> 0 con lai (test OPAC du kien co sach)
INSERT INTO books (
    id, category_id, isbn, name, author, publisher, publish_year,
    shelf, quantity, cover, description
)
VALUES
    (
        1, 1, '9786040000011',
        'Cấu trúc dữ liệu và giải thuật', 'Nguyễn Đức Nghĩa',
        'NXB Bách Khoa Hà Nội', 2021, 'A1-01', 5, '',
        'Giáo trình nền tảng về danh sách, cây, đồ thị và thuật toán sắp xếp.'
    ),
    (
        2, 1, '9786040000028',
        'Phát triển ứng dụng Web với PHP và Vue', 'Trần Quốc Tuấn',
        'NXB Khoa học và Kỹ thuật', 2024, 'A1-02', 4, '',
        'Hướng dẫn xây dựng REST API với PHP PDO và SPA bằng Vue 3.'
    ),
    (
        3, 1, '9786040000035',
        'Hệ quản trị cơ sở dữ liệu MySQL', 'Lê Văn Minh',
        'NXB Thông tin và Truyền thông', 2022, 'A1-03', 3, '',
        'Thiết kế lược đồ chuẩn hóa, chỉ mục và tối ưu truy vấn SQL.'
    ),
    (
        4, 2, '9786040000042',
        'Giải tích hàm và ứng dụng', 'Nguyễn Văn Khuê',
        'NXB Đại học Quốc gia Hà Nội', 2020, 'B2-01', 4, '',
        'Không gian Banach, không gian Hilbert và các toán tử tuyến tính.'
    ),
    (
        5, 2, '9786040000059',
        'Xác suất thống kê đại cương', 'Đặng Hùng Thắng',
        'NXB Giáo dục Việt Nam', 2021, 'B2-02', 3, '',
        'Lý thuyết xác suất, biến ngẫu nhiên và kiểm định giả thuyết thống kê.'
    ),
    (
        6, 3, '9786040000066',
        'Cơ học lượng tử cơ sở', 'Đào Vọng Đức',
        'NXB Đại học Quốc gia Hà Nội', 2019, 'C1-01', 3, '',
        'Phương trình Schrodinger, nguyên lý bất định và ứng dụng nguyên tử.'
    ),
    (
        7, 4, '9786040000073',
        'Kinh tế vi mô hiện đại', 'Phạm Văn Dũng',
        'NXB Kinh tế Quốc dân', 2023, 'D1-04', 2, '',
        'Phân tích cung cầu, hành vi người tiêu dùng và cấu trúc thị trường.'
    ),
    (
        8, 5, NULL,
        'Truyện Kiều chú giải', 'Nguyễn Du',
        'NXB Văn học', 2018, 'E3-02', 2, '',
        'Bản in chú giải đầy đủ (sách cổ điển không gắn mã ISBN).'
    ),
    (
        9, 1, '9786040000097',
        'Kiến trúc máy tính nâng cao', 'David A. Patterson',
        'NXB Khoa học và Kỹ thuật', 2023, 'A2-05', 1, '',
        'Chỉ có 1 bản in tại thư viện, dùng kiểm thử mượn đồng thời cuốn cuối.'
    ),
    (
        10, 2, '9786040000103',
        'Đại số tuyến tính chọn lọc', 'Ngô Việt Trung',
        'NXB Đại học Quốc gia Hà Nội', 2022, 'B1-06', 1, '',
        'Chỉ có 1 bản in và đang được mượn để kiểm thử ngày dự kiến có lại trên OPAC.'
    )
ON DUPLICATE KEY UPDATE id = id;

-- 6. Phieu muon tra (14 ban ghi dung ngay tuong doi CURDATE())
INSERT INTO book_transactions (
    id, book_id, user_id, borrowed_date, return_plan_date, return_actual_date,
    renew_count, lend_admin_id, return_admin_id, description
)
VALUES
    -- (a) Dang muon dung han (3 phieu)
    -- id=1: book 10 (het sach -> OPAC hien ngay du kien co sach)
    (
        1, 10, 1,
        DATE_SUB(CURDATE(), INTERVAL 10 DAY),
        DATE_ADD(CURDATE(), INTERVAL 20 DAY),
        NULL, 0, 1, NULL,
        'Đang mượn đúng hạn - giữ bản duy nhất của sách 10'
    ),
    -- id=2: sap den han trong 3 ngay (con 2 ngay)
    (
        2, 1, 1,
        DATE_SUB(CURDATE(), INTERVAL 28 DAY),
        DATE_ADD(CURDATE(), INTERVAL 2 DAY),
        NULL, 0, 1, NULL,
        'Đang mượn đúng hạn - sắp đến hạn trong 3 ngày'
    ),
    -- id=3: da gia han 1 lan (renew_count = 1)
    (
        3, 2, 2,
        DATE_SUB(CURDATE(), INTERVAL 15 DAY),
        DATE_ADD(CURDATE(), INTERVAL 6 DAY),
        NULL, 1, 1, NULL,
        'Đang mượn đúng hạn - đã gia hạn tối đa 1 lần'
    ),

    -- (b) Qua han du ca 4 nhom (4 phieu)
    -- id=4: qua han 2 ngay (nhom 1-3 ngay)
    (
        4, 3, 2,
        DATE_SUB(CURDATE(), INTERVAL 16 DAY),
        DATE_SUB(CURDATE(), INTERVAL 2 DAY),
        NULL, 0, 1, NULL,
        'Quá hạn 2 ngày (nhóm 1-3 ngày)'
    ),
    -- id=5: qua han 5 ngay (nhom 4-7 ngay)
    (
        5, 4, 3,
        DATE_SUB(CURDATE(), INTERVAL 19 DAY),
        DATE_SUB(CURDATE(), INTERVAL 5 DAY),
        NULL, 0, 1, NULL,
        'Quá hạn 5 ngày (nhóm 4-7 ngày)'
    ),
    -- id=6: qua han 10 ngay (nhom 8-14 ngay, da gia han)
    (
        6, 5, 3,
        DATE_SUB(CURDATE(), INTERVAL 24 DAY),
        DATE_SUB(CURDATE(), INTERVAL 10 DAY),
        NULL, 1, 1, NULL,
        'Quá hạn 10 ngày (nhóm 8-14 ngày)'
    ),
    -- id=7: qua han 20 ngay (nhom >14 ngay)
    (
        7, 6, 4,
        DATE_SUB(CURDATE(), INTERVAL 50 DAY),
        DATE_SUB(CURDATE(), INTERVAL 20 DAY),
        NULL, 0, 1, NULL,
        'Quá hạn 20 ngày (nhóm trên 14 ngày)'
    ),

    -- (c) Da tra dung han trong 12 thang gan nhat (3 phieu)
    (
        8, 1, 2,
        DATE_SUB(CURDATE(), INTERVAL 45 DAY),
        DATE_SUB(CURDATE(), INTERVAL 31 DAY),
        DATE_SUB(CURDATE(), INTERVAL 33 DAY),
        0, 1, 1,
        'Đã trả sớm 2 ngày'
    ),
    (
        9, 2, 1,
        DATE_SUB(CURDATE(), INTERVAL 60 DAY),
        DATE_SUB(CURDATE(), INTERVAL 30 DAY),
        DATE_SUB(CURDATE(), INTERVAL 30 DAY),
        0, 1, 1,
        'Đã trả đúng ngày hẹn'
    ),
    (
        10, 7, 4,
        DATE_SUB(CURDATE(), INTERVAL 90 DAY),
        DATE_SUB(CURDATE(), INTERVAL 60 DAY),
        DATE_SUB(CURDATE(), INTERVAL 65 DAY),
        0, 1, 1,
        'Đã trả sớm 5 ngày'
    ),

    -- (d) Da tra muon trong 12 thang gan nhat (2 phieu)
    (
        11, 3, 3,
        DATE_SUB(CURDATE(), INTERVAL 70 DAY),
        DATE_SUB(CURDATE(), INTERVAL 56 DAY),
        DATE_SUB(CURDATE(), INTERVAL 52 DAY),
        0, 1, 1,
        'Đã trả muộn 4 ngày'
    ),
    (
        12, 8, 2,
        DATE_SUB(CURDATE(), INTERVAL 120 DAY),
        DATE_SUB(CURDATE(), INTERVAL 106 DAY),
        DATE_SUB(CURDATE(), INTERVAL 100 DAY),
        1, 1, 1,
        'Đã trả muộn 6 ngày sau khi gia hạn'
    ),

    -- (e) Phieu cu >13 thang (kiem thu bo loc mac dinh 12 thang o No13)
    (
        13, 1, 1,
        DATE_SUB(CURDATE(), INTERVAL 410 DAY),
        DATE_SUB(CURDATE(), INTERVAL 380 DAY),
        DATE_SUB(CURDATE(), INTERVAL 385 DAY),
        0, 1, 1,
        'Lịch sử cũ hơn 13 tháng - đã trả đúng hạn'
    ),
    (
        14, 4, 2,
        DATE_SUB(CURDATE(), INTERVAL 450 DAY),
        DATE_SUB(CURDATE(), INTERVAL 436 DAY),
        DATE_SUB(CURDATE(), INTERVAL 430 DAY),
        0, 1, 1,
        'Lịch sử cũ hơn 14 tháng - đã trả muộn'
    )
ON DUPLICATE KEY UPDATE id = id;
