import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { ADMIN, USER_PASSWORD } from '../../api/lib/api_client.mjs';
import { sleep } from '../../api/lib/config.mjs';

export const ARTIFACTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../artifacts');
export const READER = { login: 'sv001@example.com', password: USER_PASSWORD, name: 'Nguyễn Văn A' };
export { ADMIN, USER_PASSWORD };

const TIMEOUT_MS = 10_000;
let screenshots = 0;

/** Mở trình duyệt có sẵn trên máy. Không đặt BROWSER_CHANNEL thì thử Chrome rồi tới Edge. */
export async function launchBrowser() {
  const wanted = process.env.BROWSER_CHANNEL;
  const channels = wanted ? [wanted] : ['chrome', 'msedge'];
  const errors = [];
  for (const channel of channels) {
    try {
      const browser = await chromium.launch({
        channel,
        // run.mjs tự dọn dẹp khi bị ngắt; Playwright mặc định sẽ thoát ngay.
        handleSIGINT: false,
        handleSIGTERM: false,
        handleSIGHUP: false,
      });
      console.log(`Trình duyệt: ${channel} ${browser.version()}`);
      return browser;
    } catch (error) {
      errors.push(`${channel}: ${error.message.split('\n')[0]}`);
    }
  }
  throw new Error(`Không mở được trình duyệt (đặt BROWSER_CHANNEL=chrome hoặc msedge). ${errors.join(' | ')}`);
}

/**
 * Một trình duyệt sạch (cookie riêng) cho một vai. Các hàm kiểm tra tự chờ tới khi đạt
 * hoặc hết giờ, ghi kết quả vào Reporter và chụp màn hình khi hỏng.
 */
export class Session {
  #t;
  #baseUrl;
  #context;
  #issues = [];
  #allowed = [];
  #pending = new Set();

  static async open({ t, browser, site }) {
    const session = new Session();
    session.#t = t;
    session.#baseUrl = site.url;
    session.#context = await browser.newContext({
      baseURL: site.url,
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
      viewport: { width: 1280, height: 900 },
    });
    session.#context.setDefaultTimeout(TIMEOUT_MS);
    session.page = await session.#context.newPage();
    session.#watch(session.page);
    return session;
  }

  #watch(page) {
    page.on('pageerror', (error) => this.#issues.push(`lỗi trang: ${error.message}`));
    page.on('crash', () => this.#issues.push('trang bị sập'));
    page.on('dialog', (dialog) => {
      this.#issues.push(`hộp thoại lạ của trình duyệt: ${dialog.message()}`);
      dialog.dismiss().catch(() => {});
    });
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      // HTTP 4xx, 5xx được xét ở sự kiện response bên dưới, nơi biết rõ request nào.
      if (/^Failed to load resource: the server responded with a status of/.test(message.text())) return;
      this.#issues.push(`console: ${message.text()}`);
    });
    page.on('response', (response) => {
      const status = response.status();
      if (status < 400) return;
      const { pathname, search } = new URL(response.url());
      const index = this.#allowed.indexOf(status);
      if (status < 500 && index >= 0) this.#allowed.splice(index, 1);
      else this.#issues.push(`HTTP ${status} ${response.request().method()} ${pathname}${search}`);
    });
    page.on('request', (request) => this.#pending.add(request));
    page.on('requestfinished', (request) => this.#pending.delete(request));
    page.on('requestfailed', (request) => this.#pending.delete(request));
  }

  /** Báo trước đúng một response HTTP 4xx mà bước tiếp theo cố ý gây ra. */
  expectHttp(status) {
    this.#allowed.push(status);
  }

  // ---- Kiểm tra ----

  async check(name, assertion) {
    let failure = null;
    try {
      await assertion();
    } catch (error) {
      failure = error;
    }
    if (failure) {
      const image = await this.screenshot(name);
      this.#t.check(name, false, { lỗi: failure.message.split('\nCall log')[0], trang: this.page.url(), ảnh: image });
    } else {
      this.#t.check(name, true);
    }
  }

  see(name, locator) {
    return this.check(name, () => locator.waitFor());
  }

  /** Chỉ dùng sau khi đã thấy trạng thái mới, vì phần tử chưa kịp hiện cũng tính là không có. */
  gone(name, locator) {
    return this.check(name, () => locator.waitFor({ state: 'hidden' }));
  }

  /** Chờ tới khi `read()` trả về đúng giá trị mong đợi. */
  equal(name, read, expected) {
    return this.check(name, async () => {
      const deadline = Date.now() + TIMEOUT_MS;
      let actual;
      for (;;) {
        actual = await read();
        if (actual === expected) return;
        if (Date.now() > deadline) break;
        await sleep(50);
      }
      throw new Error(`nhận ${JSON.stringify(actual)}, mong đợi ${JSON.stringify(expected)}`);
    });
  }

  at(name, pathname) {
    return this.equal(name, () => new URL(this.page.url()).pathname, pathname);
  }

  /** Không có lỗi trang, lỗi console hay HTTP lỗi ngoài dự kiến kể từ lần gọi trước. */
  async clean(name) {
    await this.equal(name, async () => {
      if (this.#issues.length > 0) return this.#issues.join(' | ');
      if (this.#pending.size > 0) return `còn ${this.#pending.size} request chưa xong`;
      return this.#allowed.length > 0 ? `không thấy HTTP ${this.#allowed.join(', ')} như dự kiến` : 'sạch';
    }, 'sạch');
    this.#issues = [];
    this.#allowed = [];
  }

  async screenshot(name) {
    try {
      fs.mkdirSync(ARTIFACTS, { recursive: true });
      const slug = name
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/đ/gi, 'd')
        .replace(/[^a-z0-9]+/gi, '-')
        .slice(0, 60);
      const file = path.join(ARTIFACTS, `${String(++screenshots).padStart(2, '0')}-${slug}.png`);
      await this.page.screenshot({ path: file, fullPage: true });
      return path.basename(file);
    } catch (error) {
      return `không chụp được: ${error.message.split('\n')[0]}`;
    }
  }

  // ---- Thao tác thường dùng ----

  goto(pathname) {
    return this.page.goto(pathname);
  }

  heading(text) {
    return this.page.getByRole('heading', { name: text, exact: true });
  }

  button(text, scope = this.page) {
    return scope.getByRole('button', { name: text, exact: true });
  }

  link(text, scope = this.page) {
    return scope.getByRole('link', { name: text, exact: true });
  }

  field(label) {
    return this.page.getByLabel(label, { exact: true });
  }

  dialog() {
    return this.page.getByRole('dialog');
  }

  row(text) {
    return this.page.locator('table.lst tbody tr').filter({ hasText: text });
  }

  message(text) {
    return this.page.getByRole('status').filter({ hasText: text });
  }

  error(text) {
    return this.page.getByRole('alert').filter({ hasText: text });
  }

  async submitLogin(login, password) {
    await this.field('Người dùng').fill(login);
    await this.field('Mật khẩu').fill(password);
    await this.button('Đăng nhập').click();
  }

  /** Đăng nhập để chuẩn bị cho nhóm khác; lỗi ở đây làm dừng cả nhóm. */
  async loginAs({ login, password }) {
    await this.goto('/login');
    await this.submitLogin(login, password);
    await this.page.waitForURL(/\/(admin|user)$/);
  }

  async search(label, value) {
    await this.field(label).fill(value);
    await this.button('Tìm kiếm').click();
  }

  async close() {
    await this.#context.close();
  }
}
