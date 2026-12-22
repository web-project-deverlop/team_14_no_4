import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../../api/lib/config.mjs';

const FRONTEND = path.join(ROOT, 'final-frontend');
// handle_cors() chỉ nhận origin này, còn trang test chạy ở một cổng trống bất kỳ.
const ALLOWED_ORIGIN = 'http://localhost:5173';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/** Bản build của frontend trong thư mục tạm, cùng máy chủ web phục vụ nó và chuyển tiếp API. */
export class Site {
  url = '';
  #dir = null;
  #builder = null;
  #server = null;

  async build() {
    this.#dir = fs.mkdtempSync(path.join(os.tmpdir(), 'final-ui-test-'));
    const vite = path.join(FRONTEND, 'node_modules/vite/bin/vite.js');
    if (!fs.existsSync(vite)) throw new Error('Chưa cài thư viện frontend: chạy npm ci trong final-frontend.');

    const args = [vite, 'build', '--outDir', this.#dir, '--emptyOutDir', '--logLevel', 'warn'];
    const child = spawn(process.execPath, args, {
      cwd: FRONTEND,
      env: { ...process.env, VITE_API_BASE: '/app/controller' }, // ưu tiên hơn .env cá nhân
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    const exited = new Promise((resolve, reject) => {
      child.on('error', reject);
      child.on('close', resolve);
    });
    this.#builder = { child, exited };
    const code = await exited;
    this.#builder = null;
    if (code !== 0) throw new Error(`Build frontend lỗi (mã ${code}):\n${output}`);
  }

  async listen(apiUrl) {
    this.#server = http.createServer((request, response) => {
      if (/^\/(app|web)\//.test(request.url)) forward(apiUrl, request, response);
      else this.#serveFile(request, response);
    });
    await new Promise((resolve, reject) => {
      this.#server.on('error', reject);
      this.#server.listen(0, '127.0.0.1', resolve);
    });
    this.url = `http://127.0.0.1:${this.#server.address().port}`;
  }

  #serveFile(request, response) {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = path.join(this.#dir, path.normalize(pathname));
    const exists = file.startsWith(this.#dir + path.sep) && fs.statSync(file, { throwIfNoEntry: false })?.isFile();
    if (!exists && pathname.startsWith('/assets/')) {
      response.writeHead(404).end();
      return;
    }
    // Đường dẫn không phải tệp là route của Vue Router.
    const target = exists ? file : path.join(this.#dir, 'index.html');
    response.writeHead(200, { 'Content-Type': MIME[path.extname(target)] ?? 'application/octet-stream' });
    response.end(fs.readFileSync(target));
  }

  async stop() {
    if (this.#builder) {
      this.#builder.child.kill();
      await this.#builder.exited.catch(() => {});
    }
    if (this.#server) {
      const closed = new Promise((resolve) => this.#server.close(resolve));
      this.#server.closeAllConnections();
      await closed;
      this.#server = null;
    }
    if (this.#dir) {
      fs.rmSync(this.#dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
      this.#dir = null;
    }
  }
}

function forward(apiUrl, request, response) {
  const headers = { ...request.headers, host: new URL(apiUrl).host, connection: 'close' };
  if (headers.origin) headers.origin = ALLOWED_ORIGIN;
  const upstream = http.request(
    apiUrl + request.url,
    { method: request.method, headers, agent: false },
    (answer) => {
      response.writeHead(answer.statusCode, answer.headers);
      answer.pipe(response);
    },
  );
  upstream.on('error', (error) => {
    if (!response.headersSent) response.writeHead(502);
    response.end(`Không gọi được API: ${error.message}`);
  });
  response.on('close', () => upstream.destroy());
  request.pipe(upstream);
}
