// Phải được import đầu tiên trong run.mjs: tests/api/lib/config.mjs đọc biến này ngay khi nạp.
// CSDL riêng (final_course_test_ui) để chạy được cùng lúc với bộ test API.
process.env.TEST_DB_SUFFIX ??= 'ui';
