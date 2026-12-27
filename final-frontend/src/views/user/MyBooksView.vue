<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>SÁCH CỦA TÔI</h3>
        <div class="page-head-actions">
          <router-link to="/user" class="btn">Trang chủ</router-link>
          <router-link to="/books" class="btn pri">Tra cứu sách</router-link>
        </div>
      </div>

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

      <!-- 3 the KPI -->
      <div class="kpi-grid kpi-grid-3">
        <div class="kpi-card">
          <div class="kpi-label">Đang mượn</div>
          <div class="kpi-value">
            {{ summary.borrowing_count }} / {{ summary.max_books }}
          </div>
          <div class="kpi-sub">Số cuốn tối đa theo quy định</div>
        </div>

        <div class="kpi-card" :class="{ 'kpi-danger': summary.overdue_count > 0 }">
          <div class="kpi-label">Quá hạn</div>
          <div class="kpi-value">{{ summary.overdue_count }}</div>
          <div v-if="summary.overdue_count > 0" class="kpi-sub kpi-sub-danger">
            Hãy trả sách quá hạn để được mượn tiếp
          </div>
          <div v-else class="kpi-sub">Không có phiếu quá hạn</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Hạn trả gần nhất</div>
          <div class="kpi-value kpi-value-date">
            {{ summary.nearest_due_date || '—' }}
          </div>
          <div class="kpi-sub">Trong các phiếu đang mượn</div>
        </div>
      </div>

      <div v-if="loading && !loadedOnce" class="alert alert-info">
        Đang tải dữ liệu sách của tôi...
      </div>

      <div v-else-if="isCompletelyEmpty" class="alert alert-info">
        Bạn chưa mượn sách nào.
      </div>

      <template v-else>
        <!-- Bang 1: Dang muon -->
        <h4 class="sub">Đang mượn ({{ activeLoans.length }})</h4>
        <div class="table-wrap">
          <table class="lst">
            <thead>
              <tr>
                <th>Sách</th>
                <th class="nw">Ngày mượn</th>
                <th class="nw">Hạn trả</th>
                <th class="num nw">Đã gia hạn</th>
                <th>Tình trạng</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="activeLoans.length === 0">
                <td colspan="6" class="empty-cell">Hiện bạn không có sách nào đang mượn.</td>
              </tr>
              <tr v-for="item in activeLoans" v-else :key="`active-${item.id}`">
                <td>
                  <router-link :to="`/books/${item.book_id}`" class="book-title-link">
                    {{ item.book_name }}
                  </router-link>
                  <div v-if="item.book_isbn" class="cell-sub">ISBN {{ item.book_isbn }}</div>
                </td>
                <td class="nw">{{ item.borrowed_date }}</td>
                <td class="nw">{{ item.return_plan_date }}</td>
                <td class="num nw">{{ item.renew_count }} / {{ item.max_renew }}</td>
                <td class="nw">
                  <span class="tg" :class="activeStatusClass(item)">
                    {{ item.status_label }}
                  </span>
                </td>
                <td class="act">
                  <button
                    v-if="item.can_renew"
                    type="button"
                    class="btn pri"
                    :disabled="renewing"
                    @click="openRenewDialog(item)"
                  >
                    Gia hạn
                  </button>
                  <span
                    v-else-if="item.renew_count >= item.max_renew"
                    class="cell-sub"
                  >
                    Đã gia hạn
                  </span>
                  <span v-else class="cell-sub">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Bang 2: Lich su da tra (phan trang co dinh 10) -->
        <h4 class="sub">Lịch sử đã trả ({{ historyPagination.total }})</h4>
        <div class="table-wrap">
          <table class="lst">
            <thead>
              <tr>
                <th>Sách</th>
                <th class="nw">Ngày mượn</th>
                <th class="nw">Hạn trả</th>
                <th class="nw">Ngày trả</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="returnedItems.length === 0">
                <td colspan="5" class="empty-cell">Chưa có phiếu mượn nào đã trả.</td>
              </tr>
              <tr v-for="item in returnedItems" v-else :key="`ret-${item.id}`">
                <td>
                  <router-link :to="`/books/${item.book_id}`" class="book-title-link">
                    {{ item.book_name }}
                  </router-link>
                  <div v-if="item.book_isbn" class="cell-sub">ISBN {{ item.book_isbn }}</div>
                </td>
                <td class="nw">{{ item.borrowed_date }}</td>
                <td class="nw">{{ item.return_plan_date }}</td>
                <td class="nw">{{ item.return_actual_date }}</td>
                <td class="nw">
                  <span
                    class="tg"
                    :class="item.status_code === 'returned_late' ? 'mot' : 'ok'"
                  >
                    {{ item.result_label }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <PaginationBar
          v-if="historyPagination.total > 0"
          :page="historyPagination.page"
          :per-page="10"
          :total="historyPagination.total"
          :total-pages="historyPagination.total_pages"
          :per-page-options="[10]"
          :disabled="loading"
          @change="handleHistoryPageChange"
        />
      </template>
    </section>
  </main>

  <ConfirmDialog
    v-model:open="renewDialog.open"
    title="Xác nhận tự gia hạn"
    :message="renewDialogMessage"
    confirm-text="Gia hạn"
    cancel-text="Hủy"
    :danger="false"
    :loading="renewing"
    @confirm="confirmRenew"
    @cancel="closeRenewDialog"
  />
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const loading = ref(false);
const loadedOnce = ref(false);
const renewing = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const summary = reactive({
  borrowing_count: 0,
  max_books: 5,
  overdue_count: 0,
  nearest_due_date: null,
});

const activeLoans = ref([]);
const returnedItems = ref([]);
const historyPagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const renewDialog = reactive({
  open: false,
  item: null,
});

const isCompletelyEmpty = computed(
  () => loadedOnce.value && activeLoans.value.length === 0 && historyPagination.total === 0
);

const renewDialogMessage = computed(() => {
  if (!renewDialog.item) return '';
  return `Gia hạn ${renewDialog.item.book_name} đến ${renewDialog.item.new_return_plan_date}?`;
});

function activeStatusClass(item) {
  if (item.status_code === 'overdue') return 'qh';
  if (typeof item.days_until_due === 'number' && item.days_until_due <= 3) return 'mot';
  return 'info';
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

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function loadMyBooks() {
  loading.value = true;
  try {
    const res = await apiRequest('my_books.php', {
      method: 'GET',
      query: { history_page: historyPagination.page },
    });

    const data = res?.data ?? {};
    const s = data.summary ?? {};
    summary.borrowing_count = Number(s.borrowing_count) || 0;
    summary.max_books = Number(s.max_books) || 5;
    summary.overdue_count = Number(s.overdue_count) || 0;
    summary.nearest_due_date = s.nearest_due_date || null;

    activeLoans.value = Array.isArray(data.active_loans) ? data.active_loans : [];

    const hist = data.returned_history ?? {};
    returnedItems.value = Array.isArray(hist.items) ? hist.items : [];
    const pg = hist.pagination ?? {};
    historyPagination.page = Number(pg.page) || 1;
    historyPagination.per_page = 10;
    historyPagination.total = Number(pg.total) || 0;
    historyPagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);

    loadedOnce.value = true;
  } catch (err) {
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể tải danh sách sách của tôi.';
  } finally {
    loading.value = false;
  }
}

async function handleHistoryPageChange({ page }) {
  errorMessage.value = '';
  historyPagination.page = page;
  await loadMyBooks();
}

function openRenewDialog(item) {
  errorMessage.value = '';
  successMessage.value = '';
  renewDialog.item = item;
  renewDialog.open = true;
}

function closeRenewDialog() {
  if (renewing.value) return;
  renewDialog.open = false;
  renewDialog.item = null;
}

async function confirmRenew() {
  if (!renewDialog.item || renewing.value) return;
  renewing.value = true;
  const targetItem = renewDialog.item;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('my_books.php', {
      method: 'POST',
      query: { action: 'renew' },
      body: { id: targetItem.id },
      csrfToken: authStore.csrfToken,
    });

    renewDialog.open = false;
    renewDialog.item = null;
    successMessage.value = res?.message || 'Gia hạn phiếu mượn thành công.';
    await loadMyBooks();
  } catch (err) {
    renewDialog.open = false;
    renewDialog.item = null;
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Không thể gia hạn phiếu mượn.';
    await loadMyBooks();
  } finally {
    renewing.value = false;
  }
}

onMounted(() => {
  loadMyBooks();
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

.book-title-link {
  font-weight: 600;
  text-decoration: none;
}

.book-title-link:hover {
  text-decoration: underline;
}
</style>
