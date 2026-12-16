<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>SỔ MƯỢN TRẢ</h3>

      <div v-if="actionSuccess" class="alert alert-success" role="status">
        {{ actionSuccess }}
      </div>

      <div v-if="generalError" class="alert alert-error" role="alert">
        {{ generalError }}
      </div>

      <!-- Overdue quick filter pills -->
      <div class="overdue-bar" role="group" aria-label="Lọc nhanh nhóm quá hạn">
        <span class="overdue-bar-label">
          Nhóm quá hạn (tổng {{ overdueCounts.total_overdue }}):
        </span>
        <button
          v-for="pill in overduePills"
          :key="pill.value || 'all'"
          type="button"
          class="overdue-pill"
          :class="{
            active: appliedFilters.overdue_group === pill.value,
            danger: pill.value !== '' && pill.count > 0,
          }"
          :disabled="loading"
          @click="handleOverdueGroupClick(pill.value)"
        >
          <span>{{ pill.label }}</span>
          <span class="pill-cnt">{{ pill.count }}</span>
        </button>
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
              placeholder="Mã bạn đọc hoặc họ tên"
              :class="{ 'has-error': Boolean(fieldErrors.reader) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label for="ledger-status">Trạng thái</label>
          <div class="ctl">
            <div v-if="fieldErrors.status" class="field-error" role="alert">
              {{ fieldErrors.status }}
            </div>
            <select
              id="ledger-status"
              v-model="form.status"
              name="status"
              :class="{ 'has-error': Boolean(fieldErrors.status) }"
              :disabled="loading"
              @change="handleStatusSelectChange"
            >
              <option value="active">Đang mượn &amp; Quá hạn</option>
              <option value="borrowing">Đang mượn đúng hạn</option>
              <option value="overdue">Quá hạn</option>
              <option value="returned">Đã trả đúng hạn</option>
              <option value="returned_late">Đã trả muộn</option>
              <option value="all">Tất cả</option>
            </select>
          </div>
        </div>

        <div class="fr">
          <label for="ledger-overdue-group">Nhóm quá hạn</label>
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
              :disabled="loading"
            >
              <option value="">Tất cả</option>
              <option value="1-3">Quá hạn 1–3 ngày ({{ overdueCounts['1-3'] }})</option>
              <option value="4-7">Quá hạn 4–7 ngày ({{ overdueCounts['4-7'] }})</option>
              <option value="8-14">Quá hạn 8–14 ngày ({{ overdueCounts['8-14'] }})</option>
              <option value=">14">Quá hạn &gt;14 ngày ({{ overdueCounts['>14'] }})</option>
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
        <p class="count">Tổng số phiếu phù hợp: {{ pagination.total }}</p>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th class="nw">Phiếu</th>
              <th>Sách</th>
              <th>Bạn đọc</th>
              <th class="nw">Ngày mượn</th>
              <th class="nw">Hạn trả</th>
              <th class="nw">Ngày trả thực tế</th>
              <th class="num nw">Gia hạn</th>
              <th class="nw">Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="9" class="empty-cell">
                Đang tải dữ liệu sổ mượn trả...
              </td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="9" class="empty-cell">
                Không có phiếu mượn nào phù hợp điều kiện lọc.
              </td>
            </tr>
            <tr v-for="item in items" v-else :key="item.id">
              <td class="nw">#{{ item.id }}</td>
              <td>
                <div>{{ item.book_name }}</div>
                <div v-if="item.book_isbn" class="cell-sub">
                  ISBN: {{ item.book_isbn }}
                </div>
              </td>
              <td>
                <div>{{ item.user_display }}</div>
                <div class="cell-sub">{{ item.user_type_label }}</div>
              </td>
              <td class="nw">{{ item.borrowed_date }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td class="nw">{{ item.return_actual_date || '—' }}</td>
              <td class="num nw">
                {{ item.renew_count }} / {{ item.max_renew }}
              </td>
              <td class="nw">
                <span :class="statusTagClass(item)">
                  {{ statusTagText(item) }}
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
                    Trả sách
                  </button>
                  <button
                    type="button"
                    class="btn"
                    :disabled="!item.can_renew || loading || actionLoading"
                    :title="
                      !item.can_renew
                        ? item.renew_block_reason || 'Không thể gia hạn'
                        : 'Gia hạn phiếu mượn'
                    "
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
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ConfirmDialog from '../../components/ConfirmDialog.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const ALLOWED_STATUSES = [
  'active',
  'borrowing',
  'overdue',
  'returned',
  'returned_late',
  'all',
];
const ALLOWED_OVERDUE_GROUPS = ['', '1-3', '4-7', '8-14', '>14'];

function readQueryString(value) {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : '';
  }
  return typeof value === 'string' ? value : '';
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
  status: 'active',
  overdue_group: '',
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const appliedFilters = reactive({
  status: 'active',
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

const overdueCounts = reactive({
  '1-3': 0,
  '4-7': 0,
  '8-14': 0,
  '>14': 0,
  total_overdue: 0,
});

const confirmDialog = reactive({
  open: false,
  action: '',
  targetItem: null,
  title: '',
  message: '',
  confirmText: 'Xác nhận',
});

const overduePills = computed(() => [
  { value: '', label: 'Tất cả', count: overdueCounts.total_overdue },
  { value: '1-3', label: '1–3 ngày', count: overdueCounts['1-3'] },
  { value: '4-7', label: '4–7 ngày', count: overdueCounts['4-7'] },
  { value: '8-14', label: '8–14 ngày', count: overdueCounts['8-14'] },
  { value: '>14', label: '>14 ngày', count: overdueCounts['>14'] },
]);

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
      return 'tg huy';
  }
}

function statusTagText(item) {
  if (item?.status_code === 'overdue') {
    const days = Number(item.overdue_days ?? item.days_diff ?? 0);
    return `Quá ${days} ngày`;
  }
  return item?.status_label || 'Đã trả';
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
    await router.push('/user');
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
  const rawStatus = readQueryString(queryObj.status).trim();
  const nextStatus = ALLOWED_STATUSES.includes(rawStatus) ? rawStatus : 'active';

  const rawGroup = readQueryString(queryObj.overdue_group).trim();
  const nextGroup = ALLOWED_OVERDUE_GROUPS.includes(rawGroup) ? rawGroup : '';

  const nextBook = readQueryString(queryObj.book);
  const nextReader = readQueryString(queryObj.reader);
  const nextFromDate = readQueryString(queryObj.from_date);
  const nextToDate = readQueryString(queryObj.to_date);

  const nextPerPageRaw = Number(readQueryString(queryObj.per_page));
  const nextPerPage = nextPerPageRaw === 20 ? 20 : 10;
  const nextPageRaw = Number(readQueryString(queryObj.page));
  const nextPage =
    Number.isInteger(nextPageRaw) && nextPageRaw >= 1 ? nextPageRaw : 1;

  form.status = nextStatus;
  form.overdue_group = nextGroup;
  form.book = nextBook;
  form.reader = nextReader;
  form.from_date = nextFromDate;
  form.to_date = nextToDate;

  appliedFilters.status = nextStatus;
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

  if (!ALLOWED_STATUSES.includes(filtersObj.status)) {
    fieldErrors.status = 'Trạng thái lọc không hợp lệ.';
    valid = false;
  }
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
      'Ngày mượn đến phải lớn hơn hoặc bằng ngày mượn từ.';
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
    status: appliedFilters.status,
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
    status: appliedFilters.status,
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

    if (data.overdue_counts && typeof data.overdue_counts === 'object') {
      overdueCounts['1-3'] = Number(data.overdue_counts['1-3']) || 0;
      overdueCounts['4-7'] = Number(data.overdue_counts['4-7']) || 0;
      overdueCounts['8-14'] = Number(data.overdue_counts['8-14']) || 0;
      overdueCounts['>14'] = Number(data.overdue_counts['>14']) || 0;
      overdueCounts.total_overdue =
        Number(data.overdue_counts.total_overdue) || 0;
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
        err?.message || 'Không thể tải dữ liệu sổ mượn trả.';
    }
  } finally {
    if (!isUnmounted && requestId === activeRequestId) {
      loading.value = false;
    }
  }
}

function handleStatusSelectChange() {
  if (
    form.status === 'borrowing' ||
    form.status === 'returned' ||
    form.status === 'returned_late'
  ) {
    form.overdue_group = '';
  }
}

function handleOverdueGroupClick(groupValue) {
  if (loading.value) return;
  form.overdue_group = groupValue;
  appliedFilters.overdue_group = groupValue;

  if (
    groupValue !== '' &&
    !['active', 'overdue', 'all'].includes(appliedFilters.status)
  ) {
    form.status = 'overdue';
    appliedFilters.status = 'overdue';
  }

  pagination.page = 1;
  fetchLedger();
}

function handleSearch() {
  clearErrors();
  actionSuccess.value = '';

  const nextFilters = {
    status: form.status,
    overdue_group: form.overdue_group,
    book: form.book.trim(),
    reader: form.reader.trim(),
    from_date: form.from_date.trim(),
    to_date: form.to_date.trim(),
  };

  if (!validateFilters(nextFilters)) {
    return;
  }

  appliedFilters.status = nextFilters.status;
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
  form.status = 'active';
  form.overdue_group = '';
  form.book = '';
  form.reader = '';
  form.from_date = '';
  form.to_date = '';

  appliedFilters.status = 'active';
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
  confirmDialog.message = `Xác nhận bạn đọc ${item.user_display} đã trả sách "${item.book_name}" (phiếu #${item.id})?`;
  confirmDialog.confirmText = 'Xác nhận trả sách';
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
  confirmDialog.message = `Gia hạn phiếu #${item.id} — sách "${item.book_name}" cho bạn đọc ${item.user_display} (hạn hiện tại: ${item.return_plan_date})?`;
  confirmDialog.confirmText = 'Xác nhận gia hạn';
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

    await fetchLedger({ preserveMessages: true });
  } catch (err) {
    if (isUnmounted) return;
    confirmDialog.open = false;
    confirmDialog.action = '';
    confirmDialog.targetItem = null;

    if (await handleAuthError(err)) {
      return;
    }

    const status = err?.code ?? err?.status;
    if (status === 409) {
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
.overdue-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  margin: 0 0 16px;
  background: var(--sky-xl);
  border: 1px solid var(--line);
  border-radius: 6px;
}

.overdue-bar-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--sky-d);
  margin-right: 4px;
}

.overdue-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 14px;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--ink);
  font: 12px "Segoe UI", Arial, sans-serif;
  cursor: pointer;
}

.overdue-pill:hover:not(:disabled) {
  background: var(--sky-l);
  border-color: var(--sky);
}

.overdue-pill.danger {
  border-color: var(--danger-line);
  color: var(--danger);
}

.overdue-pill.active {
  background: var(--sky);
  border-color: var(--sky);
  color: #fff;
  font-weight: 600;
}

.overdue-pill.active.danger {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}

.overdue-pill:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.pill-cnt {
  display: inline-block;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: rgba(23, 50, 77, 0.08);
  text-align: center;
  font-weight: 600;
}

.overdue-pill.active .pill-cnt {
  background: rgba(255, 255, 255, 0.25);
}

.muted-dash {
  color: var(--muted);
}
</style>
