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

  async logout() {
    this.loading = true;
    try {
      await apiRequest('auth.php', {
        method: 'POST',
        query: { action: 'logout' },
        csrfToken: this.csrfToken,
      });
    } catch {
      // Ignore network/session-expired errors during logout
    } finally {
      this.clearSession();
      this.loading = false;
    }
  },
});

export default authStore;
