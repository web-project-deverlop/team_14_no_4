-- ============================================================================
-- Team 14 - No4: Quan ly thu vien
-- Schema CSDL: final_course (MySQL / MariaDB, UTF-8 utf8mb4_unicode_ci)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS final_course
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE final_course;

SET NAMES utf8mb4;

-- 1. Bang quan tri vien (admins)
CREATE TABLE IF NOT EXISTS admins (
    id INT NOT NULL AUTO_INCREMENT,
    login_id VARCHAR(20) NOT NULL,
    password VARCHAR(255) NOT NULL,
    actived_flag TINYINT(1) NOT NULL DEFAULT 1 COMMENT '0=Khoa, 1=Hoat dong',
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_admins_login_id (login_id),
    KEY idx_admins_actived_flag (actived_flag)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bang quy dinh muon tra (loan_rules)
CREATE TABLE IF NOT EXISTS loan_rules (
    id INT NOT NULL AUTO_INCREMENT,
    user_type TINYINT NOT NULL COMMENT '1=Giao vien, 2=Sinh vien',
    max_books INT NOT NULL,
    loan_days INT NOT NULL,
    renew_days INT NOT NULL,
    max_renew TINYINT NOT NULL,
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_loan_rules_user_type (user_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bang ban doc (users)
CREATE TABLE IF NOT EXISTS users (
    id INT NOT NULL AUTO_INCREMENT,
    type TINYINT NOT NULL DEFAULT 1 COMMENT '1=Giao vien, 2=Sinh vien',
    name VARCHAR(250) NOT NULL,
    user_code VARCHAR(15) NULL,
    avatar VARCHAR(250) NOT NULL DEFAULT '',
    description TEXT NULL,
    email VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,
    status TINYINT NOT NULL DEFAULT 0 COMMENT '0=Chua kich hoat, 1=Hoat dong, 2=Khoa',
    activation_token VARCHAR(64) NOT NULL DEFAULT '',
    token_expired DATETIME NULL,
    last_login DATETIME NULL,
    reset_requested TINYINT(1) NOT NULL DEFAULT 0,
    reset_requested_at DATETIME NULL,
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_user_code (user_code),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_type_status (type, status),
    KEY idx_users_status (status),
    KEY idx_users_reset_requested (reset_requested),
    KEY idx_users_activation_token (activation_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bang the loai sach (categories)
CREATE TABLE IF NOT EXISTS categories (
    id INT NOT NULL AUTO_INCREMENT,
    code VARCHAR(10) NOT NULL,
    name VARCHAR(50) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_categories_code (code),
    UNIQUE KEY uq_categories_name (name),
    KEY idx_categories_sort_order (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bang sach (books)
CREATE TABLE IF NOT EXISTS books (
    id INT NOT NULL AUTO_INCREMENT,
    category_id INT NOT NULL,
    isbn VARCHAR(13) NULL,
    name VARCHAR(250) NOT NULL,
    author VARCHAR(250) NOT NULL,
    publisher VARCHAR(100) NOT NULL DEFAULT '',
    publish_year SMALLINT NULL,
    shelf VARCHAR(20) NOT NULL DEFAULT '',
    quantity INT NOT NULL DEFAULT 1,
    cover VARCHAR(250) NOT NULL DEFAULT '',
    description TEXT NULL,
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_books_isbn (isbn),
    KEY idx_books_category_id (category_id),
    KEY idx_books_name (name(100)),
    KEY idx_books_author (author(100)),
    CONSTRAINT fk_books_category
        FOREIGN KEY (category_id) REFERENCES categories (id)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bang phieu muon tra sach (book_transactions)
CREATE TABLE IF NOT EXISTS book_transactions (
    id INT NOT NULL AUTO_INCREMENT,
    book_id INT NOT NULL,
    user_id INT NOT NULL,
    borrowed_date DATE NOT NULL,
    return_plan_date DATE NOT NULL,
    return_actual_date DATE NULL,
    renew_count TINYINT NOT NULL DEFAULT 0,
    lend_admin_id INT NOT NULL,
    return_admin_id INT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_tx_book_open (book_id, return_actual_date),
    KEY idx_tx_user_open (user_id, return_actual_date),
    KEY idx_tx_return_plan (return_actual_date, return_plan_date),
    KEY idx_tx_borrowed_date (borrowed_date),
    KEY idx_tx_lend_admin (lend_admin_id),
    KEY idx_tx_return_admin (return_admin_id),
    CONSTRAINT fk_tx_book
        FOREIGN KEY (book_id) REFERENCES books (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_tx_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_tx_lend_admin
        FOREIGN KEY (lend_admin_id) REFERENCES admins (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_tx_return_admin
        FOREIGN KEY (return_admin_id) REFERENCES admins (id)
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
