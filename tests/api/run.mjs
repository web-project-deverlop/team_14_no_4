// Bộ test API. Chạy từ thư mục gốc của repo: node tests/api/run.mjs
//
// Chỉ dùng CSDL "final_course_test" (tự tạo, tự xóa) và một bản sao tạm của
// final-api; không đụng tới CSDL "final_course" hay mã nguồn trong repo.
//
// Biến môi trường: TEST_DB_HOST, TEST_DB_PORT, TEST_DB_USER, TEST_DB_PASSWORD,
// MYSQL_BIN, PHP_BIN (giá trị mặc định nằm trong lib/config.mjs).

import { config, sleep, TEST_DB } from './lib/config.mjs';
import { TestEnvironment } from './lib/environment.mjs';
import { assertServerDate, dropDatabase, MysqlSession, resetDatabase } from './lib/mysql.mjs';
import { Reporter } from './lib/reporter.mjs';
import * as seed from './suites/seed.mjs';
import * as ledger from './suites/ledger.mjs';
import * as loan from './suites/loan.mjs';
import * as book from './suites/book.mjs';
import * as account from './suites/account.mjs';

const SUITES = [seed, ledger, loan, book, account];
const TIME_LIMIT_MS = 5 * 60_000;

const t = new Reporter();
const environment = new TestEnvironment();
let suiteLock = null;
let ownsDatabase = false;
let cleanup = null;

/** Chặn hai lần chạy cùng lúc trên một máy chủ, vì chúng dùng chung final_course_test. */
async function acquireSuiteLock() {
  suiteLock = new MysqlSession();
  const acquired = await suiteLock.run(`SELECT GET_LOCK('${TEST_DB}_suite', 0)`);
  if (acquired !== '1') {
    throw new Error(`Một lần chạy khác đang dùng ${TEST_DB} trên ${config.host}:${config.port}.`);
  }
  ownsDatabase = true;
}

/** Dữ liệu mẫu tính theo ngày hiện tại, nên không để lần chạy vắt qua nửa đêm (giờ Việt Nam). */
async function avoidMidnight() {
  const day = 24 * 3600_000;
  const untilMidnight = day - ((Date.now() + 7 * 3600_000) % day);
  if (untilMidnight < 2 * 60_000) {
    console.log(`Sắp nửa đêm, chờ ${Math.ceil(untilMidnight / 1000)} giây để ngày không đổi giữa chừng.`);
    await sleep(untilMidnight + 1_000);
  }
}

async function main() {
  await avoidMidnight();
  assertServerDate();
  await acquireSuiteLock();
  resetDatabase();
  await environment.start();

  for (const [index, suite] of SUITES.entries()) {
    t.startSuite(suite.name);
    try {
      if (index > 0) resetDatabase(); // mỗi nhóm bắt đầu từ dữ liệu mẫu nguyên vẹn
      await suite.run({ t, environment });
    } catch (error) {
      t.crash(error);
    }
  }
}

function cleanUp() {
  cleanup ??= (async () => {
    const steps = [
      () => environment.stop(),
      () => ownsDatabase && dropDatabase(),
      () => suiteLock?.close(),
    ];
    let ok = true;
    for (const step of steps) {
      try {
        await step();
      } catch (error) {
        ok = false;
        console.error(`Dọn dẹp lỗi: ${error.message}`);
      }
    }
    return ok;
  })();
  return cleanup;
}

async function abort(reason) {
  if (cleanup) return;
  console.error(`\nDừng: ${reason}`);
  environment.printLogs();
  await cleanUp();
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => abort(signal));
process.on('uncaughtException', (error) => abort(error.stack));
process.on('unhandledRejection', (error) => abort(error?.stack ?? error));
setTimeout(() => abort('quá thời gian cho phép'), TIME_LIMIT_MS).unref();

const startedAt = Date.now();
let startupError = null;
try {
  await main();
} catch (error) {
  startupError = error;
  console.error(`\nKhông chạy được bộ test: ${error.message}`);
}

const passed = !startupError && t.failures.length === 0 && t.passed > 0;
if (!passed && !cleanup) environment.printLogs();
const cleaned = await cleanUp();
t.summary();
console.log(`Thời gian: ${((Date.now() - startedAt) / 1000).toFixed(1)} giây`);
process.exitCode = passed && cleaned ? 0 : 1;
