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
              <option value="">-- Tất cả thể loại --</option>
              <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
                {{ cat.name }}
              </option>
            </select>
          </div>
        </div>

        <div class="fr">
          <label for="book-filter-q">Từ khóa</label>
          <div class="ctl">
            <input
              id="book-filter-q"
              v-model="filters.q"
              type="text"
              name="q"
              maxlength="100"
              placeholder="Tên sách, tác giả, ISBN hoặc nhà xuất bản..."
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label>Tình trạng</label>
          <div class="ctl">
            <div class="chk-group">
              <label class="chk-item">
                <input
                  v-model="filters.statuses"
                  type="checkbox"
                  value="available"
                  :disabled="loading"
                />
                <span>Còn sách</span>
              </label>
              <label class="chk-item">
                <input
                  v-model="filters.statuses"
                  type="checkbox"
                  value="out_of_stock"
                  :disabled="loading"
                />
                <span>Hết sách (đang được mượn hết)</span>
              </label>
            </div>
            <span class="hint">Không chọn mục nào = hiển thị tất cả</span>
          </div>
        </div>

        <div class="btns">
          <button type="submit" class="btn pri" :disabled="loading">
            {{ loading ? 'Đang tìm...' : 'Tìm kiếm' }}
          </button>
          <button type="button" class="btn" :disabled="loading" @click="handleReset">
            Đặt lại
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

      <div v-if="route.query.mode === 'edit'" class="alert alert-info" role="status">
        Tìm sách cần sửa rồi bấm nút Sửa ở dòng đó.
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
              <th class="nw">Vị trí</th>
              <th class="num">Số lượng</th>
              <th class="num">Đang mượn</th>
              <th>Còn lại</th>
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
                <button
                  v-if="item.cover_url"
                  type="button"
                  class="cover-thumb-btn"
                  :title="`Xem ảnh bìa: ${item.name}`"
                  @click="openLightbox(item)"
                >
                  <img
                    :src="buildAssetUrl(item.cover_url)"
                    :alt="`Ảnh bìa ${item.name}`"
                    class="cover-thumb"
                    loading="lazy"
                  />
                </button>
                <span v-else class="cover-empty">Không có</span>
              </td>
              <td>
                <div>{{ item.name }}</div>
                <div v-if="item.isbn" class="cell-sub">ISBN {{ item.isbn }}</div>
              </td>
              <td>{{ item.author }}</td>
              <td>{{ item.category_name }}</td>
              <td class="nw">{{ item.shelf || '—' }}</td>
              <td class="num">{{ item.quantity }}</td>
              <td class="num">{{ item.borrowed_count }}</td>
              <td class="nw">
                <span v-if="item.available_count > 0" class="tg ok">
                  Còn {{ item.available_count }}
                </span>
                <span v-else class="tg qh">Hết</span>
              </td>
              <td class="act">
                <button
                  type="button"
                  class="btn danger"
                  :disabled="deleting"
                  @click="openDeleteDialog(item)"
                >
                  Xóa
                </button>
                <router-link :to="`/admin/books/${item.id}/edit`" class="btn">
                  Sửa
                </router-link>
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

  <ImageLightbox
    v-model:open="lightbox.open"
    :src="lightbox.src"
    :alt="lightbox.alt"
    :caption="lightbox.caption"
  />
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import ImageLightbox from '../../components/ImageLightbox.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const categories = ref([]);
const items = ref([]);
const loading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const filters = reactive({
  category_id: '',
  q: '',
  statuses: [],
});

const appliedFilters = reactive({
  category_id: '',
  q: '',
  statuses: [],
});

const pagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const confirmOpen = ref(false);
const targetBook = ref(null);
const deleting = ref(false);

const lightbox = reactive({
  open: false,
  src: '',
  alt: '',
  caption: '',
});

const deleteDialogMessage = computed(() => {
  if (!targetBook.value) return '';
  const suffix = targetBook.value.isbn ? ` (ISBN ${targetBook.value.isbn})` : '';
  return `Bạn có chắc chắn muốn xóa sách "${targetBook.value.name}"${suffix}?`;
});

function clearMessages() {
  errorMessage.value = '';
  successMessage.value = '';
}

async function handleAuthError(err) {
  if (err?.status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (err?.status === 403) {
    await router.push(DENIED_ROUTE);
    return true;
  }
  return false;
}

async function loadBooks() {
  loading.value = true;
  try {
    const query = {
      page: pagination.page,
      per_page: pagination.per_page,
    };

    if (appliedFilters.category_id) {
      query.category_id = appliedFilters.category_id;
    }
    if (appliedFilters.q) {
      query.q = appliedFilters.q;
    }
    if (appliedFilters.statuses.length > 0) {
      query.status = appliedFilters.statuses.join(',');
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
  appliedFilters.statuses = [...filters.statuses];
  pagination.page = 1;
  await loadBooks();
}

async function handleReset() {
  clearMessages();
  filters.category_id = '';
  filters.q = '';
  filters.statuses = [];
  appliedFilters.category_id = '';
  appliedFilters.q = '';
  appliedFilters.statuses = [];
  pagination.page = 1;
  await loadBooks();
}

async function handlePaginationChange({ page, perPage }) {
  clearMessages();
  pagination.page = page;
  pagination.per_page = perPage;
  await loadBooks();
}

function openLightbox(item) {
  if (!item.cover_url) return;
  lightbox.src = buildAssetUrl(item.cover_url);
  lightbox.alt = `Ảnh bìa ${item.name}`;
  lightbox.caption = item.isbn ? `${item.name} — ISBN ${item.isbn}` : item.name;
  lightbox.open = true;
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
    if (!authStore.csrfToken) {
      await authStore.fetchMe(true);
    }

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
  if (typeof route.query.notice === 'string' && route.query.notice.trim() !== '') {
    errorMessage.value = route.query.notice.trim();
    router.replace({ path: '/admin/books' });
  }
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
</style>
