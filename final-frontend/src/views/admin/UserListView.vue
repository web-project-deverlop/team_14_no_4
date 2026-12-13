<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>NGƯỜI DÙNG &gt; TÌM KIẾM</h3>
        <div class="page-head-actions">
          <router-link to="/admin" class="btn">Trang chủ</router-link>
          <router-link to="/admin/users/create" class="btn pri">+ Thêm mới</router-link>
        </div>
      </div>

      <form class="search-form" novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="user-filter-type">Phân loại</label>
          <div class="ctl">
            <select
              id="user-filter-type"
              v-model="filters.type"
              name="type"
              :disabled="loading"
            >
              <option value="">Tất cả</option>
              <option value="1">Giáo viên</option>
              <option value="2">Sinh viên</option>
            </select>
          </div>
        </div>

        <div class="fr">
          <label for="user-filter-status">Trạng thái</label>
          <div class="ctl">
            <select
              id="user-filter-status"
              v-model="filters.status"
              name="status"
              :disabled="loading"
            >
              <option value="">Tất cả</option>
              <option value="0">Chưa kích hoạt</option>
              <option value="1">Hoạt động</option>
              <option value="2">Bị khóa</option>
            </select>
          </div>
        </div>

        <div class="fr">
          <label for="user-filter-keyword">Từ khóa</label>
          <div class="ctl">
            <input
              id="user-filter-keyword"
              v-model="filters.q"
              type="text"
              name="q"
              placeholder="Nhập mã, họ tên hoặc email..."
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label for="user-filter-reset">Yêu cầu reset</label>
          <div class="ctl">
            <div class="ctl-row">
              <label class="checkbox-inline" for="user-filter-reset">
                <input
                  id="user-filter-reset"
                  v-model="filters.reset_requested"
                  type="checkbox"
                  name="reset_requested"
                  :disabled="loading"
                />
                <span>Chỉ hiển thị người dùng yêu cầu cấp lại mật khẩu</span>
              </label>
            </div>
          </div>
        </div>

        <div class="btns">
          <button type="submit" class="btn pri" :disabled="loading">
            {{ loading ? 'Đang tìm...' : 'Tìm kiếm' }}
          </button>
        </div>
      </form>

      <div v-if="errorMessage" class="alert alert-error alert-dismissible" role="alert">
        <span>{{ errorMessage }}</span>
        <button
          type="button"
          class="alert-close"
          aria-label="Đóng thông báo lỗi"
          @click="errorMessage = ''"
        >
          ×
        </button>
      </div>

      <div v-if="successMessage" class="alert alert-success alert-dismissible" role="status">
        <span>{{ successMessage }}</span>
        <button
          type="button"
          class="alert-close"
          aria-label="Đóng thông báo thành công"
          @click="successMessage = ''"
        >
          ×
        </button>
      </div>

      <p class="count">Số người dùng tìm thấy: {{ pagination.total }}</p>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>STT</th>
              <th>Avatar</th>
              <th>Mã</th>
              <th>Tên người dùng</th>
              <th>Email</th>
              <th>Phân loại</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && items.length === 0">
              <td colspan="8" class="empty-cell">Đang tải danh sách người dùng...</td>
            </tr>
            <tr v-else-if="!loading && items.length === 0">
              <td colspan="8" class="empty-cell">Không tìm thấy người dùng nào.</td>
            </tr>
            <tr v-for="(item, idx) in items" v-else :key="item.id">
              <td>{{ (pagination.page - 1) * pagination.per_page + idx + 1 }}</td>
              <td>
                <button
                  v-if="getAvatarSrc(item)"
                  type="button"
                  class="avatar-thumb-btn"
                  :title="`Xem ảnh đại diện của ${item.name || item.email}`"
                  @click="openLightbox(item)"
                >
                  <img
                    :src="getAvatarSrc(item)"
                    :alt="item.name || item.email"
                    class="avatar-thumb-img"
                    @error="markAvatarBroken(item.id)"
                  />
                </button>
                <span v-else class="av" aria-hidden="true">
                  <svg viewBox="0 0 40 40">
                    <rect width="40" height="40" fill="#C9CED6" />
                    <circle cx="20" cy="15.5" r="7.5" fill="#fff" fill-opacity="0.85" />
                    <path
                      d="M5 40c1.2-9 7.6-13.5 15-13.5S33.8 31 35 40z"
                      fill="#fff"
                      fill-opacity="0.85"
                    />
                  </svg>
                </span>
              </td>
              <td>{{ item.user_code || '(chưa cấp)' }}</td>
              <td>{{ item.name }}</td>
              <td>{{ item.email }}</td>
              <td>{{ formatUserType(item.type) }}</td>
              <td>
                <span class="tg" :class="statusBadgeClass(item.status)">
                  {{ formatUserStatus(item.status) }}
                </span>
              </td>
              <td class="act">
                <button
                  type="button"
                  class="btn"
                  disabled
                  title="Chức năng Sửa người dùng (No10) thuộc mốc T5"
                >
                  Sửa
                </button>
                <button
                  v-if="Number(item.reset_requested) === 1"
                  type="button"
                  class="btn pri"
                  :disabled="actionLoading"
                  @click="openActionDialog('reset_password', item)"
                >
                  Reset mật khẩu
                </button>
                <button
                  v-if="Number(item.status) === 1"
                  type="button"
                  class="btn"
                  :disabled="actionLoading"
                  @click="openActionDialog('lock', item)"
                >
                  Khóa
                </button>
                <button
                  v-else-if="Number(item.status) === 2"
                  type="button"
                  class="btn"
                  :disabled="actionLoading"
                  @click="openActionDialog('unlock', item)"
                >
                  Mở khóa
                </button>
                <button
                  type="button"
                  class="btn danger"
                  :disabled="actionLoading"
                  @click="openActionDialog('delete', item)"
                >
                  Xóa
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="pagination.page"
        :per-page="pagination.per_page"
        :total="pagination.total"
        :total-pages="pagination.total_pages"
        :per-page-options="[10, 20]"
        @change="handlePaginationChange"
      />
    </section>
  </main>

  <ConfirmDialog
    v-model:open="confirmOpen"
    :title="dialogConfig.title"
    :message="dialogConfig.message"
    :confirm-text="dialogConfig.confirmText"
    cancel-text="Hủy"
    :danger="dialogConfig.danger"
    :loading="actionLoading"
    @confirm="confirmAction"
    @cancel="cancelAction"
  />

  <ImageLightbox
    :open="lightbox.open"
    :src="lightbox.src"
    :alt="lightbox.alt"
    :title="lightbox.title"
    @close="closeLightbox"
  />
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import ImageLightbox from '../../components/ImageLightbox.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { API_ORIGIN, apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const filters = reactive({
  type: '',
  status: '',
  q: '',
  reset_requested: false,
});

const appliedFilters = reactive({
  type: '',
  status: '',
  q: '',
  reset_requested: false,
});

const items = ref([]);
const brokenAvatars = reactive({});
const loading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const pagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const confirmOpen = ref(false);
const actionLoading = ref(false);
const pendingAction = reactive({
  type: '',
  user: null,
});

const lightbox = reactive({
  open: false,
  src: '',
  alt: '',
  title: 'XEM ẢNH',
});

const dialogConfig = computed(() => {
  const email = pendingAction.user?.email || '';
  switch (pendingAction.type) {
    case 'reset_password':
      return {
        title: 'Xác nhận cấp lại mật khẩu',
        message: `Cấp lại mật khẩu cho ${email}? Mật khẩu mới sẽ được gửi qua email.`,
        confirmText: 'Cấp lại mật khẩu',
        danger: false,
      };
    case 'lock':
      return {
        title: 'Xác nhận khóa tài khoản',
        message: `Bạn có chắc chắn muốn khóa tài khoản ${email}?`,
        confirmText: 'Khóa',
        danger: true,
      };
    case 'unlock':
      return {
        title: 'Xác nhận mở khóa tài khoản',
        message: `Mở khóa tài khoản ${email}?`,
        confirmText: 'Mở khóa',
        danger: false,
      };
    case 'delete':
      return {
        title: 'Xác nhận xóa tài khoản',
        message: `Bạn có chắc chắn muốn xóa tài khoản ${email}?`,
        confirmText: 'Xóa',
        danger: true,
      };
    default:
      return {
        title: 'Xác nhận',
        message: '',
        confirmText: 'Xác nhận',
        danger: false,
      };
  }
});

function clearMessages() {
  errorMessage.value = '';
  successMessage.value = '';
}

function resolveAvatarUrl(avatar) {
  const raw = String(avatar || '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|data:)/i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${API_ORIGIN}${raw}`;
  return `${API_ORIGIN}/web/avatar/${raw}`;
}

function getAvatarSrc(item) {
  if (!item || brokenAvatars[item.id]) return '';
  return resolveAvatarUrl(item.avatar);
}

function markAvatarBroken(id) {
  if (id !== undefined && id !== null) {
    brokenAvatars[id] = true;
  }
}

function formatUserType(type) {
  return Number(type) === 1 ? 'Giáo viên' : 'Sinh viên';
}

function formatUserStatus(status) {
  const code = Number(status);
  if (code === 0) return 'Chưa kích hoạt';
  if (code === 1) return 'Hoạt động';
  if (code === 2) return 'Bị khóa';
  return 'Không xác định';
}

function statusBadgeClass(status) {
  const code = Number(status);
  if (code === 1) return 'ok';
  if (code === 2) return 'qh';
  return 'mot';
}

function openLightbox(item) {
  const src = getAvatarSrc(item);
  if (!src) return;
  lightbox.src = src;
  lightbox.alt = item.name || item.email || 'Avatar';
  lightbox.title = item.name ? `AVATAR — ${item.name}` : 'XEM ẢNH';
  lightbox.open = true;
}

function closeLightbox() {
  lightbox.open = false;
}

async function handleAuthError(err) {
  if (err?.status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function loadUsers() {
  loading.value = true;
  try {
    const query = {
      page: pagination.page,
      per_page: pagination.per_page,
    };
    if (appliedFilters.type !== '') {
      query.type = appliedFilters.type;
    }
    if (appliedFilters.status !== '') {
      query.status = appliedFilters.status;
    }
    if (appliedFilters.q !== '') {
      query.q = appliedFilters.q;
    }
    if (appliedFilters.reset_requested) {
      query.reset_requested = '1';
    }

    const res = await apiRequest('user.php', {
      method: 'GET',
      query,
    });

    const data = res?.data ?? {};
    items.value = Array.isArray(data.items) ? data.items : [];
    for (const key of Object.keys(brokenAvatars)) {
      delete brokenAvatars[key];
    }

    const pg = data.pagination ?? {};
    pagination.page = Number(pg.page) || 1;
    pagination.per_page = Number(pg.per_page) || pagination.per_page;
    pagination.total = Number(pg.total) || 0;
    pagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);
  } catch (err) {
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể tải danh sách người dùng.';
  } finally {
    loading.value = false;
  }
}

async function handleSearch() {
  clearMessages();
  appliedFilters.type = filters.type;
  appliedFilters.status = filters.status;
  appliedFilters.q = filters.q.trim();
  appliedFilters.reset_requested = Boolean(filters.reset_requested);
  pagination.page = 1;
  await loadUsers();
}

async function handlePaginationChange({ page, perPage }) {
  clearMessages();
  pagination.page = page;
  pagination.per_page = perPage;
  await loadUsers();
}

function openActionDialog(type, user) {
  clearMessages();
  pendingAction.type = type;
  pendingAction.user = user;
  confirmOpen.value = true;
}

function cancelAction() {
  if (actionLoading.value) return;
  confirmOpen.value = false;
  pendingAction.type = '';
  pendingAction.user = null;
}

async function confirmAction() {
  if (!pendingAction.user || !pendingAction.type || actionLoading.value) return;
  actionLoading.value = true;

  const actionType = pendingAction.type;
  const targetUser = pendingAction.user;

  try {
    await ensureCsrfToken();

    let res;
    if (actionType === 'delete') {
      res = await apiRequest('user.php', {
        method: 'DELETE',
        query: { id: targetUser.id },
        csrfToken: authStore.csrfToken,
      });
    } else {
      res = await apiRequest('user.php', {
        method: 'POST',
        query: { action: actionType, id: targetUser.id },
        csrfToken: authStore.csrfToken,
      });
    }

    confirmOpen.value = false;
    pendingAction.type = '';
    pendingAction.user = null;
    successMessage.value = res?.message || 'Thao tác thành công.';

    if (actionType === 'delete' && items.value.length === 1 && pagination.page > 1) {
      pagination.page -= 1;
    }
    await loadUsers();
  } catch (err) {
    confirmOpen.value = false;
    pendingAction.type = '';
    pendingAction.user = null;
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể thực hiện thao tác.';
  } finally {
    actionLoading.value = false;
  }
}

onMounted(() => {
  loadUsers();
});
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 10px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--line);
}

.page-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--sky-d);
  letter-spacing: 0.02em;
}

.page-head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.search-form {
  margin-bottom: 8px;
}

.checkbox-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 13px;
  font-weight: 400;
  color: var(--ink);
  cursor: pointer;
}

.checkbox-inline input[type="checkbox"] {
  width: 15px;
  height: 15px;
  margin: 0;
  cursor: pointer;
}

.alert-dismissible {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.alert-close {
  background: none;
  border: 0;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 0 4px;
}

.table-wrap {
  overflow-x: auto;
}

.empty-cell {
  text-align: center;
  color: var(--muted);
  padding: 18px 12px;
}

.avatar-thumb-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 50%;
  overflow: hidden;
  background: #fff;
  cursor: pointer;
}

.avatar-thumb-btn:hover {
  border-color: var(--sky);
  box-shadow: 0 0 0 2px rgba(43, 138, 219, 0.2);
}

.avatar-thumb-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}
</style>
