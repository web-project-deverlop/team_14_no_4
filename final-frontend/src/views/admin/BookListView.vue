<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>SÁCH &gt; TÌM KIẾM</h3>
        <div class="page-head-actions">
          <router-link to="/admin" class="btn">Trang chủ</router-link>
          <router-link to="/admin/books/create" class="btn pri">+ Thêm mới</router-link>
        </div>
      </div>

      <form class="search-form" novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="book-filter-category">Thể loại</label>
          <div class="ctl">
            <select
              id="book-filter-category"
              v-model="filters.category_id"
              name="category_id"
              :disabled="loading"
            >
              <option value="">Tất cả</option>
              <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
                {{ formatCategoryLabel(cat) }}
              </option>
            </select>
          </div>
        </div>

        <div class="fr">
          <label for="book-filter-keyword">Từ khóa</label>
          <div class="ctl">
            <input
              id="book-filter-keyword"
              v-model="filters.q"
              type="text"
              name="q"
              placeholder="Nhập tên sách, tác giả hoặc ISBN..."
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label>Trạng thái</label>
          <div class="ctl">
            <div class="ctl-row">
              <label class="checkbox-inline" for="book-filter-available">
                <input
                  id="book-filter-available"
                  v-model="filters.available"
                  type="checkbox"
                  name="status_available"
                  :disabled="loading"
                />
                <span>Còn sách</span>
              </label>
              <label class="checkbox-inline" for="book-filter-out">
                <input
                  id="book-filter-out"
                  v-model="filters.out_of_stock"
                  type="checkbox"
                  name="status_out_of_stock"
                  :disabled="loading"
                />
                <span>Hết sách</span>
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

      <p class="count">Số sách tìm thấy: {{ pagination.total }}</p>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>STT</th>
              <th>Ảnh bìa</th>
              <th>Tên sách</th>
              <th>Tác giả</th>
              <th>Thể loại</th>
              <th>ISBN</th>
              <th>Vị trí kệ</th>
              <th class="num">Tồn kho</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && items.length === 0">
              <td colspan="10" class="empty-cell">Đang tải danh sách sách...</td>
            </tr>
            <tr v-else-if="!loading && items.length === 0">
              <td colspan="10" class="empty-cell">Không tìm thấy sách nào.</td>
            </tr>
            <tr v-for="(item, idx) in items" v-else :key="item.id">
              <td>{{ (pagination.page - 1) * pagination.per_page + idx + 1 }}</td>
              <td>
                <div v-if="getCoverSrc(item)" class="cover-thumb">
                  <img
                    :src="getCoverSrc(item)"
                    :alt="item.name"
                    class="cover-thumb-img"
                    @error="markCoverBroken(item.id)"
                  />
                </div>
                <span v-else class="cover-placeholder" aria-hidden="true">Bìa</span>
              </td>
              <td>
                <div class="book-title">{{ item.name }}</div>
                <div v-if="item.publisher || item.publish_year" class="cell-sub">
                  {{ formatPublisherLine(item) }}
                </div>
              </td>
              <td>{{ item.author }}</td>
              <td>{{ formatItemCategory(item) }}</td>
              <td class="nw">{{ item.isbn || '—' }}</td>
              <td class="nw">{{ item.shelf || '—' }}</td>
              <td class="num nw">
                <div>{{ item.available_count }} / {{ item.quantity }}</div>
                <div v-if="Number(item.borrowed_count) > 0" class="cell-sub">
                  Đang mượn: {{ item.borrowed_count }}
                </div>
              </td>
              <td>
                <span v-if="Number(item.available_count) > 0" class="tg ok">Còn sách</span>
                <template v-else>
                  <span class="tg qh">Hết sách</span>
                  <div v-if="item.expected_return_date" class="cell-sub">
                    Dự kiến trả: {{ item.expected_return_date }}
                  </div>
                </template>
              </td>
              <td class="act">
                <router-link :to="'/admin/books/' + item.id + '/edit'" class="btn sm">
                  Sửa
                </router-link>
                <button
                  type="button"
                  class="btn danger"
                  :disabled="deleting"
                  @click="openDeleteDialog(item)"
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
        :disabled="loading"
        @change="handlePaginationChange"
      />
    </section>
  </main>

  <ConfirmDialog
    v-model:open="confirmOpen"
    title="Xác nhận xóa sách"
    :message="deleteDialogMessage"
    confirm-text="Xóa"
    cancel-text="Hủy"
    :danger="true"
    :loading="deleting"
    @confirm="confirmDelete"
    @cancel="cancelDelete"
  />
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const filters = reactive({
  category_id: '',
  q: '',
  available: false,
  out_of_stock: false,
});

const appliedFilters = reactive({
  category_id: '',
  q: '',
  status: '',
});

const categories = ref([]);
const items = ref([]);
const brokenCovers = reactive({});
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
const targetBook = ref(null);
const deleting = ref(false);

const deleteDialogMessage = computed(() => {
  if (!targetBook.value) return '';
  return `Bạn có chắc chắn muốn xóa sách "${targetBook.value.name}"?`;
});

function clearMessages() {
  errorMessage.value = '';
  successMessage.value = '';
}

function formatCategoryLabel(cat) {
  if (!cat) return '';
  return cat.code ? `${cat.code} — ${cat.name}` : cat.name;
}

function formatItemCategory(item) {
  if (item.category_code && item.category_name) {
    return `${item.category_code} — ${item.category_name}`;
  }
  return item.category_name || '—';
}

function formatPublisherLine(item) {
  const parts = [];
  if (item.publisher) parts.push(item.publisher);
  if (item.publish_year) parts.push(String(item.publish_year));
  return parts.join(' • ');
}

function computeStatusParam(available, outOfStock) {
  if (available && !outOfStock) return 'available';
  if (!available && outOfStock) return 'out_of_stock';
  return '';
}

function getCoverSrc(item) {
  if (!item || brokenCovers[item.id]) return '';
  return buildAssetUrl(item.cover, 'cover');
}

function markCoverBroken(id) {
  if (id !== undefined && id !== null) {
    brokenCovers[id] = true;
  }
}

async function handleAuthError(err) {
  if (err?.status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (err?.status === 403) {
    await router.push(authStore.role === 'user' ? '/user' : '/login');
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function loadBooks() {
  loading.value = true;
  try {
    const query = {
      page: pagination.page,
      per_page: pagination.per_page,
    };
    if (appliedFilters.q !== '') {
      query.q = appliedFilters.q;
    }
    if (appliedFilters.category_id !== '') {
      query.category_id = appliedFilters.category_id;
    }
    if (appliedFilters.status !== '') {
      query.status = appliedFilters.status;
    }

    const res = await apiRequest('book.php', {
      method: 'GET',
      query,
    });

    const data = res?.data ?? {};
    items.value = Array.isArray(data.items) ? data.items : [];
    if (Array.isArray(data.categories)) {
      categories.value = data.categories;
    }
    for (const key of Object.keys(brokenCovers)) {
      delete brokenCovers[key];
    }

    const pg = data.pagination ?? {};
    pagination.page = Number(pg.page) || 1;
    pagination.per_page = Number(pg.per_page) || pagination.per_page;
    pagination.total = Number(pg.total) || 0;
    pagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);
  } catch (err) {
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể tải danh sách sách.';
  } finally {
    loading.value = false;
  }
}

async function handleSearch() {
  clearMessages();
  appliedFilters.category_id = filters.category_id;
  appliedFilters.q = filters.q.trim();
  appliedFilters.status = computeStatusParam(filters.available, filters.out_of_stock);
  pagination.page = 1;
  await loadBooks();
}

async function handlePaginationChange({ page, perPage }) {
  clearMessages();
  pagination.page = page;
  pagination.per_page = perPage;
  await loadBooks();
}

function openDeleteDialog(item) {
  clearMessages();
  targetBook.value = item;
  confirmOpen.value = true;
}

function cancelDelete() {
  if (deleting.value) return;
  confirmOpen.value = false;
  targetBook.value = null;
}

async function confirmDelete() {
  if (!targetBook.value || deleting.value) return;
  deleting.value = true;
  const deletingItem = targetBook.value;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('book.php', {
      method: 'DELETE',
      query: { id: deletingItem.id },
      csrfToken: authStore.csrfToken,
    });

    confirmOpen.value = false;
    targetBook.value = null;
    successMessage.value = res?.message || 'Đã xóa sách.';

    if (items.value.length === 1 && pagination.page > 1) {
      pagination.page -= 1;
    }
    await loadBooks();
  } catch (err) {
    confirmOpen.value = false;
    targetBook.value = null;
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể xóa sách.';
  } finally {
    deleting.value = false;
  }
}

onMounted(() => {
  loadBooks();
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

.cover-thumb {
  width: 40px;
  height: 54px;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--sky-xl);
}

.cover-thumb-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.cover-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 54px;
  border-radius: 4px;
  border: 1px dashed var(--line);
  background: var(--sky-xl);
  color: var(--muted);
  font-size: 11px;
}

.book-title {
  font-weight: 600;
  color: var(--ink);
}
</style>
