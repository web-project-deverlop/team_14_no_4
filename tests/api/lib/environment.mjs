import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { config, REAL_DB, REAL_DB_REFERENCE, ROOT, sleep, TEST_DB } from './config.mjs';
import { startSmtpSink } from './smtp_sink.mjs';

const PROBE_FILE = '_test_probe.php';
const REQUIRED_EXTENSIONS = ['pdo_mysql', 'fileinfo', 'mbstring'];

/** Bản sao tạm của final-api cùng các tiến trình phục vụ nó. */
export class TestEnvironment {
  servers = [];
  #tempDir = null;
  #smtp = null;
  #children = [];
  #token = randomUUID();

  get apiDir() {
    return path.join(this.#tempDir, 'final-api');
  }

  /** Các thư đã gửi tới một địa chỉ, cũ trước mới sau. */
  mailsTo(email) {
    return this.#smtp.messages.filter((message) => message.to === email);
  }

  uploadExists(target, filename) {
    return fs.existsSync(path.join(this.apiDir, 'web', target, filename));
  }

  async start() {
    this.#tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'final-api-test-'));
    fs.mkdirSync(path.join(this.#tempDir, 'sessions'));
    await this.#copyApi();
    this.#smtp = await startSmtpSink();
    // Hai máy chủ, vì mỗi máy chủ PHP có sẵn chỉ xử lý một request tại một thời điểm.
    this.servers.push(await this.#startPhp('php-1'), await this.#startPhp('php-2'));
  }

  async #copyApi() {
    const source = path.join(ROOT, 'final-api');
    await fs.promises.cp(source, this.apiDir, {
      recursive: true,
      dereference: true,
      filter: (file) => {
        const relative = path.relative(source, file).replaceAll('\\', '/');
        if (relative.endsWith('mail_config.local.php')) return false; // không dùng SMTP thật
        if (/^batch\/log\/.*\.log$/.test(relative)) return false; // nhật ký của lần chạy thật
        return !/^web\/(avatar|cover)\/(?!\.gitkeep$)/.test(relative); // không cần ảnh đã tải lên
      },
    });

    const dbFile = path.join(this.apiDir, 'app/common/db.php');
    fs.writeFileSync(dbFile, patchDbConfig(fs.readFileSync(dbFile, 'utf8')));
    assertNoRealDatabase(this.apiDir);

    fs.writeFileSync(
      path.join(this.apiDir, PROBE_FILE),
      `<?php
require __DIR__ . '/app/common/db.php';
header('Content-Type: application/json');
$missing = array_values(array_filter(
    ${phpValue(REQUIRED_EXTENSIONS)},
    static fn (string $name): bool => !extension_loaded($name)
));
echo json_encode([
    'token' => ${phpValue(this.#token)},
    'missing' => $missing,
    'database' => $missing === [] ? db()->query('SELECT DATABASE()')->fetchColumn() : null,
]);
`,
    );
  }

  async #startPhp(name) {
    const port = await freePort();
    const logFile = path.join(this.#tempDir, `${name}.log`);
    const log = fs.openSync(logFile, 'a');
    const settings = {
      error_log: path.join(this.#tempDir, `${name}-error.log`),
      'session.save_path': path.join(this.#tempDir, 'sessions'),
      // Như php.ini của XAMPP và php.ini mẫu; PHP trên CI chạy không có php.ini.
      output_buffering: '4096',
      post_max_size: '8M',
    };
    const args = Object.entries(settings).flatMap(([key, value]) => ['-d', `${key}="${value}"`]);
    const child = spawn(config.phpBin, [...args, '-S', `127.0.0.1:${port}`, '-t', this.apiDir], {
      cwd: this.apiDir,
      env: this.#phpEnv(),
      stdio: ['ignore', log, log],
      windowsHide: true,
    });
    fs.closeSync(log);

    const state = { error: null };
    const exited = new Promise((resolve) => {
      child.on('exit', (code, signal) => {
        state.error ??= new Error(`${name} đã thoát (mã ${code ?? signal}).`);
        resolve();
      });
      child.on('error', (error) => {
        state.error = new Error(`Không chạy được "${config.phpBin}": ${error.message}`);
        resolve();
      });
    });
    this.#children.push({ child, exited });

    const url = `http://127.0.0.1:${port}`;
    await this.#waitUntilReady(name, url, state);
    return url;
  }

  /** Chạy một script trong final-api bằng PHP dòng lệnh. */
  runPhp(script) {
    return new Promise((resolve, reject) => {
      const child = spawn(config.phpBin, [path.join(this.apiDir, script)], {
        cwd: this.#tempDir, // như cron: không chạy từ thư mục của script
        env: this.#phpEnv(),
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      let output = '';
      child.stdout.on('data', (chunk) => (output += chunk));
      child.stderr.on('data', (chunk) => (output += chunk));
      child.on('error', reject);
      child.on('close', (code) => resolve({ code, output }));
    });
  }

  #phpEnv() {
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([key]) => !/^(MAIL_|APP_FRONTEND_URL$|PHP_CLI_SERVER_WORKERS$|TEST_DB_PASSWORD$)/i.test(key),
      ),
    );
    return {
      ...env,
      MAIL_SMTP_HOST: '127.0.0.1',
      MAIL_SMTP_PORT: String(this.#smtp.port),
      MAIL_SMTP_ENCRYPTION: 'none',
      MAIL_FROM_EMAIL: 'lib@example.test',
    };
  }

  async #waitUntilReady(name, url, state) {
    const deadline = Date.now() + 20_000;
    let lastError = '';
    while (Date.now() < deadline) {
      if (state.error) throw state.error;
      let probe = null;
      try {
        const response = await fetch(`${url}/${PROBE_FILE}`, { signal: AbortSignal.timeout(5_000) });
        const text = await response.text();
        try {
          probe = JSON.parse(text);
        } catch {
          lastError = `HTTP ${response.status}: ${text.slice(0, 500)}`;
        }
      } catch (error) {
        lastError = error.message;
      }
      if (probe) {
        if (probe.token !== this.#token) throw new Error(`${name}: cổng bị chương trình khác chiếm.`);
        if (probe.missing.length > 0) {
          throw new Error(`PHP thiếu extension: ${probe.missing.join(', ')}.`);
        }
        if (probe.database !== TEST_DB) {
          throw new Error(`${name} nối tới CSDL "${probe.database}" thay vì ${TEST_DB}.`);
        }
        return;
      }
      await sleep(100);
    }
    throw new Error(`${name} không sẵn sàng sau 20 giây. ${lastError}`);
  }

  printLogs() {
    if (!this.#tempDir || !fs.existsSync(this.#tempDir)) return;
    for (const file of fs.readdirSync(this.#tempDir).filter((name) => name.endsWith('.log'))) {
      const lines = fs
        .readFileSync(path.join(this.#tempDir, file), 'utf8')
        .split(/\r?\n/)
        .filter((line) => line !== '' && !/ (Accepted|Closing)$/.test(line));
      console.error(`\n--- ${file} (tối đa 200 dòng cuối) ---`);
      console.error(lines.slice(-200).join('\n') || '(trống)');
    }
  }

  async stop() {
    for (const { child, exited } of this.#children) {
      child.kill();
      const timer = setTimeout(() => child.kill('SIGKILL'), 3_000);
      await exited;
      clearTimeout(timer);
    }
    this.#children = [];
    await this.#smtp?.close();
    this.#smtp = null;
    if (this.#tempDir) {
      fs.rmSync(this.#tempDir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
      this.#tempDir = null;
    }
  }
}

/** Biểu diễn chuỗi hoặc mảng chuỗi thành hằng PHP. */
function phpValue(value) {
  if (Array.isArray(value)) return `[${value.map(phpValue).join(', ')}]`;
  return `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}

function patchDbConfig(source) {
  const values = {
    host: phpValue(config.host),
    port: String(config.port),
    name: phpValue(TEST_DB),
    username: phpValue(config.user),
    password: phpValue(config.password),
  };
  let patched = source;
  for (const [key, value] of Object.entries(values)) {
    const pattern = new RegExp(`(^\\s*'${key}'\\s*=>\\s*)(?:'(?:[^'\\\\]|\\\\.)*'|\\d+)(\\s*,)`, 'gm');
    const count = [...patched.matchAll(pattern)].length;
    if (count !== 1) {
      throw new Error(`db.php: cần đúng 1 dòng cấu hình '${key}', tìm thấy ${count}.`);
    }
    patched = patched.replace(pattern, (_, before, after) => before + value + after);
  }
  return patched;
}

function assertNoRealDatabase(directory) {
  for (const file of fs.readdirSync(directory, { recursive: true })) {
    if (!file.endsWith('.php')) continue;
    const source = fs.readFileSync(path.join(directory, file), 'utf8');
    if (REAL_DB_REFERENCE.test(source)) {
      throw new Error(`${file} vẫn nhắc tới ${REAL_DB}, dừng để bảo vệ CSDL thật.`);
    }
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}
