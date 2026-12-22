<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>THỂ LOẠI &gt; TÌM KIẾM</h3>

      <form class="search-form" novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="category-keyword">Từ khóa</label>
          <div class="ctl">
            <input
              id="category-keyword"
              v-model="keywordInput"
              type="text"
              name="q"
              :disabled="loading"
            />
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

      <div v-if="$route.query.mode === 'edit'" class="alert alert-info" role="status">
        Tìm thể loại cần sửa rồi bấm nút Sửa ở dòng đó.
      </div>

      <div class="cnt-row">
        <p class="count">Số thể loại tìm thấy: {{ pagination.total }}</p>
        <span class="list-links">
          <router-link to="/admin/categories/create">Thêm mới</router-link>
          <router-link to="/admin">Trang chủ</router-link>
        </span>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>STT</th>
              <th>Mã</th>
              <th>Tên thể loại</th>
              <th>Thứ tự</th>
              <th>Số đầu sách</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && items.length === 0">
              <td colspan="6" class="empty-cell">Đang tải danh sách thể loại...</td>
            </tr>
            <tr v-else-if="!loading && items.length === 0">
              <td colspan="6" class="empty-cell">Không tìm thấy thể loại nào.</td>
            </tr>
            <tr v-for="(item, idx) in items" v-else :key="item.id">
              <td>{{ (pagination.page - 1) * pagination.per_page + idx + 1 }}</td>
              <td>{{ item.code }}</td>
              <td>{{ item.name }}</td>
              <td>{{ item.sort_order }}</td>
              <td>{{ item.book_count }}</td>
              <td class="act">
                <button
                  type="button"
                  class="btn"
                  :disabled="deleting"
                  @click="openDeleteDialog(item)"
                >
                  Xóa
                </button>
                <router-link :to="`/admin/categories/${item.id}/edit`" class="btn">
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
    title="Xác nhận xóa thể loại"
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
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const keywordInput = ref('');
const appliedKeyword = ref('');
const items = ref([]);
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
const targetCategory = ref(null);
const deleting = ref(false);

const deleteDialogMessage = computed(() => {
  if (!targetCategory.value) return '';
  return `Bạn có chắc chắn muốn xóa thể loại ${targetCategory.value.code} – ${targetCategory.value.name}?`;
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
  return false;
}

async function loadCategories() {
  loading.value = true;
  try {
    const query = {
      page: pagination.page,
      per_page: pagination.per_page,
    };
    if (appliedKeyword.value) {
      query.q = appliedKeyword.value;
    }

    const res = await apiRequest('category.php', {
      method: 'GET',
      query,
    });

    const data = res?.data ?? {};
    items.value = Array.isArray(data.items) ? data.items : [];

    const pg = data.pagination ?? {};
    pagination.page = Number(pg.page) || 1;
    pagination.per_page = Number(pg.per_page) || pagination.per_page;
    pagination.total = Number(pg.total) || 0;
    pagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);
  } catch (err) {
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể tải danh sách thể loại.';
  } finally {
    loading.value = false;
  }
}

async function handleSearch() {
  clearMessages();
  appliedKeyword.value = keywordInput.value.trim();
  pagination.page = 1;
  await loadCategories();
}

async function handlePaginationChange({ page, perPage }) {
  clearMessages();
  pagination.page = page;
  pagination.per_page = perPage;
  await loadCategories();
}

function openDeleteDialog(item) {
  clearMessages();
  targetCategory.value = item;
  confirmOpen.value = true;
}

function cancelDelete() {
  if (deleting.value) return;
  confirmOpen.value = false;
  targetCategory.value = null;
}

async function confirmDelete() {
  if (!targetCategory.value || deleting.value) return;
  deleting.value = true;
  const deletingItem = targetCategory.value;

  try {
    if (!authStore.csrfToken) {
      await authStore.fetchMe(true);
    }

    const res = await apiRequest('category.php', {
      method: 'DELETE',
      query: { id: deletingItem.id },
      csrfToken: authStore.csrfToken,
    });

    confirmOpen.value = false;
    targetCategory.value = null;
    successMessage.value = res?.message || 'Đã xóa thể loại.';

    if (items.value.length === 1 && pagination.page > 1) {
      pagination.page -= 1;
    }
    await loadCategories();
  } catch (err) {
    confirmOpen.value = false;
    targetCategory.value = null;
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể xóa thể loại.';
  } finally {
    deleting.value = false;
  }
}

onMounted(() => {
  loadCategories();
});
</script>

<style scoped>
.list-links {
  display: inline-flex;
  gap: 14px;
  font-size: 13px;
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
