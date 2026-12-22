import { reactive } from 'vue';
import { apiRequest } from '../services/api';

let pendingFetchMe = null;

function applySessionData(store, data) {
  const csrf = data?.csrf_token ?? data?.csrfToken ?? '';
  if (csrf) {
    store.csrfToken = csrf;
  }

  const account = data?.account ?? data?.admin ?? data?.user ?? null;
  const role =
    data?.role ??
    account?.role ??
    (data?.admin ? 'admin' : data?.user ? 'user' : null);
  const authenticated = Boolean(
    data?.authenticated !== undefined ? data.authenticated : account && role
  );

  store.authenticated = authenticated;
  store.role = authenticated ? role : null;
  store.account = authenticated ? account : null;
  store.initialized = true;
}

function postLogout(store) {
  return apiRequest('auth.php', {
    method: 'POST',
    query: { action: 'logout' },
    csrfToken: store.csrfToken,
  });
}

// Ask the server directly: fetchMe() also clears the session on network errors,
// so it cannot prove that the session has ended. Throws when there is no answer.
async function isSessionEnded(store) {
  const res = await apiRequest('auth.php', {
    method: 'GET',
    query: { action: 'me' },
  });
  if (res.data?.authenticated === false) {
    return true;
  }
  applySessionData(store, res.data);
  return false;
}

export const authStore = reactive({
  initialized: false,
  authenticated: false,
  role: null,
  account: null,
  csrfToken: '',
  loading: false,

  clearSession() {
    this.authenticated = false;
    this.role = null;
    this.account = null;
    this.csrfToken = '';
    this.initialized = true;
  },

  async fetchMe(force = false) {
    if (!force && this.initialized) {
      return this;
    }
    if (pendingFetchMe) {
      return pendingFetchMe;
    }

    this.loading = true;
    pendingFetchMe = apiRequest('auth.php', {
      method: 'GET',
      query: { action: 'me' },
    })
      .then((res) => {
        applySessionData(this, res.data);
        return this;
      })
      .catch(() => {
        this.clearSession();
        return this;
      })
      .finally(() => {
        this.loading = false;
        pendingFetchMe = null;
      });

    return pendingFetchMe;
  },

  async login(login, password) {
    this.loading = true;
    try {
      const res = await apiRequest('auth.php', {
        method: 'POST',
        query: { action: 'login' },
        body: { login, password },
        csrfToken: this.csrfToken,
      });
      applySessionData(this, res.data);
      if (!this.csrfToken) {
        await this.fetchMe(true);
      }
      return res.data;
    } finally {
      this.loading = false;
    }
  },

  // Clears the local session only when the server session is known to be over;
  // otherwise throws and keeps the user signed in.
  async logout() {
    this.loading = true;
    try {
      try {
        await postLogout(this);
      } catch (err) {
        if (err?.status !== 401 && !(await isSessionEnded(this))) {
          if (err?.status !== 403) throw err;
          // Stale CSRF token: isSessionEnded() has refreshed it, retry once.
          await postLogout(this);
        }
      }
      this.clearSession();
    } finally {
      this.loading = false;
    }
  },
});

export default authStore;
