<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>LỊCH SỬ MƯỢN</h3>
        <div class="page-head-actions">
          <router-link to="/admin" class="btn">Trang chủ</router-link>
        </div>
      </div>

      <form novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="history-book">Sách</label>
          <div class="ctl">
            <div v-if="fieldErrors.book" class="field-error" role="alert">
              {{ fieldErrors.book }}
            </div>
            <input
              id="history-book"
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
          <label for="history-reader">Bạn đọc</label>
          <div class="ctl">
            <div v-if="fieldErrors.reader" class="field-error" role="alert">
              {{ fieldErrors.reader }}
            </div>
            <input
              id="history-reader"
              v-model="form.reader"
              type="text"
              name="reader"
              maxlength="100"
              placeholder="Mã hoặc tên"
              :class="{ 'has-error': Boolean(fieldErrors.reader) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label for="history-from-date">Ngày mượn từ</label>
          <div class="ctl">
            <div v-if="fieldErrors.from_date" class="field-error" role="alert">
              {{ fieldErrors.from_date }}
            </div>
            <input
              id="history-from-date"
              v-model="form.from_date"
              type="date"
              name="from_date"
              :class="{ 'has-error': Boolean(fieldErrors.from_date) }"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label for="history-to-date">Ngày mượn đến</label>
          <div class="ctl">
            <div v-if="fieldErrors.to_date" class="field-error" role="alert">
              {{ fieldErrors.to_date }}
            </div>
            <input
              id="history-to-date"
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
        </div>
      </form>

      <div v-if="generalError" class="alert alert-error alert-dismissible" role="alert">
        <span>{{ generalError }}</span>
        <button
          type="button"
          class="alert-close"
          aria-label="Đóng thông báo lỗi"
          @click="generalError = ''"
        >
          ×
        </button>
      </div>

      <div class="cnt-row">
        <p class="count">{{ countLabel }}</p>
        <label for="history-mode">
          Hiển thị
          <select
            id="history-mode"
            :value="mode"
            :disabled="loading"
            @change="handleModeChange"
          >
            <option value="book">Theo sách</option>
            <option value="user">Theo bạn đọc</option>
          </select>
        </label>
      </div>

      <div class="table-wrap">
        <table v-if="renderedMode === 'book'" class="lst">
          <thead>
            <tr>
              <th>Tên sách</th>
              <th>Thể loại</th>
              <th class="num">Số lượt mượn</th>
              <th class="num">Đang mượn</th>
              <th class="num">Trả muộn</th>
              <th class="nw">Mượn gần nhất</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="7" class="empty-cell">
                Đang tải dữ liệu lịch sử mượn...
              </td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="7" class="empty-cell">
                Không có đầu sách nào có lượt mượn phù hợp điều kiện lọc.
              </td>
            </tr>
            <tr v-for="item in items" v-else :key="`book-${item.book_id}`">
              <td>
                <div>{{ item.book_name }}</div>
                <div v-if="item.isbn" class="cell-sub">
                  ISBN {{ item.isbn }}
                </div>
              </td>
              <td>{{ item.category_name }}</td>
              <td class="num">{{ item.borrow_count }}</td>
              <td class="num">{{ item.borrowing_count }}</td>
              <td class="num">{{ item.late_return_count }}</td>
              <td class="nw">{{ item.last_borrowed_date }}</td>
              <td class="act">
                <router-link v-slot="{ href }" :to="buildBookDetailRoute(item.book_id)" custom>
                  <a :href="href" class="btn" @click.exact.prevent="openDetail('book', item.book_id)">
                    Chi tiết
                  </a>
                </router-link>
              </td>
            </tr>
          </tbody>
        </table>

        <table v-else class="lst">
          <thead>
            <tr>
              <th>Bạn đọc</th>
              <th>Loại</th>
              <th class="num">Số lượt mượn</th>
              <th class="num">Đang mượn</th>
              <th class="num">Trả muộn</th>
              <th class="nw">Mượn gần nhất</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="7" class="empty-cell">
                Đang tải dữ liệu lịch sử mượn...
              </td>
            </tr>
            <tr v-else-if="items.length === 0">
              <td colspan="7" class="empty-cell">
                Không có bạn đọc nào có lượt mượn phù hợp điều kiện lọc.
              </td>
            </tr>
            <tr v-for="item in items" v-else :key="`user-${item.user_id}`">
              <td>{{ item.user_display }}</td>
              <td class="nw">{{ item.user_type_label }}</td>
              <td class="num">{{ item.borrow_count }}</td>
              <td class="num">{{ item.borrowing_count }}</td>
              <td class="num">{{ item.late_return_count }}</td>
              <td class="nw">{{ item.last_borrowed_date }}</td>
              <td class="act">
                <router-link v-slot="{ href }" :to="buildUserDetailRoute(item.user_id)" custom>
                  <a :href="href" class="btn" @click.exact.prevent="openDetail('user', item.user_id)">
                    Chi tiết
                  </a>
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
        :disabled="loading"
        @change="handlePageChange"
      />
    </section>
  </main>

  <DetailDialog :open="detail !== null" title="CHI TIẾT LỊCH SỬ MƯỢN" @close="detail = null">
    <HistoryDetail v-bind="detail" />
  </DetailDialog>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import DetailDialog from '../../components/DetailDialog.vue';
import HistoryDetail from '../../components/HistoryDetail.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

function formatLocalDate(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultDateRange() {
  const today = new Date();
  const from = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());
  return {
    from_date: formatLocalDate(from),
    to_date: formatLocalDate(today),
  };
}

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

const mode = ref('book');
const renderedMode = ref('book');
const loading = ref(false);
const generalError = ref('');

const form = reactive({
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const appliedFilters = reactive({
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const fieldErrors = reactive({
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

const countLabel = computed(() => {
  if (renderedMode.value === 'user') {
    return `Số bạn đọc có lượt mượn: ${pagination.total}`;
  }
  return `Số đầu sách có lượt mượn: ${pagination.total}`;
});

function clearErrors() {
  generalError.value = '';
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

function applyStateFromRouteQuery(queryObj) {
  const defaultRange = getDefaultDateRange();
  const hasDateQuery =
    Object.prototype.hasOwnProperty.call(queryObj, 'from_date') ||
    Object.prototype.hasOwnProperty.call(queryObj, 'to_date');

  const nextMode = readQueryString(queryObj.mode) === 'user' ? 'user' : 'book';
  const nextPerPageRaw = Number(readQueryString(queryObj.per_page));
  const nextPerPage = nextPerPageRaw === 20 ? 20 : 10;
  const nextPageRaw = Number(readQueryString(queryObj.page));
  const nextPage = Number.isInteger(nextPageRaw) && nextPageRaw >= 1 ? nextPageRaw : 1;

  const nextBook = readQueryString(queryObj.book);
  const nextReader = readQueryString(queryObj.reader);
  const nextFromDate = hasDateQuery ? readQueryString(queryObj.from_date) : defaultRange.from_date;
  const nextToDate = hasDateQuery ? readQueryString(queryObj.to_date) : defaultRange.to_date;

  mode.value = nextMode;
  renderedMode.value = nextMode;

  form.book = nextBook;
  form.reader = nextReader;
  form.from_date = nextFromDate;
  form.to_date = nextToDate;

  appliedFilters.book = nextBook.trim();
  appliedFilters.reader = nextReader.trim();
  appliedFilters.from_date = nextFromDate.trim();
  appliedFilters.to_date = nextToDate.trim();

  clearListState();
  pagination.page = nextPage;
  pagination.per_page = nextPerPage;

  return { hasDateQuery };
}

function validateFilters(filtersObj, { checkDates = true } = {}) {
  let valid = true;
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if ([...filtersObj.book].length > 100) {
    fieldErrors.book = 'Từ khóa sách tối đa 100 ký tự.';
    valid = false;
  }
  if ([...filtersObj.reader].length > 100) {
    fieldErrors.reader = 'Từ khóa bạn đọc tối đa 100 ký tự.';
    valid = false;
  }

  if (!checkDates) {
    return valid;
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
    fieldErrors.to_date = 'Ngày mượn đến phải lớn hơn hoặc bằng ngày mượn từ.';
    valid = false;
  }

  return valid;
}

let lastSyncedFullPath = '';
let isUnmounted = false;

async function syncUrlQuery() {
  if (isUnmounted || route.path !== '/admin/history') {
    return;
  }
  const query = {
    mode: mode.value,
    from_date: appliedFilters.from_date,
    to_date: appliedFilters.to_date,
    page: String(pagination.page),
    per_page: String(pagination.per_page),
  };
  if (appliedFilters.book) {
    query.book = appliedFilters.book;
  }
  if (appliedFilters.reader) {
    query.reader = appliedFilters.reader;
  }
  const targetLocation = { path: '/admin/history', query };
  const resolvedFullPath = router.resolve(targetLocation).fullPath;
  if (resolvedFullPath === route.fullPath) {
    return;
  }
  lastSyncedFullPath = resolvedFullPath;
  await router.replace(targetLocation);
}

let activeRequestId = 0;

onBeforeUnmount(() => {
  isUnmounted = true;
  activeRequestId += 1;
});

async function fetchSummary({ useDefaultServerRange = false } = {}) {
  clearErrors();

  if (!validateFilters(appliedFilters, { checkDates: !useDefaultServerRange })) {
    clearListState({ resetPage: true });
    return;
  }

  const requestId = ++activeRequestId;
  loading.value = true;

  const query = {
    mode: mode.value,
    page: pagination.page,
    per_page: pagination.per_page,
  };

  if (appliedFilters.book) {
    query.book = appliedFilters.book;
  }
  if (appliedFilters.reader) {
    query.reader = appliedFilters.reader;
  }
  if (!useDefaultServerRange) {
    query.from_date = appliedFilters.from_date;
    query.to_date = appliedFilters.to_date;
  }

  try {
    const res = await apiRequest('ledger_history.php', {
      method: 'GET',
      query,
    });

    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }

    const data = res.data || {};
    const resolvedMode =
      data.mode === 'book' || data.mode === 'user' ? data.mode : mode.value;
    mode.value = resolvedMode;
    renderedMode.value = resolvedMode;
    items.value = Array.isArray(data.items) ? data.items : [];

    if (data.filters && typeof data.filters === 'object') {
      const serverFrom = data.filters.from_date ?? '';
      const serverTo = data.filters.to_date ?? '';
      appliedFilters.from_date = serverFrom;
      appliedFilters.to_date = serverTo;
      if (useDefaultServerRange) {
        form.from_date = serverFrom;
        form.to_date = serverTo;
      }
    }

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
    if (err?.code === 401) {
      authStore.clearSession();
      await router.push('/login');
      return;
    }
    if (err?.code === 403) {
      await router.push(DENIED_ROUTE);
      return;
    }

    clearListState({ resetPage: true });

    const serverErrors = err?.errors && typeof err.errors === 'object' ? err.errors : {};
    let hasFieldError = false;
    for (const key of ['book', 'reader', 'from_date', 'to_date']) {
      if (serverErrors[key]) {
        fieldErrors[key] = String(serverErrors[key]);
        hasFieldError = true;
      }
    }
    if (!hasFieldError) {
      generalError.value = err?.message || 'Không thể tải dữ liệu lịch sử mượn.';
    }
  } finally {
    if (!isUnmounted && requestId === activeRequestId) {
      loading.value = false;
    }
  }
}

function handleSearch() {
  clearErrors();
  const nextFilters = {
    book: form.book.trim(),
    reader: form.reader.trim(),
    from_date: form.from_date.trim(),
    to_date: form.to_date.trim(),
  };

  if (!validateFilters(nextFilters)) {
    return;
  }

  appliedFilters.book = nextFilters.book;
  appliedFilters.reader = nextFilters.reader;
  appliedFilters.from_date = nextFilters.from_date;
  appliedFilters.to_date = nextFilters.to_date;
  pagination.page = 1;
  fetchSummary();
}

function handleReset() {
  const freshRange = getDefaultDateRange();
  form.book = '';
  form.reader = '';
  form.from_date = freshRange.from_date;
  form.to_date = freshRange.to_date;

  appliedFilters.book = '';
  appliedFilters.reader = '';
  appliedFilters.from_date = freshRange.from_date;
  appliedFilters.to_date = freshRange.to_date;
  pagination.page = 1;

  fetchSummary({ useDefaultServerRange: true });
}

function handleModeChange(event) {
  const nextMode = event.target.value === 'user' ? 'user' : 'book';
  if (nextMode === mode.value) {
    return;
  }
  mode.value = nextMode;
  renderedMode.value = nextMode;
  clearListState({ resetPage: true });
  fetchSummary();
}

function handlePageChange({ page, perPage }) {
  if (loading.value) {
    return;
  }
  pagination.page = page;
  pagination.per_page = perPage;
  fetchSummary();
}

const detail = ref(null); // sách hoặc bạn đọc đang mở popup chi tiết

function openDetail(targetType, id) {
  const other = targetType === 'book' ? 'reader' : 'book';
  const filters = {
    from_date: appliedFilters.from_date,
    to_date: appliedFilters.to_date,
  };
  if (appliedFilters[other]) {
    filters[other] = appliedFilters[other];
  }
  detail.value = { targetType, targetId: String(id), filters };
}

function buildBackContextQuery() {
  const query = {
    from_date: appliedFilters.from_date,
    to_date: appliedFilters.to_date,
    back_mode: mode.value,
    back_page: String(pagination.page),
    back_per_page: String(pagination.per_page),
  };
  if (appliedFilters.book) {
    query.back_book = appliedFilters.book;
  }
  if (appliedFilters.reader) {
    query.back_reader = appliedFilters.reader;
  }
  return query;
}

function buildBookDetailRoute(bookId) {
  const query = buildBackContextQuery();
  if (appliedFilters.reader) {
    query.reader = appliedFilters.reader;
  }
  return {
    name: 'admin-history-book-detail',
    params: { bookId },
    query,
  };
}

function buildUserDetailRoute(userId) {
  const query = buildBackContextQuery();
  if (appliedFilters.book) {
    query.book = appliedFilters.book;
  }
  return {
    name: 'admin-history-user-detail',
    params: { userId },
    query,
  };
}

watch(
  () => route.fullPath,
  (newFullPath) => {
    if (route.path !== '/admin/history') {
      return;
    }
    if (lastSyncedFullPath && newFullPath === lastSyncedFullPath) {
      lastSyncedFullPath = '';
      return;
    }
    lastSyncedFullPath = '';
    const { hasDateQuery } = applyStateFromRouteQuery(route.query);
    fetchSummary({ useDefaultServerRange: !hasDateQuery });
  },
  { immediate: true }
);
</script>
