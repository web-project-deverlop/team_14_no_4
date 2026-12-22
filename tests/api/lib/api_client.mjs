// Ảnh PNG 1x1 hợp lệ.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

export const ADMIN = { login: 'admin001', password: 'Admin@123' };
export const USER_PASSWORD = 'User@1234';

/** Một trình duyệt giả: giữ cookie phiên và CSRF token riêng. */
export class ApiClient {
  #baseUrl;
  #environment;
  #cookie = '';
  #csrf = '';

  constructor(environment, serverIndex = 0) {
    this.#environment = environment;
    this.#baseUrl = `${environment.servers[serverIndex]}/app/controller/`;
  }

  async request(method, path, body) {
    const headers = {};
    if (this.#cookie) headers.Cookie = this.#cookie;
    if (this.#csrf) headers['X-CSRF-Token'] = this.#csrf;
    const isForm = body instanceof FormData;
    if (body && !isForm) headers['Content-Type'] = 'application/json';

    const response = await fetch(this.#baseUrl + path, {
      method,
      headers,
      body: isForm ? body : body && JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
    for (const cookie of response.headers.getSetCookie()) this.#cookie = cookie.split(';')[0];

    const text = await response.text();
    try {
      return { ...JSON.parse(text), status: response.status };
    } catch {
      // Lỗi PHP có thể in HTML kèm mã 200, nên không để mã đó lọt qua kiểm tra nào.
      const message = `HTTP ${response.status}, không phải JSON: ${text.slice(0, 200)}`;
      return { status: 0, message };
    }
  }

  get = (path) => this.request('GET', path);
  post = (path, body) => this.request('POST', path, body);
  put = (path, body) => this.request('PUT', path, body);
  delete = (path) => this.request('DELETE', path);

  async refreshCsrf() {
    this.#csrf = (await this.get('auth.php?action=me')).data?.csrf_token ?? '';
  }

  async login(login, password) {
    await this.refreshCsrf();
    const response = await this.post('auth.php?action=login', { login, password });
    await this.refreshCsrf();
    return response;
  }

  /** Tải một ảnh hợp lệ lên và trả về tên file; báo lỗi nếu file không nằm trên đĩa. */
  async upload(target) {
    const form = new FormData();
    form.append('file', new Blob([PNG], { type: 'image/png' }), 'a.png');
    const response = await this.post(`upload.php?target=${target}`, form);
    const filename = response.data?.filename;
    if (!filename || !this.#environment.uploadExists(target, filename)) {
      throw new Error(`Tải ảnh ${target} thất bại: HTTP ${response.status} ${response.message}`);
    }
    return filename;
  }
}

export async function loginAs(environment, login, password, serverIndex = 0) {
  const client = new ApiClient(environment, serverIndex);
  const response = await client.login(login, password);
  if (response.status !== 200) {
    throw new Error(`Đăng nhập ${login} thất bại: HTTP ${response.status} ${response.message}`);
  }
  return client;
}

export const loginAdmin = (environment, serverIndex = 0) =>
  loginAs(environment, ADMIN.login, ADMIN.password, serverIndex);
