import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Tên CSDL luôn bắt đầu bằng "final_course_test": bộ test xóa dữ liệu, nên không bao giờ
// được chạy trên CSDL thật "final_course" của người phát triển. Chỉ thêm được hậu tố
// (TEST_DB_SUFFIX), để nhiều lần chạy song song không dùng chung một CSDL.
const suffix = process.env.TEST_DB_SUFFIX ?? '';
if (!/^[a-z0-9]{0,20}$/.test(suffix)) {
  throw new Error('TEST_DB_SUFFIX chỉ gồm tối đa 20 chữ thường và chữ số.');
}
export const REAL_DB = 'final_course';
export const TEST_DB = `final_course_test${suffix && `_${suffix}`}`;

/** Khớp mọi chỗ nhắc tới CSDL thật, trừ đúng tên CSDL test đang dùng. */
export const REAL_DB_REFERENCE = new RegExp(`${REAL_DB}(?!${TEST_DB.slice(REAL_DB.length)}\\b)`, 'i');

// API chạy theo giờ Việt Nam (api_init), nên phía test cũng tính ngày theo múi giờ này.
export const TIME_ZONE = '+07:00';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

const env = (name, fallback) => process.env[name] || fallback;

export const config = {
  host: env('TEST_DB_HOST', '127.0.0.1'),
  port: Number(env('TEST_DB_PORT', '3306')),
  user: env('TEST_DB_USER', 'root'),
  password: env('TEST_DB_PASSWORD', ''),
  mysqlBin: env('MYSQL_BIN', 'mysql'),
  phpBin: env('PHP_BIN', 'php'),
};

if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
  throw new Error(`TEST_DB_PORT không hợp lệ: ${process.env.TEST_DB_PORT}`);
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
