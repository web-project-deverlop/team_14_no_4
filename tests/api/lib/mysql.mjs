import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { config, REAL_DB, REAL_DB_REFERENCE, ROOT, sleep, TEST_DB, TIME_ZONE } from './config.mjs';

// Chỉ dùng tham số mà cả client MySQL 8 lẫn MariaDB đều hiểu.
const CLIENT_ARGS = [
  '--no-defaults', // phải đứng đầu; bỏ qua my.cnf cá nhân
  '--protocol=TCP',
  `--host=${config.host}`,
  `--port=${config.port}`,
  `--user=${config.user}`,
  '--default-character-set=utf8mb4',
  '--batch',
  '--skip-column-names',
];

// Client MySQL 8 xin collation mà MariaDB không có, khi đó máy chủ âm thầm dùng
// latin1; SET NAMES bảo đảm tiếng Việt luôn đúng.
const SESSION_SETUP = `SET NAMES utf8mb4;\nSET time_zone = '${TIME_ZONE}';\n`;

function clientEnv() {
  // Mật khẩu đi qua biến môi trường để không lộ trong danh sách tiến trình.
  const env = { ...process.env };
  delete env.MYSQL_PWD;
  if (config.password !== '') env.MYSQL_PWD = config.password;
  return env;
}

/** Chạy SQL qua stdin (giữ nguyên UTF-8 trên Windows) và trả về stdout. */
function runClient(input, { database, setup = SESSION_SETUP } = {}) {
  const result = spawnSync(config.mysqlBin, database ? [...CLIENT_ARGS, database] : CLIENT_ARGS, {
    input: setup + input,
    env: clientEnv(),
    encoding: 'utf8',
    timeout: 60_000,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error) {
    throw new Error(`Không chạy được "${config.mysqlBin}": ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`mysql lỗi (mã ${result.status}): ${result.stderr.trim()}`);
  }
  return result.stdout.replaceAll('\r\n', '\n').trimEnd();
}

/** Chạy câu lệnh trên CSDL test, trả về mảng dòng, mỗi dòng là mảng cột (chuỗi). */
export function rows(query) {
  const output = runClient(`${query};\n`, { database: TEST_DB });
  return output === '' ? [] : output.split('\n').map((line) => line.split('\t'));
}

/** Giá trị đầu tiên của kết quả (chuỗi rỗng nếu không có dòng nào). */
export const scalar = (query) => rows(query)[0]?.[0] ?? '';

export const number = (query) => Number(scalar(query) || NaN);

export function quote(value) {
  return `'${String(value).replaceAll('\\', '\\\\').replaceAll("'", "''")}'`;
}

/** Ngày hôm nay lệch `days` ngày, dạng YYYY-MM-DD, theo giờ Việt Nam. */
export const dateFromToday = (days = 0) => scalar(`SELECT CURDATE() + INTERVAL ${days} DAY`);

/** Dừng sớm nếu máy chủ CSDL (múi giờ mặc định của nó) đang ở ngày khác với Việt Nam. */
export function assertServerDate() {
  const [serverDate, zone] = runClient('SELECT CURDATE(), @@global.time_zone;\n', { setup: '' }).split('\t');
  const vietnamDate = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  if (serverDate !== vietnamDate) {
    throw new Error(
      `Ngày của máy chủ CSDL là ${serverDate} (time_zone = ${zone}), còn ngày ở Việt Nam là ` +
        `${vietnamDate}. Hãy đặt múi giờ máy chủ: SET GLOBAL time_zone = '${TIME_ZONE}'.`,
    );
  }
}

const STRING_OR_COMMENT =
  /'(?:[^'\\]|\\.|'')*'|"(?:[^"\\]|\\.|"")*"|--[^\n]*|#[^\n]*|\/\*(?!!)[\s\S]*?\*\//g;

/**
 * Đổi tên CSDL trong nội dung file SQL và dừng ngay nếu câu lệnh nào vẫn có thể
 * chạm vào CSDL khác ngoài TEST_DB.
 */
export function retargetSql(source, label) {
  const sql = source.replace(new RegExp(`\\b${REAL_DB}\\b`, 'gi'), TEST_DB);

  const isString = (token) => token[0] === "'" || token[0] === '"';
  const executable = sql.replace(STRING_OR_COMMENT, (token) => (isString(token) ? token : ' '));
  if (REAL_DB_REFERENCE.test(executable)) {
    throw new Error(`${label}: vẫn còn tham chiếu tới ${REAL_DB}, dừng để bảo vệ CSDL thật.`);
  }

  const statements = executable.replace(STRING_OR_COMMENT, "''");
  const uses = [...statements.matchAll(/(?:^|;)\s*USE\s+`?([^\s;`]+)/gi)];
  const databases = [
    ...statements.matchAll(
      /\b(?:CREATE|DROP|ALTER)\s+(?:DATABASE|SCHEMA)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?`?([^\s;`]+)/gi,
    ),
  ];
  const foreign = [...uses, ...databases].find((match) => match[1] !== TEST_DB);
  if (uses.length === 0 || foreign) {
    throw new Error(`${label}: phải có "USE ${TEST_DB}" và không được trỏ tới CSDL khác.`);
  }
  return sql;
}

function loadSqlFile(name) {
  const source = fs.readFileSync(path.join(ROOT, 'sql', name), 'utf8');
  return retargetSql(source.replace(/^\uFEFF/, ''), `sql/${name}`);
}

export const loadSeed = () => runClient(loadSqlFile('seed.sql'));

export function dropDatabase() {
  runClient(`DROP DATABASE IF EXISTS ${TEST_DB};\n`);
}

export function resetDatabase() {
  // Đọc và kiểm tra cả hai file trước khi xóa bất cứ thứ gì.
  const schema = loadSqlFile('schema.sql');
  const seed = loadSqlFile('seed.sql');
  dropDatabase();
  runClient(schema);
  runClient(seed);
}

/** Chặn hai lần chạy cùng lúc trên một máy chủ, vì chúng dùng chung CSDL test. */
export async function acquireSuiteLock() {
  const session = new MysqlSession();
  const acquired = await session.run(`SELECT GET_LOCK('${TEST_DB}_suite', 0)`);
  if (acquired !== '1') {
    await session.close();
    throw new Error(`Một lần chạy khác đang dùng ${TEST_DB} trên ${config.host}:${config.port}.`);
  }
  return session;
}

/** Một phiên mysql giữ mở, để giữ khóa hoặc transaction qua nhiều bước. */
export class MysqlSession {
  #child;
  #stdout = '';
  #stderr = '';
  #closed = false;
  #exited;
  #counter = 0;

  constructor(database) {
    const args = [...CLIENT_ARGS, '--unbuffered', ...(database ? [database] : [])];
    this.#child = spawn(config.mysqlBin, args, { env: clientEnv(), windowsHide: true });
    this.#child.stdout.setEncoding('utf8').on('data', (text) => (this.#stdout += text));
    this.#child.stderr.setEncoding('utf8').on('data', (text) => (this.#stderr += text));
    this.#child.stdin.on('error', () => {});
    this.#exited = new Promise((resolve) => {
      const finish = () => {
        this.#closed = true;
        resolve();
      };
      this.#child.on('close', finish);
      this.#child.on('error', (error) => {
        this.#stderr += error.message;
        finish();
      });
    });
    this.#child.stdin.write(SESSION_SETUP);
  }

  /** Gửi câu lệnh và chờ đến khi máy chủ thực hiện xong, trả về các dòng kết quả. */
  async run(statements) {
    const marker = `__done_${++this.#counter}__`;
    const start = this.#stdout.length;
    this.#child.stdin.write(`${statements};\nSELECT '${marker}';\n`);
    const deadline = Date.now() + 20_000;
    for (;;) {
      const output = this.#stdout.slice(start).replaceAll('\r\n', '\n');
      const end = output.indexOf(`${marker}\n`);
      if (end >= 0) return output.slice(0, end).trimEnd();
      if (this.#closed) throw new Error(`Phiên mysql đã thoát: ${this.#stderr.trim()}`);
      if (Date.now() > deadline) throw new Error('Phiên mysql không phản hồi sau 20 giây.');
      await sleep(10);
    }
  }

  /** Đóng phiên; transaction chưa commit sẽ tự rollback. */
  async close() {
    this.#child.stdin.end();
    const timer = setTimeout(() => this.#child.kill('SIGKILL'), 3_000);
    await this.#exited;
    clearTimeout(timer);
  }
}

/**
 * Tạo tranh chấp một cách xác định, không dựa vào sleep cố định:
 * giữ khóa bằng `lockSql`, gửi request, chờ đến khi máy chủ báo đủ `waiters`
 * transaction đang đợi khóa, rồi mới chạy `beforeCommit` và commit.
 */
export async function raceAgainstLock({ lockSql, beforeCommit, requests, waiters = 1 }) {
  const session = new MysqlSession(TEST_DB);
  let settled = false;
  let pending = Promise.resolve([]);
  try {
    await session.run(`START TRANSACTION; ${lockSql}`);
    pending = Promise.all(requests.map((send) => send()));
    const markSettled = () => (settled = true);
    pending.then(markSettled, markSettled);

    const deadline = Date.now() + 15_000;
    // Nếu ứng dụng không hề chờ khóa thì request tự xong; assertion phía sau sẽ phán xét.
    while (!settled && countLockWaits() < waiters) {
      if (Date.now() > deadline) throw new Error('Request không chờ khóa như mong đợi sau 15 giây.');
      // InnoDB chỉ làm mới INNODB_TRX khi bảng này không bị đọc trong 0,1 giây;
      // hỏi dồn dập hơn thì luôn nhận dữ liệu cũ.
      await sleep(250);
    }
    await session.run(beforeCommit ? `${beforeCommit}; COMMIT` : 'COMMIT');
    return await pending;
  } finally {
    await session.close();
    await pending.catch(() => {});
  }
}

function countLockWaits() {
  return number(`
    SELECT COUNT(*)
    FROM information_schema.innodb_trx t
    JOIN information_schema.processlist p ON p.id = t.trx_mysql_thread_id
    WHERE t.trx_state = 'LOCK WAIT' AND p.db = '${TEST_DB}'`);
}
