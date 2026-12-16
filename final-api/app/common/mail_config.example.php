<?php
declare(strict_types=1);

/**
 * Cấu hình SMTP mẫu cho chức năng gửi email.
 * Sao chép tệp này thành `mail_config.local.php` trong cùng thư mục
 * (đã được bỏ qua trong `.gitignore`) và điền thông tin Gmail App Password
 * khi cần kiểm thử gửi email thực tế.
 */
return [
    'smtp_host' => 'smtp.gmail.com',
    'smtp_port' => 587,
    'smtp_encryption' => 'tls', // 'tls' | 'ssl' | 'none'
    'smtp_user' => 'your_email@gmail.com',
    'smtp_pass' => 'your_app_password',
    'from_email' => 'your_email@gmail.com',
    'from_name' => 'Quản lý Thư viện',
    'frontend_url' => 'http://localhost:5173',
];
