// Bộ test giao diện bằng trình duyệt thật. Chạy từ thư mục gốc của repo:
//   node tests/ui/run.mjs                (cần npm ci trong final-frontend và tests/ui)
//   node tests/ui/run.mjs loan category  (chỉ chạy vài nhóm)
//
// Dùng CSDL tạm "final_course_test_ui", bản sao tạm của final-api, máy chủ SMTP giả và
// bản build frontend trong thư mục tạm; mọi cổng đều là cổng trống do hệ điều hành cấp.
//
// Biến môi trường: như tests/api/run.mjs, thêm BROWSER_CHANNEL (chrome hoặc msedge).

import './lib/defaults.mjs';
import fs from 'node:fs';
import { sleep } from '../api/lib/config.mjs';
import { TestEnvironment } from '../api/lib/environment.mjs';
import { acquireSuiteLock, assertServerDate, dropDatabase, resetDatabase } from '../api/lib/mysql.mjs';
import { Reporter } from '../api/lib/reporter.mjs';
import { ARTIFACTS, launchBrowser, Session } from './lib/session.mjs';
import { Site } from './lib/site.mjs';
import * as routes from './suites/routes.mjs';
import * as guards from './suites/guards.mjs';
import * as auth from './suites/auth.mjs';
import * as register from './suites/register.mjs';
import * as password from './suites/password.mjs';
import * as loan from './suites/loan.mjs';
import * as note from './suites/note.mjs';
import * as category from './suites/category.mjs';
import * as users from './suites/users.mjs';
import * as books from './suites/books.mjs';
import * as readers from './suites/readers.mjs';
import * as profile from './suites/profile.mjs';
import * as library from './suites/library.mjs';

// Các nhóm chạy song song trên cùng CSDL: mỗi nhóm chỉ sửa bản ghi của riêng nó.
const ALL_SUITES = {
  routes, guards, auth, register, password, loan, note, category, users,
  books, readers, profile, library,
};
const requested = process.argv.slice(2);
const unknown = requested.filter((key) => !Object.hasOwn(ALL_SUITES, key));
if (unknown.length > 0) {
  console.error(`Không có nhóm: ${unknown.join(', ')}. Chọn trong: ${Object.keys(ALL_SUITES).join(', ')}.`);
  process.exit(1);
}
const SUITES = requested.length > 0 ? requested.map((key) => ALL_SUITES[key]) : Object.values(ALL_SUITES);
const TIME_LIMIT_MS = 5 * 60_000;

const t = new Reporter();
const environment = new TestEnvironment();
const site = new Site();
let browser = null;
let suiteLock = null;
let ownsDatabase = false;
let cleanup = null;

/** Dữ liệu mẫu tính theo ngày hiện tại, nên không để lần chạy vắt qua nửa đêm (giờ Việt Nam). */
async function avoidMidnight() {
  const day = 24 * 3600_000;
  const untilMidnight = day - ((Date.now() + 7 * 3600_000) % day);
  if (untilMidnight < 3 * 60_000) {
    console.log(`Sắp nửa đêm, chờ ${Math.ceil(untilMidnight / 1000)} giây để ngày không đổi giữa chừng.`);
    await sleep(untilMidnight + 1_000);
  }
}

/** Giữ kết quả của một nhóm rồi ghi một lượt, để log của các nhóm chạy song song không xen nhau. */
class BufferedReporter {
  #calls = [];
  check = (...args) => void this.#calls.push(['check', args]);
  equal = (...args) => void this.#calls.push(['equal', args]);
  crash = (...args) => void this.#calls.push(['crash', args]);

  flush(name) {
    t.startSuite(name);
    for (const [method, args] of this.#calls) t[method](...args);
  }
}

async function runSuite(suite) {
  const buffer = new BufferedReporter();
  const sessions = [];
  const open = async () => {
    const session = await Session.open({ t: buffer, browser, site });
    sessions.push(session);
    return session;
  };
  try {
    await suite.run({ t: buffer, environment, site, open });
  } catch (error) {
    buffer.crash(error);
    for (const session of sessions) await session.screenshot(`dung-giua-chung-${suite.name}`);
  }
  if (cleanup) return; // đang bị ngắt: trình duyệt đã đóng nên kết quả không còn đúng
  for (const session of sessions) {
    await session.close().catch((error) => buffer.crash(error));
  }
  buffer.flush(suite.name);
}

async function main() {
  fs.rmSync(ARTIFACTS, { recursive: true, force: true });
  await avoidMidnight();
  assertServerDate();
  suiteLock = await acquireSuiteLock();
  ownsDatabase = true;
  const built = site.build();
  built.catch(() => {}); // lỗi được báo ở `await built`
  resetDatabase();
  await environment.start();
  browser = await launchBrowser();
  await built;
  await site.listen(environment.servers[0]);
  await Promise.all(SUITES.map(runSuite));
}

function cleanUp() {
  cleanup ??= (async () => {
    const steps = [
      () => browser?.close(),
      () => site.stop(),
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

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => abort(signal));
process.on('uncaughtException', (error) => abort(error.stack));
process.on('unhandledRejection', (error) => abort(error?.stack ?? error));
setTimeout(() => abort('quá thời gian cho phép'), TIME_LIMIT_MS).unref();

const startedAt = Date.now();
let startupError = null;
try {
  await main();
} catch (error) {
  startupError = error;
  if (!cleanup) console.error(`\nKhông chạy được bộ test: ${error.message}`);
}

const passed = !startupError && t.failures.length === 0 && t.passed > 0;
if (!passed && !cleanup) environment.printLogs();
const cleaned = await cleanUp();
t.summary();
console.log(`Thời gian: ${((Date.now() - startedAt) / 1000).toFixed(1)} giây`);
process.exitCode = passed && cleaned ? 0 : 1;
