<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>SÁCH CỦA TÔI</h3>
        <div class="page-head-actions">
          <router-link to="/books" class="btn">Tra cứu sách</router-link>
          <router-link to="/user" class="btn">← Trang chủ</router-link>
        </div>
      </div>

      <div v-if="generalError" class="alert alert-error" role="alert">
        {{ generalError }}
      </div>
      <div v-if="successMessage" class="alert alert-success" role="status">
        {{ successMessage }}
      </div>

      <!-- KPI cards -->
      <div class="kpi-grid" aria-label="Thống kê mượn sách cá nhân">
        <div class="kpi-card">
          <div class="kpi-label">Đang mượn</div>
          <div class="kpi-value">
            {{ kpi.borrowing_count }} / {{ kpi.max_books }}
          </div>
          <div v-if="rule" class="kpi-sub">
            Gia hạn tối đa {{ rule.max_renew }} lần (+{{ rule.renew_days }} ngày/lần)
          </div>
        </div>

        <div class="kpi-card" :class="{ 'kpi-danger': kpi.overdue_count > 0 }">
          <div class="kpi-label">Quá hạn</div>
          <div class="kpi-value">{{ kpi.overdue_count }}</div>
          <div class="kpi-sub">
            {{ kpi.overdue_count > 0 ? 'Vui lòng trả sách sớm' : 'Không có sách quá hạn' }}
          </div>
        </div>

        <div class="kpi-card" :class="{ 'kpi-warn': kpi.due_soon_count > 0 }">
          <div class="kpi-label">Sắp đến hạn (≤ 3 ngày)</div>
          <div class="kpi-value">{{ kpi.due_soon_count }}</div>
          <div class="kpi-sub">
            {{ kpi.due_soon_count > 0 ? 'Cần chú ý hạn trả hoặc gia hạn' : 'Chưa có sách sắp đến hạn' }}
          </div>
        </div>
      </div>

      <!-- Active loans -->
      <div class="section-head">
        <h4 class="sub">SÁCH ĐANG MƯỢN ({{ activeItems.length }})</h4>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>Sách</th>
              <th class="nw">Ngày mượn</th>
              <th class="nw">Hạn trả</th>
              <th class="num nw">Gia hạn</th>
              <th class="nw">Trạng thái</th>
              <th class="nw">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && activeItems.length === 0">
              <td colspan="6" class="empty-cell">
                Đang tải danh sách sách đang mượn...
              </td>
            </tr>
            <tr v-else-if="activeItems.length === 0">
              <td colspan="6" class="empty-cell">
                Bạn hiện không mượn quyển sách nào.
              </td>
            </tr>
            <tr v-for="item in activeItems" v-else :key="item.id">
              <td>
                <div class="book-cell">
                  <img
                    v-if="item.book_cover && !brokenCovers[item.id]"
                    :src="buildAssetUrl(item.book_cover, 'cover')"
                    :alt="item.book_name"
                    class="book-thumb"
                    @error="markCoverBroken(item.id)"
                  />
                  <div class="book-meta">
                    <div class="book-title">{{ item.book_name }}</div>
                    <div v-if="item.book_author || item.book_isbn" class="cell-sub">
                      <span v-if="item.book_author">{{ item.book_author }}</span>
                      <span v-if="item.book_author && item.book_isbn"> · </span>
                      <span v-if="item.book_isbn">ISBN: {{ item.book_isbn }}</span>
                    </div>
                  </div>
                </div>
              </td>
              <td class="nw">{{ item.borrowed_date }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td class="num nw">{{ item.renew_count }} / {{ item.max_renew }}</td>
              <td class="nw">
                <span class="tg" :class="activeStatusClass(item)">
                  {{ activeStatusText(item) }}
                </span>
              </td>
              <td class="act">
                <button
                  type="button"
                  class="btn pri"
                  :disabled="!item.can_renew || loading || renewing"
                  :title="!item.can_renew ? item.renew_block_reason : 'Gia hạn phiếu mượn'"
                  @click="openRenewConfirm(item)"
                >
                  Gia hạn
                </button>
                <div
                  v-if="!item.can_renew && item.renew_block_reason"
                  class="cell-sub renew-reason"
                >
                  {{ item.renew_block_reason }}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Returned history -->
      <div class="section-head">
        <h4 class="sub">LỊCH SỬ ĐÃ TRẢ ({{ kpi.total_returned }})</h4>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>Sách</th>
              <th class="nw">Ngày mượn</th>
              <th class="nw">Hạn trả</th>
              <th class="nw">Ngày trả thực tế</th>
              <th class="nw">Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && historyItems.length === 0">
              <td colspan="5" class="empty-cell">
                Đang tải lịch sử đã trả...
              </td>
            </tr>
            <tr v-else-if="historyItems.length === 0">
              <td colspan="5" class="empty-cell">
                Bạn chưa có lịch sử trả sách nào.
              </td>
            </tr>
            <tr v-for="item in historyItems" v-else :key="`hist-${item.id}`">
              <td>
                <div class="book-title">{{ item.book_name }}</div>
                <div v-if="item.book_author || item.book_isbn" class="cell-sub">
                  <span v-if="item.book_author">{{ item.book_author }}</span>
                  <span v-if="item.book_author && item.book_isbn"> · </span>
                  <span v-if="item.book_isbn">ISBN: {{ item.book_isbn }}</span>
                </div>
              </td>
              <td class="nw">{{ item.borrowed_date }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td class="nw">{{ item.return_actual_date }}</td>
              <td class="nw">
                <span
                  class="tg"
                  :class="item.status_code === 'returned_late' ? 'mot' : 'ok'"
                >
                  {{ item.status_label }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="historyPagination.page"
        :per-page="historyPagination.per_page"
        :total="historyPagination.total"
        :total-pages="historyPagination.total_pages"
        :per-page-options="[10]"
        :disabled="loading"
        @change="handleHistoryPageChange"
      />
    </section>
  </main>

  <ConfirmDialog
    v-model:open="renewDialogOpen"
    title="Xác nhận gia hạn sách"
    :message="renewDialogMessage"
    confirm-text="Gia hạn"
    cancel-text="Hủy"
    :loading="renewing"
    @confirm="confirmRenew"
    @cancel="cancelRenew"
  />
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const loading = ref(false);
const renewing = ref(false);
const generalError = ref('');
const successMessage = ref('');

const kpi = reactive({
  borrowing_count: 0,
  max_books: 0,
  overdue_count: 0,
  due_soon_count: 0,
  total_returned: 0,
});

const rule = ref(null);
const activeItems = ref([]);
const historyItems = ref([]);
const brokenCovers = reactive({});

const historyPagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const renewDialogOpen = ref(false);
const selectedRenewItem = ref(null);

const renewDialogMessage = computed(() => {
  const item = selectedRenewItem.value;
  if (!item) return '';
  const daysText = rule.value?.renew_days
    ? ` thêm ${rule.value.renew_days} ngày`
    : '';
  return `Bạn có chắc muốn gia hạn sách "${item.book_name}"${daysText}?\nHạn trả hiện tại: ${item.return_plan_date}`;
});

let isUnmounted = false;
let activeRequestId = 0;

onBeforeUnmount(() => {
  isUnmounted = true;
  activeRequestId += 1;
});

function markCoverBroken(itemId) {
  brokenCovers[itemId] = true;
}

function activeStatusClass(item) {
  if (item.status_code === 'overdue') {
    return 'qh';
  }
  if (
    typeof item.days_until_due === 'number' &&
    item.days_until_due >= 0 &&
    item.days_until_due <= 3
  ) {
    return 'mot';
  }
  return 'ok';
}

function activeStatusText(item) {
  if (item.status_code === 'overdue') {
    return item.status_label || 'Quá hạn';
  }
  if (
    typeof item.days_until_due === 'number' &&
    item.days_until_due >= 0 &&
    item.days_until_due <= 3
  ) {
    return item.days_until_due === 0
      ? 'Đến hạn hôm nay'
      : `Còn ${item.days_until_due} ngày`;
  }
  return item.status_label || 'Đang mượn';
}

async function handleAuthError(err) {
  const code = err?.code ?? err?.status;
  if (code === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (code === 403) {
    await router.push(authStore.role === 'admin' ? '/admin' : '/login');
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function fetchMyBooks(page = historyPagination.page, { clearSuccess = false } = {}) {
  if (clearSuccess) {
    successMessage.value = '';
  }
  generalError.value = '';

  const requestId = ++activeRequestId;
  loading.value = true;

  try {
    const res = await apiRequest('my_books.php', {
      method: 'GET',
      query: { page },
    });

    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }

    const data = res?.data || {};
    const kpiData = data.kpi || {};
    kpi.borrowing_count = Number(kpiData.borrowing_count) || 0;
    kpi.max_books = Number(kpiData.max_books) || 0;
    kpi.overdue_count = Number(kpiData.overdue_count) || 0;
    kpi.due_soon_count = Number(kpiData.due_soon_count) || 0;
    kpi.total_returned = Number(kpiData.total_returned) || 0;

    rule.value = data.rule && typeof data.rule === 'object' ? data.rule : null;
    activeItems.value = Array.isArray(data.active_items) ? data.active_items : [];

    const historyData = data.history || {};
    historyItems.value = Array.isArray(historyData.items) ? historyData.items : [];

    const pag = historyData.pagination || {};
    historyPagination.page = Number(pag.page) || 1;
    historyPagination.per_page = Number(pag.per_page) || 10;
    historyPagination.total = Number(pag.total) || 0;
    historyPagination.total_pages = Number(pag.total_pages) || 1;
  } catch (err) {
    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }
    if (await handleAuthError(err)) {
      return;
    }
    generalError.value = err?.message || 'Không thể tải danh sách sách của tôi.';
  } finally {
    if (!isUnmounted && requestId === activeRequestId) {
      loading.value = false;
    }
  }
}

function handleHistoryPageChange({ page }) {
  if (loading.value) return;
  historyPagination.page = page;
  fetchMyBooks(page, { clearSuccess: true });
}

function openRenewConfirm(item) {
  if (!item?.can_renew || loading.value || renewing.value) return;
  generalError.value = '';
  successMessage.value = '';
  selectedRenewItem.value = item;
  renewDialogOpen.value = true;
}

function cancelRenew() {
  if (renewing.value) return;
  renewDialogOpen.value = false;
  selectedRenewItem.value = null;
}

async function confirmRenew() {
  const item = selectedRenewItem.value;
  if (!item || renewing.value) return;

  renewing.value = true;
  generalError.value = '';
  successMessage.value = '';

  try {
    await ensureCsrfToken();

    const res = await apiRequest('my_books.php', {
      method: 'POST',
      query: { action: 'renew' },
      body: { id: item.id },
      csrfToken: authStore.csrfToken,
    });

    if (isUnmounted) return;

    renewDialogOpen.value = false;
    selectedRenewItem.value = null;

    const updatedTx = res?.data?.transaction;
    const newDueDate = updatedTx?.return_plan_date;
    successMessage.value = newDueDate
      ? `${res?.message || 'Gia hạn phiếu mượn thành công.'} Hạn trả mới: ${newDueDate}.`
      : res?.message || 'Gia hạn phiếu mượn thành công.';

    await fetchMyBooks(historyPagination.page, { clearSuccess: false });
  } catch (err) {
    if (isUnmounted) return;
    renewDialogOpen.value = false;
    selectedRenewItem.value = null;

    if (await handleAuthError(err)) {
      return;
    }
    generalError.value = err?.message || 'Không thể gia hạn phiếu mượn.';
  } finally {
    if (!isUnmounted) {
      renewing.value = false;
    }
  }
}

onMounted(() => {
  fetchMyBooks(1);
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
  margin-bottom: 16px;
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

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

.kpi-card {
  background: var(--sky-xl);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 12px 16px;
}

.kpi-card.kpi-danger {
  background: var(--danger-bg);
  border-color: var(--danger-line);
}

.kpi-card.kpi-warn {
  background: var(--warn-bg);
  border-color: var(--warn-line);
}

.kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  margin-bottom: 4px;
}

.kpi-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
}

.kpi-card.kpi-danger .kpi-value {
  color: var(--danger);
}

.kpi-card.kpi-warn .kpi-value {
  color: var(--warn);
}

.kpi-sub {
  font-size: 12px;
  color: var(--muted);
  margin-top: 4px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.book-cell {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.book-thumb {
  width: 36px;
  height: 48px;
  object-fit: cover;
  border-radius: 3px;
  border: 1px solid var(--line);
  flex: none;
  background: var(--sky-xl);
}

.book-meta {
  min-width: 0;
}

.book-title {
  font-weight: 600;
  color: var(--ink);
}

.renew-reason {
  white-space: normal;
  max-width: 220px;
  margin-top: 4px;
}
</style>
