<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>SỔ CÁI MƯỢN – TRẢ</h3>
        <div class="page-head-actions">
          <router-link to="/admin" class="btn">Trang chủ</router-link>
          <router-link to="/admin/loans/create" class="btn pri">+ Mượn sách</router-link>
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

      <form class="search-form" novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="ledger-book">Sách</label>
          <div class="ctl">
            <div v-if="fieldErrors.book" class="field-error" role="alert">
              {{ fieldErrors.book }}
            </div>
            <input
              id="ledger-book"
              v-model="form.book"
              type="text"
              name="book"
              maxlength="100"
              placeholder="Tên sách hoặc mã ISBN"
              :class="{ 'has-error': Boolean(fieldErrors.book) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label for="ledger-reader">Bạn đọc</label>
          <div class="ctl">
            <div v-if="fieldErrors.reader" class="field-error" role="alert">
              {{ fieldErrors.reader }}
            </div>
            <input
              id="ledger-reader"
              v-model="form.reader"
              type="text"
              name="reader"
              maxlength="100"
              placeholder="Mã bạn đọc, họ tên hoặc email"
              :class="{ 'has-error': Boolean(fieldErrors.reader) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label>Tình trạng</label>
          <div class="ctl">
            <div v-if="fieldErrors.status" class="field-error" role="alert">
              {{ fieldErrors.status }}
            </div>
            <div class="chk-group">
              <label class="chk-item">
                <input
                  v-model="form.statuses"
                  type="checkbox"
                  value="borrowing"
                  :disabled="loading"
                />
                <span>Đang mượn</span>
              </label>
              <label class="chk-item">
                <input
                  v-model="form.statuses"
                  type="checkbox"
                  value="overdue"
                  :disabled="loading"
                />
                <span>Quá hạn ({{ overdueCounts.total_overdue }})</span>
              </label>
              <label class="chk-item">
                <input
                  v-model="form.statuses"
                  type="checkbox"
                  value="returned"
                  :disabled="loading"
                />
                <span>Đã trả (gồm trả muộn)</span>
              </label>
            </div>
            <span class="hint">Mặc định chọn Đang mượn + Quá hạn, sắp hạn trả tăng dần</span>
          </div>
        </div>

        <div class="fr">
          <label for="ledger-overdue-group">Số ngày quá hạn</label>
          <div class="ctl">
            <div v-if="fieldErrors.overdue_group" class="field-error" role="alert">
              {{ fieldErrors.overdue_group }}
            </div>
            <select
              id="ledger-overdue-group"
              v-model="form.overdue_group"
              name="overdue_group"
              :disabled="loading || !isOverdueSelected"
            >
              <option value="">-- Tất cả nhóm quá hạn --</option>
              <option value="1-3">1–3 ngày ({{ overdueCounts['1-3'] }})</option>
              <option value="4-7">4–7 ngày ({{ overdueCounts['4-7'] }})</option>
              <option value="8-14">8–14 ngày ({{ overdueCounts['8-14'] }})</option>
              <option value=">14">Trên 14 ngày ({{ overdueCounts['>14'] }})</option>
            </select>
            <span class="hint">Chỉ áp dụng khi đang chọn tình trạng Quá hạn</span>
          </div>
        </div>

        <div class="fr">
          <label for="ledger-from-date">Ngày mượn từ</label>
          <div class="ctl">
            <div v-if="fieldErrors.from_date" class="field-error" role="alert">
              {{ fieldErrors.from_date }}
            </div>
            <input
              id="ledger-from-date"
              v-model="form.from_date"
              type="date"
              name="from_date"
              :class="{ 'has-error': Boolean(fieldErrors.from_date) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label for="ledger-to-date">Ngày mượn đến</label>
          <div class="ctl">
            <div v-if="fieldErrors.to_date" class="field-error" role="alert">
              {{ fieldErrors.to_date }}
            </div>
            <input
              id="ledger-to-date"
              v-model="form.to_date"
              type="date"
              name="to_date"
              :class="{ 'has-error': Boolean(fieldErrors.to_date) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="btns">
          <button type="submit" class="btn pri" :disabled="loading">
            {{ loading ? 'Đang tìm...' : 'Tìm kiếm' }}
          </button>
          <button type="button" class="btn" :disabled="loading" @click="handleReset">
            Đặt lại mặc định
          </button>
        </div>
      </form>

      <p class="count">Số phiếu tìm thấy: {{ pagination.total }}</p>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>STT</th>
              <th>Sách</th>
              <th>Bạn đọc</th>
              <th class="nw">Ngày mượn</th>
              <th class="nw">Hạn trả</th>
              <th class="nw">Ngày trả</th>
              <th class="num nw">Gia hạn</th>
              <th>Tình trạng</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && items.length === 0">
              <td colspan="9" class="empty-cell">Đang tải danh sách phiếu mượn...</td>
            </tr>
            <tr v-else-if="!loading && items.length === 0">
              <td colspan="9" class="empty-cell">Không tìm thấy phiếu mượn nào phù hợp điều kiện lọc.</td>
            </tr>
            <tr v-for="(item, idx) in items" v-else :key="item.id">
              <td>{{ (pagination.page - 1) * pagination.per_page + idx + 1 }}</td>
              <td>
                <div>{{ item.book_name }}</div>
                <div v-if="item.book_isbn" class="cell-sub">ISBN {{ item.book_isbn }}</div>
                <LoanNote v-if="item.description" :text="item.description" />
              </td>
              <td>
                <div>{{ item.user_display }}</div>
                <div class="cell-sub">{{ item.user_type_label }}</div>
              </td>
              <td class="nw">{{ item.borrowed_date }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td class="nw">{{ item.return_actual_date || '—' }}</td>
              <td class="num nw">{{ item.renew_count }} lần</td>
              <td class="nw">
                <span class="tg" :class="statusTagClass(item.status_code)">
                  {{ item.status_label }}
                </span>
              </td>
              <td class="act">
                <button
                  v-if="item.can_return"
                  type="button"
                  class="btn pri"
                  :disabled="actionBusy"
                  @click="openReturnDialog(item)"
                >
                  Trả
                </button>
                <button
                  v-if="item.can_renew"
                  type="button"
                  class="btn"
                  :disabled="actionBusy"
                  @click="openRenewDialog(item)"
                >
                  Gia hạn
                </button>
                <span v-if="!item.can_return && !item.can_renew" class="cell-sub">—</span>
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
    v-model:open="dialog.open"
    :title="dialog.title"
    :message="dialog.message"
    :confirm-text="dialog.type === 'renew' ? 'Gia hạn' : 'Trả'"
    cancel-text="Hủy"
    :danger="dialog.danger"
    :loading="actionBusy"
    @confirm="confirmAction"
    @cancel="closeDialog"
  />
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import LoanNote from '../../components/LoanNote.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const items = ref([]);
const loading = ref(false);
const actionBusy = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const form = reactive({
  book: '',
  reader: '',
  statuses: ['borrowing', 'overdue'],
  overdue_group: '',
  from_date: '',
  to_date: '',
});

const appliedFilters = reactive({
  book: '',
  reader: '',
  statuses: ['borrowing', 'overdue'],
  overdue_group: '',
  from_date: '',
  to_date: '',
});

const fieldErrors = reactive({
  book: '',
  reader: '',
  status: '',
  overdue_group: '',
  from_date: '',
  to_date: '',
});

const pagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const overdueCounts = reactive({
  '1-3': 0,
  '4-7': 0,
  '8-14': 0,
  '>14': 0,
  total_overdue: 0,
});

const dialog = reactive({
  open: false,
  type: '',
  item: null,
  title: '',
  message: '',
  danger: false,
});

const isOverdueSelected = computed(() => form.statuses.includes('overdue'));

watch(isOverdueSelected, (selected) => {
  if (!selected) {
    form.overdue_group = '';
  }
});

function clearMessages() {
  errorMessage.value = '';
  successMessage.value = '';
  fieldErrors.book = '';
  fieldErrors.reader = '';
  fieldErrors.status = '';
  fieldErrors.overdue_group = '';
  fieldErrors.from_date = '';
  fieldErrors.to_date = '';
}

function statusTagClass(statusCode) {
  if (statusCode === 'overdue') return 'qh';
  if (statusCode === 'returned_late') return 'mot';
  if (statusCode === 'returned') return 'ok';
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

async function loadLedger() {
  loading.value = true;
  try {
    const statusParam = appliedFilters.statuses.length > 0
      ? appliedFilters.statuses.join(',')
      : 'active';

    const query = {
      status: statusParam,
      page: pagination.page,
      per_page: pagination.per_page,
    };

    if (appliedFilters.statuses.includes('overdue') && appliedFilters.overdue_group) {
      query.overdue_group = appliedFilters.overdue_group;
    }
    if (appliedFilters.book) {
      query.book = appliedFilters.book;
    }
    if (appliedFilters.reader) {
      query.reader = appliedFilters.reader;
    }
    if (appliedFilters.from_date) {
      query.from_date = appliedFilters.from_date;
    }
    if (appliedFilters.to_date) {
      query.to_date = appliedFilters.to_date;
    }

    const res = await apiRequest('ledger.php', { method: 'GET', query });
    const data = res?.data ?? {};

    items.value = Array.isArray(data.items) ? data.items : [];

    const pg = data.pagination ?? {};
    pagination.page = Number(pg.page) || 1;
    pagination.per_page = Number(pg.per_page) || pagination.per_page;
    pagination.total = Number(pg.total) || 0;
    pagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);

    const oc = data.overdue_counts ?? {};
    overdueCounts['1-3'] = Number(oc['1-3']) || 0;
    overdueCounts['4-7'] = Number(oc['4-7']) || 0;
    overdueCounts['8-14'] = Number(oc['8-14']) || 0;
    overdueCounts['>14'] = Number(oc['>14']) || 0;
    overdueCounts.total_overdue = Number(oc.total_overdue) || 0;
  } catch (err) {
    if (await handleAuthError(err)) return;
    const serverErrors = err?.errors && typeof err.errors === 'object' ? err.errors : {};
    let hasField = false;
    for (const key of ['book', 'reader', 'status', 'overdue_group', 'from_date', 'to_date']) {
      if (serverErrors[key]) {
        fieldErrors[key] = String(serverErrors[key]);
        hasField = true;
      }
    }
    if (!hasField) {
      errorMessage.value = err?.message || 'Không thể tải sổ cái mượn – trả.';
    }
  } finally {
    loading.value = false;
  }
}

async function handleSearch() {
  clearMessages();

  if (form.from_date && form.to_date && form.from_date > form.to_date) {
    fieldErrors.to_date = 'Ngày mượn từ phải trước hoặc bằng ngày mượn đến.';
    return;
  }

  if (form.statuses.length === 0) {
    form.statuses = ['borrowing', 'overdue'];
  }

  appliedFilters.book = form.book.trim();
  appliedFilters.reader = form.reader.trim();
  appliedFilters.statuses = [...form.statuses];
  appliedFilters.overdue_group = form.statuses.includes('overdue') ? form.overdue_group : '';
  appliedFilters.from_date = form.from_date.trim();
  appliedFilters.to_date = form.to_date.trim();
  pagination.page = 1;
  await loadLedger();
}

async function handleReset() {
  clearMessages();
  form.book = '';
  form.reader = '';
  form.statuses = ['borrowing', 'overdue'];
  form.overdue_group = '';
  form.from_date = '';
  form.to_date = '';

  appliedFilters.book = '';
  appliedFilters.reader = '';
  appliedFilters.statuses = ['borrowing', 'overdue'];
  appliedFilters.overdue_group = '';
  appliedFilters.from_date = '';
  appliedFilters.to_date = '';
  pagination.page = 1;
  await loadLedger();
}

async function handlePaginationChange({ page, perPage }) {
  clearMessages();
  pagination.page = page;
  pagination.per_page = perPage;
  await loadLedger();
}

function openReturnDialog(item) {
  clearMessages();
  let message = `Xác nhận bạn đọc ${item.user_name} trả sách ${item.book_name}?`;
  if (item.status_code === 'overdue' && item.days_diff > 0) {
    message += `\nTrả muộn ${item.days_diff} ngày`;
  }
  if (item.description) {
    message += `\nTình trạng lúc mượn: ${item.description}`;
  }
  dialog.type = 'return';
  dialog.item = item;
  dialog.title = 'Xác nhận trả sách';
  dialog.message = message;
  dialog.danger = item.status_code === 'overdue';
  dialog.open = true;
}

function openRenewDialog(item) {
  clearMessages();
  dialog.type = 'renew';
  dialog.item = item;
  dialog.title = 'Xác nhận gia hạn phiếu mượn';
  dialog.message = `Gia hạn sách ${item.book_name} đến ${item.new_return_plan_date}?`;
  dialog.danger = false;
  dialog.open = true;
}

function closeDialog() {
  if (actionBusy.value) return;
  dialog.open = false;
  dialog.type = '';
  dialog.item = null;
}

async function confirmAction() {
  if (!dialog.item || actionBusy.value) return;
  actionBusy.value = true;
  const targetItem = dialog.item;
  const actionType = dialog.type;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('ledger.php', {
      method: 'POST',
      query: { action: actionType },
      body: { id: targetItem.id },
      csrfToken: authStore.csrfToken,
    });

    const updatedTx = res?.data?.transaction ?? null;
    if (updatedTx) {
      const idx = items.value.findIndex((row) => row.id === targetItem.id);
      if (idx !== -1) {
        items.value.splice(idx, 1, updatedTx);
      }
    }

    if (actionType === 'return' && targetItem.status_code === 'overdue') {
      if (overdueCounts.total_overdue > 0) {
        overdueCounts.total_overdue -= 1;
      }
      const d = targetItem.days_diff;
      if (d >= 1 && d <= 3 && overdueCounts['1-3'] > 0) overdueCounts['1-3'] -= 1;
      else if (d >= 4 && d <= 7 && overdueCounts['4-7'] > 0) overdueCounts['4-7'] -= 1;
      else if (d >= 8 && d <= 14 && overdueCounts['8-14'] > 0) overdueCounts['8-14'] -= 1;
      else if (d > 14 && overdueCounts['>14'] > 0) overdueCounts['>14'] -= 1;
    }

    dialog.open = false;
    dialog.item = null;
    dialog.type = '';
    successMessage.value =
      res?.message || (actionType === 'return' ? 'Đã ghi nhận trả sách.' : 'Đã gia hạn phiếu mượn.');
  } catch (err) {
    dialog.open = false;
    dialog.item = null;
    dialog.type = '';
    if (await handleAuthError(err)) return;
    errorMessage.value = err?.message || 'Thao tác thất bại. Vui lòng thử lại.';
    await loadLedger();
  } finally {
    actionBusy.value = false;
  }
}

onMounted(() => {
  const rawStatus = typeof route.query.status === 'string' ? route.query.status.trim() : '';
  if (rawStatus) {
    const allowed = ['borrowing', 'overdue', 'returned'];
    const parsed = rawStatus
      .split(',')
      .map((s) => s.trim())
      .filter((s) => allowed.includes(s));
    if (parsed.length > 0) {
      form.statuses = [...parsed];
      appliedFilters.statuses = [...parsed];
    }
  }
  loadLedger();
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
