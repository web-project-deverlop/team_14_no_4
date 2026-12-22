<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>SỔ CÁI MƯỢN – TRẢ</h3>

      <div v-if="actionSuccess" class="alert alert-success" role="status">
        {{ actionSuccess }}
      </div>

      <div v-if="generalError" class="alert alert-error" role="alert">
        {{ generalError }}
      </div>

      <form novalidate @submit.prevent="handleSearch">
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
              placeholder="Tên sách hoặc ISBN"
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
              placeholder="Mã, tên hoặc email"
              :class="{ 'has-error': Boolean(fieldErrors.reader) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label id="ledger-status-label">Tình trạng</label>
          <div class="ctl">
            <div v-if="fieldErrors.status" class="field-error" role="alert">
              {{ fieldErrors.status }}
            </div>
            <div class="ctl-row" role="group" aria-labelledby="ledger-status-label">
              <label
                v-for="option in STATUS_OPTIONS"
                :key="option.value"
                class="checkbox-inline"
                :for="`ledger-status-${option.value}`"
              >
                <input
                  :id="`ledger-status-${option.value}`"
                  v-model="form.statuses"
                  type="checkbox"
                  name="status"
                  :value="option.value"
                  :disabled="loading"
                  @change="handleStatusChange"
                />
                <span>{{ option.label }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="fr">
          <label for="ledger-overdue-group">Số ngày quá hạn</label>
          <div class="ctl">
            <div
              v-if="fieldErrors.overdue_group"
              class="field-error"
              role="alert"
            >
              {{ fieldErrors.overdue_group }}
            </div>
            <select
              id="ledger-overdue-group"
              v-model="form.overdue_group"
              name="overdue_group"
              :class="{ 'has-error': Boolean(fieldErrors.overdue_group) }"
              :disabled="loading || !form.statuses.includes('overdue')"
            >
              <option value="">-- Tất cả --</option>
              <option value="1-3">1–3 ngày</option>
              <option value="4-7">4–7 ngày</option>
              <option value="8-14">8–14 ngày</option>
              <option value=">14">Trên 14 ngày</option>
            </select>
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
          <router-link to="/admin/loans/create" class="btn">Mượn sách</router-link>
          <button
            type="button"
            class="btn"
            :disabled="loading"
            @click="handleReset"
          >
            Đặt lại
          </button>
          <router-link to="/admin" class="btn">← Trang chủ</router-link>
        </div>
      </form>

      <div class="cnt-row">
        <p class="count">Số phiếu tìm thấy: {{ pagination.total }}</p>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th class="nw">STT</th>
              <th>Sách</th>
              <th>Bạn đọc</th>
              <th class="nw">Ngày mượn</th>
              <th class="nw">Hạn trả</th>
              <th class="nw">Ngày trả</th>
              <th class="num nw">Gia hạn</th>
              <th class="nw">Tình trạng</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="9" class="empty-cell">
                Đang tải dữ liệu sổ cái...
              </td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="9" class="empty-cell">
                Không có phiếu mượn nào phù hợp điều kiện lọc.
              </td>
            </tr>
            <tr v-for="(item, index) in items" v-else :key="item.id">
              <td class="nw">
                {{ (pagination.page - 1) * pagination.per_page + index + 1 }}
              </td>
              <td>
                <div>{{ item.book_name }}</div>
                <div v-if="item.book_isbn" class="cell-sub">
                  ISBN {{ item.book_isbn }}
                </div>
                <LoanNote v-if="item.description" :text="item.description" />
              </td>
              <td>{{ item.user_display }}</td>
              <td class="nw">{{ item.borrowed_date }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td class="nw">{{ item.return_actual_date || '—' }}</td>
              <td class="num nw">{{ item.renew_count }}</td>
              <td class="nw">
                <span :class="statusTagClass(item)">
                  {{ item.status_label }}
                </span>
              </td>
              <td class="act">
                <template v-if="item.return_actual_date === null">
                  <button
                    type="button"
                    class="btn pri"
                    :disabled="loading || actionLoading"
                    @click="openReturnDialog(item)"
                  >
                    Trả
                  </button>
                  <button
                    v-if="item.can_renew"
                    type="button"
                    class="btn"
                    :disabled="loading || actionLoading"
                    @click="openRenewDialog(item)"
                  >
                    Gia hạn
                  </button>
                </template>
                <span v-else class="muted-dash">—</span>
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
        :disabled="loading"
        @change="handlePageChange"
      />
    </section>

    <ConfirmDialog
      v-model:open="confirmDialog.open"
      :title="confirmDialog.title"
      :message="confirmDialog.message"
      :confirm-text="confirmDialog.confirmText"
      :danger="false"
      :loading="actionLoading"
      @confirm="handleDialogConfirm"
      @cancel="handleDialogCancel"
    />
  </main>
</template>

<script setup>
import { onBeforeUnmount, reactive, ref, watch } from 'vue';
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

const STATUS_OPTIONS = [
  { value: 'borrowing', label: 'Đang mượn' },
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'returned', label: 'Đã trả' },
];
const ALL_STATUSES = STATUS_OPTIONS.map((option) => option.value);
const DEFAULT_STATUSES = ['borrowing', 'overdue'];
// Giá trị gộp / giá trị cũ vẫn có thể nằm trong liên kết tới Sổ cái.
const STATUS_ALIASES = {
  active: DEFAULT_STATUSES,
  all: ALL_STATUSES,
  returned_late: ['returned'],
};
const ALLOWED_OVERDUE_GROUPS = ['', '1-3', '4-7', '8-14', '>14'];

function readQueryString(value) {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : '';
  }
  return typeof value === 'string' ? value : '';
}

function parseStatuses(rawValue) {
  const selected = rawValue
    .split(',')
    .map((part) => part.trim())
    .flatMap((part) => STATUS_ALIASES[part] ?? [part]);
  const statuses = ALL_STATUSES.filter((value) => selected.includes(value));
  return statuses.length > 0 ? statuses : [...DEFAULT_STATUSES];
}

function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const dateObj = new Date(Date.UTC(year, month - 1, day));
  return (
    dateObj.getUTCFullYear() === year &&
    dateObj.getUTCMonth() === month - 1 &&
    dateObj.getUTCDate() === day
  );
}

const loading = ref(false);
const actionLoading = ref(false);
const generalError = ref('');
const actionSuccess = ref('');

const form = reactive({
  statuses: [...DEFAULT_STATUSES],
  overdue_group: '',
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const appliedFilters = reactive({
  statuses: [...DEFAULT_STATUSES],
  overdue_group: '',
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const fieldErrors = reactive({
  status: '',
  overdue_group: '',
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const items = ref([]);
const pagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const confirmDialog = reactive({
  open: false,
  action: '',
  targetItem: null,
  title: '',
  message: '',
  confirmText: 'Xác nhận',
});

function statusTagClass(item) {
  switch (item?.status_code) {
    case 'borrowing':
      return 'tg ok';
    case 'overdue':
      return 'tg qh';
    case 'returned_late':
      return 'tg mot';
    case 'returned':
    default:
      return 'tg ok';
  }
}

function clearErrors() {
  generalError.value = '';
  fieldErrors.status = '';
  fieldErrors.overdue_group = '';
  fieldErrors.book = '';
  fieldErrors.reader = '';
  fieldErrors.from_date = '';
  fieldErrors.to_date = '';
}

function clearListState({ resetPage = false } = {}) {
  items.value = [];
  pagination.total = 0;
  pagination.total_pages = 1;
  if (resetPage) {
    pagination.page = 1;
  }
}

async function handleAuthError(err) {
  const status = err?.code ?? err?.status;
  if (status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (status === 403) {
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

function applyStateFromRouteQuery(queryObj) {
  const nextStatuses = parseStatuses(readQueryString(queryObj.status));

  const rawGroup = readQueryString(queryObj.overdue_group).trim();
  const nextGroup =
    nextStatuses.includes('overdue') && ALLOWED_OVERDUE_GROUPS.includes(rawGroup)
      ? rawGroup
      : '';

  const nextBook = readQueryString(queryObj.book);
  const nextReader = readQueryString(queryObj.reader);
  const nextFromDate = readQueryString(queryObj.from_date);
  const nextToDate = readQueryString(queryObj.to_date);

  const nextPerPageRaw = Number(readQueryString(queryObj.per_page));
  const nextPerPage = nextPerPageRaw === 20 ? 20 : 10;
  const nextPageRaw = Number(readQueryString(queryObj.page));
  const nextPage =
    Number.isInteger(nextPageRaw) && nextPageRaw >= 1 ? nextPageRaw : 1;

  form.statuses = [...nextStatuses];
  form.overdue_group = nextGroup;
  form.book = nextBook;
  form.reader = nextReader;
  form.from_date = nextFromDate;
  form.to_date = nextToDate;

  appliedFilters.statuses = nextStatuses;
  appliedFilters.overdue_group = nextGroup;
  appliedFilters.book = nextBook.trim();
  appliedFilters.reader = nextReader.trim();
  appliedFilters.from_date = nextFromDate.trim();
  appliedFilters.to_date = nextToDate.trim();

  clearListState();
  pagination.page = nextPage;
  pagination.per_page = nextPerPage;
}

function validateFilters(filtersObj) {
  let valid = true;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!ALLOWED_OVERDUE_GROUPS.includes(filtersObj.overdue_group)) {
    fieldErrors.overdue_group = 'Nhóm quá hạn không hợp lệ.';
    valid = false;
  }
  if ([...filtersObj.book].length > 100) {
    fieldErrors.book = 'Từ khóa sách tối đa 100 ký tự.';
    valid = false;
  }
  if ([...filtersObj.reader].length > 100) {
    fieldErrors.reader = 'Từ khóa bạn đọc tối đa 100 ký tự.';
    valid = false;
  }
  if (filtersObj.from_date) {
    if (!datePattern.test(filtersObj.from_date)) {
      fieldErrors.from_date = 'Ngày mượn từ không đúng định dạng YYYY-MM-DD.';
      valid = false;
    } else if (!isValidCalendarDate(filtersObj.from_date)) {
      fieldErrors.from_date = 'Ngày mượn từ không phải ngày hợp lệ.';
      valid = false;
    }
  }
  if (filtersObj.to_date) {
    if (!datePattern.test(filtersObj.to_date)) {
      fieldErrors.to_date = 'Ngày mượn đến không đúng định dạng YYYY-MM-DD.';
      valid = false;
    } else if (!isValidCalendarDate(filtersObj.to_date)) {
      fieldErrors.to_date = 'Ngày mượn đến không phải ngày hợp lệ.';
      valid = false;
    }
  }
  if (
    valid &&
    filtersObj.from_date &&
    filtersObj.to_date &&
    filtersObj.from_date > filtersObj.to_date
  ) {
    fieldErrors.to_date =
      'Ngày mượn từ phải trước hoặc bằng ngày mượn đến.';
    valid = false;
  }

  return valid;
}

let lastSyncedFullPath = '';
let isUnmounted = false;
let activeRequestId = 0;

async function syncUrlQuery() {
  if (isUnmounted || route.path !== '/admin/ledger') {
    return;
  }
  const query = {
    status: appliedFilters.statuses.join(','),
    page: String(pagination.page),
    per_page: String(pagination.per_page),
  };
  if (appliedFilters.overdue_group) {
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

  const targetLocation = { path: '/admin/ledger', query };
  const resolvedFullPath = router.resolve(targetLocation).fullPath;
  if (resolvedFullPath === route.fullPath) {
    return;
  }
  lastSyncedFullPath = resolvedFullPath;
  await router.replace(targetLocation);
}

async function fetchLedger({ preserveMessages = false } = {}) {
  clearErrors();
  if (!preserveMessages) {
    actionSuccess.value = '';
  }

  if (!validateFilters(appliedFilters)) {
    clearListState({ resetPage: true });
    return;
  }

  const requestId = ++activeRequestId;
  loading.value = true;

  const query = {
    status: appliedFilters.statuses.join(','),
    overdue_group: appliedFilters.overdue_group,
    book: appliedFilters.book,
    reader: appliedFilters.reader,
    from_date: appliedFilters.from_date,
    to_date: appliedFilters.to_date,
    page: pagination.page,
    per_page: pagination.per_page,
  };

  try {
    const res = await apiRequest('ledger.php', {
      method: 'GET',
      query,
    });

    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }

    const data = res.data || {};
    items.value = Array.isArray(data.items) ? data.items : [];

    if (data.pagination && typeof data.pagination === 'object') {
      pagination.page = Number(data.pagination.page) || 1;
      pagination.per_page = Number(data.pagination.per_page) || 10;
      pagination.total = Number(data.pagination.total) || 0;
      pagination.total_pages = Number(data.pagination.total_pages) || 1;
    }

    await syncUrlQuery();
  } catch (err) {
    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }
    if (await handleAuthError(err)) {
      return;
    }

    clearListState({ resetPage: true });

    const serverErrors =
      err?.errors && typeof err.errors === 'object' ? err.errors : {};
    let hasFieldError = false;
    for (const key of [
      'status',
      'overdue_group',
      'book',
      'reader',
      'from_date',
      'to_date',
    ]) {
      if (serverErrors[key]) {
        fieldErrors[key] = String(serverErrors[key]);
        hasFieldError = true;
      }
    }
    if (!hasFieldError) {
      generalError.value =
        err?.message || 'Không thể tải dữ liệu sổ cái.';
    }
  } finally {
    if (!isUnmounted && requestId === activeRequestId) {
      loading.value = false;
    }
  }
}

function handleStatusChange() {
  if (!form.statuses.includes('overdue')) {
    form.overdue_group = '';
  }
}

function handleSearch() {
  clearErrors();
  actionSuccess.value = '';

  // Bỏ chọn hết tình trạng = không lọc theo tình trạng.
  if (form.statuses.length === 0) {
    form.statuses = [...ALL_STATUSES];
  }

  const nextFilters = {
    statuses: ALL_STATUSES.filter((value) => form.statuses.includes(value)),
    overdue_group: form.overdue_group,
    book: form.book.trim(),
    reader: form.reader.trim(),
    from_date: form.from_date.trim(),
    to_date: form.to_date.trim(),
  };

  if (!validateFilters(nextFilters)) {
    return;
  }

  appliedFilters.statuses = nextFilters.statuses;
  appliedFilters.overdue_group = nextFilters.overdue_group;
  appliedFilters.book = nextFilters.book;
  appliedFilters.reader = nextFilters.reader;
  appliedFilters.from_date = nextFilters.from_date;
  appliedFilters.to_date = nextFilters.to_date;
  pagination.page = 1;
  fetchLedger();
}

function handleReset() {
  actionSuccess.value = '';
  form.statuses = [...DEFAULT_STATUSES];
  form.overdue_group = '';
  form.book = '';
  form.reader = '';
  form.from_date = '';
  form.to_date = '';

  appliedFilters.statuses = [...DEFAULT_STATUSES];
  appliedFilters.overdue_group = '';
  appliedFilters.book = '';
  appliedFilters.reader = '';
  appliedFilters.from_date = '';
  appliedFilters.to_date = '';
  pagination.page = 1;

  fetchLedger();
}

function handlePageChange({ page, perPage }) {
  if (loading.value) return;
  pagination.page = page;
  pagination.per_page = perPage;
  fetchLedger();
}

function openReturnDialog(item) {
  if (loading.value || actionLoading.value || item.return_actual_date !== null) {
    return;
  }
  confirmDialog.action = 'return';
  confirmDialog.targetItem = item;
  confirmDialog.title = 'Xác nhận trả sách';
  confirmDialog.message = `Xác nhận bạn đọc ${item.user_name} trả sách ${item.book_name}?`;
  if (item.overdue_days > 0) {
    confirmDialog.message += `\nTrả muộn ${item.overdue_days} ngày`;
  }
  if (item.description) {
    confirmDialog.message += `\nTình trạng lúc mượn: ${item.description}`;
  }
  confirmDialog.confirmText = 'Trả';
  confirmDialog.open = true;
}

function openRenewDialog(item) {
  if (
    loading.value ||
    actionLoading.value ||
    !item.can_renew ||
    item.return_actual_date !== null
  ) {
    return;
  }
  confirmDialog.action = 'renew';
  confirmDialog.targetItem = item;
  confirmDialog.title = 'Xác nhận gia hạn phiếu mượn';
  confirmDialog.message = `Gia hạn sách ${item.book_name} đến ${item.new_return_plan_date}?`;
  confirmDialog.confirmText = 'Gia hạn';
  confirmDialog.open = true;
}

function handleDialogCancel() {
  if (actionLoading.value) return;
  confirmDialog.open = false;
  confirmDialog.action = '';
  confirmDialog.targetItem = null;
}

async function handleDialogConfirm() {
  if (actionLoading.value || !confirmDialog.targetItem) return;

  const action = confirmDialog.action;
  const target = confirmDialog.targetItem;

  actionLoading.value = true;
  generalError.value = '';
  actionSuccess.value = '';

  try {
    await ensureCsrfToken();

    const res = await apiRequest('ledger.php', {
      method: 'POST',
      query: { action },
      body: { id: target.id },
      csrfToken: authStore.csrfToken,
    });

    if (isUnmounted) return;

    const updatedTx = res?.data?.transaction;
    if (action === 'return') {
      actionSuccess.value =
        res?.message || `Đã xác nhận trả sách cho phiếu #${target.id}.`;
    } else if (action === 'renew') {
      const newDue = updatedTx?.return_plan_date
        ? ` (hạn mới: ${updatedTx.return_plan_date})`
        : '';
      actionSuccess.value = `${
        res?.message || `Gia hạn phiếu #${target.id} thành công.`
      }${newDue}`;
    }

    confirmDialog.open = false;
    confirmDialog.action = '';
    confirmDialog.targetItem = null;

    // Cập nhật tại chỗ để thủ thư thấy tình trạng mới của dòng vừa thao tác.
    const rowIndex = items.value.findIndex((item) => item.id === target.id);
    if (updatedTx && rowIndex !== -1) {
      items.value[rowIndex] = updatedTx;
    } else {
      await fetchLedger({ preserveMessages: true });
    }
  } catch (err) {
    if (isUnmounted) return;
    confirmDialog.open = false;
    confirmDialog.action = '';
    confirmDialog.targetItem = null;

    if (await handleAuthError(err)) {
      return;
    }

    const status = err?.code ?? err?.status;
    if (status === 409 || status === 422) {
      generalError.value =
        err?.message || 'Trạng thái phiếu mượn đã thay đổi trước đó.';
      await fetchLedger({ preserveMessages: true });
      generalError.value =
        err?.message || 'Trạng thái phiếu mượn đã thay đổi trước đó.';
    } else {
      generalError.value =
        err?.message ||
        (action === 'return'
          ? 'Không thể xác nhận trả sách. Vui lòng thử lại.'
          : 'Không thể gia hạn phiếu mượn. Vui lòng thử lại.');
    }
  } finally {
    if (!isUnmounted) {
      actionLoading.value = false;
    }
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;
  activeRequestId += 1;
});

watch(
  () => route.fullPath,
  (newFullPath) => {
    if (route.path !== '/admin/ledger') {
      return;
    }
    if (lastSyncedFullPath && newFullPath === lastSyncedFullPath) {
      lastSyncedFullPath = '';
      return;
    }
    lastSyncedFullPath = '';
    applyStateFromRouteQuery(route.query);
    fetchLedger();
  },
  { immediate: true }
);
</script>

<style scoped>
.checkbox-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
}

.checkbox-inline input {
  width: 15px;
  height: 15px;
  margin: 0;
}

.muted-dash {
  color: var(--muted);
}
</style>
