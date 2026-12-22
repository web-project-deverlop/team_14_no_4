export const API_BASE =
  import.meta.env.VITE_API_BASE || '/app/controller';

export const API_ORIGIN = API_BASE.replace(/\/app\/controller\/?$/, '');

export class ApiClientError extends Error {
  constructor(message, code = 500, errors = {}) {
    super(message || 'Yêu cầu thất bại.');
    this.name = 'ApiClientError';
    this.code = code;
    this.status = code;
    this.errors = errors && typeof errors === 'object' ? errors : {};
  }
}

function buildUrl(endpoint, query = null) {
  const base = API_BASE.replace(/\/+$/, '');
  const cleanEndpoint = String(endpoint || '').replace(/^\/+/, '');
  const rawUrl = /^https?:\/\//i.test(endpoint)
    ? endpoint
    : `${base}/${cleanEndpoint}`;

  if (!query || typeof query !== 'object') {
    return rawUrl;
  }

  const isAbsolute = /^https?:\/\//i.test(rawUrl);
  const url = isAbsolute
    ? new URL(rawUrl)
    : new URL(rawUrl, window.location.origin);
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== null && item !== undefined) {
          url.searchParams.append(key, String(item));
        }
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
  return isAbsolute ? url.toString() : `${url.pathname}${url.search}`;
}

async function parseResponse(res) {
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    throw new ApiClientError(
      'Phản hồi từ máy chủ không hợp lệ.',
      res.status || 500,
      {}
    );
  }

  if (!res.ok || !payload || payload.success !== true) {
    throw new ApiClientError(
      payload?.message || 'Yêu cầu thất bại.',
      payload?.code ?? res.status ?? 500,
      payload?.errors ?? {}
    );
  }

  return payload;
}

export async function apiRequest(
  endpoint,
  { method = 'GET', query = null, body = null, csrfToken = '' } = {}
) {
  const upperMethod = String(method || 'GET').toUpperCase();
  const headers = {
    Accept: 'application/json',
  };

  const hasBody = body !== null && body !== undefined;
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }

  if (
    csrfToken &&
    (upperMethod === 'POST' ||
      upperMethod === 'PUT' ||
      upperMethod === 'DELETE')
  ) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  let res;
  try {
    res = await fetch(buildUrl(endpoint, query), {
      method: upperMethod,
      credentials: 'include',
      headers,
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      'Không thể kết nối đến máy chủ API.',
      0,
      {}
    );
  }

  return parseResponse(res);
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_SIZE_MESSAGES = {
  avatar: 'Avatar không vượt quá 2MB.',
  cover: 'Ảnh bìa phải là jpg, jpeg, png và không quá 2MB.',
};

// Báo ngay thay vì tải cả tệp quá nặng lên rồi mới bị từ chối. API vẫn tự kiểm tra lại.
function assertImageSize(formData, target) {
  const message = IMAGE_SIZE_MESSAGES[target];
  for (const value of message ? formData.values() : []) {
    if (value instanceof File && value.size > MAX_IMAGE_BYTES) {
      throw new ApiClientError(message, 422, { [target]: message });
    }
  }
}

export async function apiUpload(endpoint, formData, csrfToken = '', query = null) {
  assertImageSize(formData, query?.target);

  const headers = {
    Accept: 'application/json',
  };

  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  let res;
  try {
    res = await fetch(buildUrl(endpoint, query), {
      method: 'POST',
      credentials: 'include',
      headers,
      body: formData,
    });
  } catch {
    throw new ApiClientError(
      'Không thể tải tệp lên máy chủ API.',
      0,
      {}
    );
  }

  return parseResponse(res);
}

export function buildAssetUrl(filename, folder = 'cover') {
  if (!filename) return '';
  if (/^(https?:\/\/|data:|blob:)/i.test(String(filename))) return String(filename);
  const clean = String(filename).trim();
  if (clean.startsWith('/')) return `${API_ORIGIN}${clean}`;
  return `${API_ORIGIN}/web/${folder}/${clean.replace(/^\/+/, '')}`;
}
