<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>
        CHI TIẾT LỊCH SỬ MƯỢN —
        {{ targetType === 'book' ? 'THEO SÁCH' : 'THEO BẠN ĐỌC' }}
      </h3>

      <div v-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <template v-if="target">
        <div class="detail-summary">
          <p class="detail-summary-title">
            <template v-if="targetType === 'book'">
              {{ target.name }}
            </template>
            <template v-else>
              {{ target.display_name }}
            </template>
          </p>

          <div v-if="targetType === 'book'" class="detail-summary-meta">
            <span>Thể loại: <strong>{{ target.category_name }}</strong></span>
            <span>Tác giả: <strong>{{ target.author }}</strong></span>
            <span>ISBN: <strong>{{ target.isbn || '(chưa có)' }}</strong></span>
            <span v-if="target.shelf">Vị trí kệ: <strong>{{ target.shelf }}</strong></span>
            <span>Số lượt mượn: <strong>{{ summary.borrow_count }}</strong></span>
            <span>Đang mượn: <strong>{{ summary.borrowing_count }}</strong></span>
            <span>Trả muộn: <strong>{{ summary.late_return_count }}</strong></span>
          </div>

          <div v-else class="detail-summary-meta">
            <span>Loại: <strong>{{ target.type_label }}</strong></span>
            <span>Email: <strong>{{ target.email }}</strong></span>
            <span>Số lượt mượn: <strong>{{ summary.borrow_count }}</strong></span>
            <span>Đang mượn: <strong>{{ summary.borrowing_count }}</strong></span>
            <span>Trả muộn: <strong>{{ summary.late_return_count }}</strong></span>
          </div>
        </div>

        <div class="detail-filter-bar">
          <div>
            <span>Khoảng ngày mượn: <strong>{{ dateRangeLabel }}</strong></span>
            <span v-if="targetType === 'book' && activeFilters.reader">
              · Lọc bạn đọc: <strong>{{ activeFilters.reader }}</strong>
            </span>
            <span v-if="targetType === 'user' && activeFilters.book">
              · Lọc sách: <strong>{{ activeFilters.book }}</strong>
            </span>
          </div>

          <button
            v-if="hasRestrictingFilters"
            type="button"
            class="btn"
            :disabled="loading"
            @click="handleShowAllHistory"
          >
            Xem toàn bộ lịch sử
          </button>
        </div>

        <div class="table-wrap">
          <table class="lst">
            <thead>
              <tr>
                <th>{{ targetType === 'book' ? 'Bạn đọc' : 'Sách' }}</th>
                <th class="nw">Ngày mượn</th>
                <th class="nw">Hạn trả</th>
                <th class="nw">Ngày trả</th>
                <th class="num nw">Gia hạn</th>
                <th class="nw">Tình trạng</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="loading">
                <td colspan="6" class="empty-cell">
                  Đang tải danh sách phiếu mượn...
                </td>
              </tr>
              <tr v-else-if="items.length === 0">
                <td colspan="6" class="empty-cell">
                  Không có phiếu mượn nào trong khoảng thời gian đã chọn.
                </td>
              </tr>
              <tr v-for="item in items" v-else :key="item.id">
                <td v-if="targetType === 'book'">
                  <div>{{ item.user_display }}</div>
                  <div class="cell-sub">{{ item.user_type_label }}</div>
                </td>
                <td v-else>
                  <div>{{ item.book_name }}</div>
                  <div class="cell-sub">{{ item.category_name }}</div>
                </td>
                <td class="nw">{{ item.borrowed_date }}</td>
                <td class="nw">{{ item.return_plan_date }}</td>
                <td class="nw">{{ item.return_actual_date || '—' }}</td>
                <td class="num">{{ item.renew_count }}</td>
                <td class="nw">
                  <span class="tg" :class="statusTagClass(item.status_code)">
                    {{ item.status_label }}
                  </span>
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
      </template>

      <div v-else-if="loading" class="alert alert-info">
        Đang tải chi tiết lịch sử mượn...
      </div>

      <div class="btns l">
        <router-link :to="backToHistoryRoute" class="btn pri">
          ← Quay lại Lịch sử mượn
        </router-link>
        <router-link to="/admin" class="btn">Trang chủ</router-link>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const props = defineProps({
  targetType: {
    type: String,
    required: true,
    validator: (v) => v === 'book' || v === 'user',
  },
});

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const errorMessage = ref('');
const target = ref(null);
const items = ref([]);

const summary = reactive({
  borrow_count: 0,
  borrowing_count: 0,
  late_return_count: 0,
});

const activeFilters = reactive({
  book: '',
  reader: '',
  from_date: '',
  to_date: '',
});

const pagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

function readQueryString(value) {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : '';
  }
  return typeof value === 'string' ? value : '';
}

const targetId = computed(() => {
  return props.targetType === 'book'
    ? String(route.params.bookId || '').trim()
    : String(route.params.userId || '').trim();
});

const dateRangeLabel = computed(() => {
  if (activeFilters.from_date && activeFilters.to_date) {
    return `${activeFilters.from_date} đến ${activeFilters.to_date}`;
  }
  if (activeFilters.from_date) {
    return `Từ ${activeFilters.from_date}`;
  }
  if (activeFilters.to_date) {
    return `Đến ${activeFilters.to_date}`;
  }
  return 'Toàn bộ thời gian';
});

const hasRestrictingFilters = computed(() => {
  return Boolean(
    activeFilters.from_date ||
      activeFilters.to_date ||
      (props.targetType === 'book' && activeFilters.reader) ||
      (props.targetType === 'user' && activeFilters.book)
  );
});

const backToHistoryRoute = computed(() => {
  const query = {};
  const backMode = readQueryString(route.query.back_mode);
  query.mode = backMode === 'user' || backMode === 'book' ? backMode : props.targetType;

  if (Object.prototype.hasOwnProperty.call(route.query, 'from_date')) {
    query.from_date = readQueryString(route.query.from_date);
  }
  if (Object.prototype.hasOwnProperty.call(route.query, 'to_date')) {
    query.to_date = readQueryString(route.query.to_date);
  }

  const backBook = readQueryString(route.query.back_book);
  const backReader = readQueryString(route.query.back_reader);
  const backPage = readQueryString(route.query.back_page);
  const backPerPage = readQueryString(route.query.back_per_page);

  if (backBook) query.book = backBook;
  if (backReader) query.reader = backReader;
  if (backPage) query.page = backPage;
  if (backPerPage) query.per_page = backPerPage;

  return {
    path: '/admin/history',
    query,
  };
});

function statusTagClass(statusCode) {
  if (statusCode === 'overdue') return 'qh';
  if (statusCode === 'returned') return 'ok';
  if (statusCode === 'returned_late') return 'mot';
  return 'info';
}

let activeRequestId = 0;

onBeforeUnmount(() => {
  activeRequestId += 1;
});

async function fetchDetail({ allTime = false } = {}) {
  const requestId = ++activeRequestId;
  errorMessage.value = '';

  if (!/^[1-9]\d*$/.test(targetId.value)) {
    target.value = null;
    items.value = [];
    loading.value = false;
    errorMessage.value =
      props.targetType === 'book'
        ? 'Mã đầu sách không hợp lệ.'
        : 'Mã bạn đọc không hợp lệ.';
    return;
  }

  loading.value = true;

  const query = {
    page: pagination.page,
    per_page: pagination.per_page,
  };

  if (props.targetType === 'book') {
    query.book_id = targetId.value;
  } else {
    query.user_id = targetId.value;
  }

  if (allTime) {
    query.from_date = '';
    query.to_date = '';
  } else {
    const hasFrom = Object.prototype.hasOwnProperty.call(route.query, 'from_date');
    const hasTo = Object.prototype.hasOwnProperty.call(route.query, 'to_date');
    if (hasFrom || hasTo) {
      query.from_date = readQueryString(route.query.from_date);
      query.to_date = readQueryString(route.query.to_date);
    }
    if (props.targetType === 'book') {
      const readerFilter = readQueryString(route.query.reader);
      if (readerFilter) query.reader = readerFilter;
    } else {
      const bookFilter = readQueryString(route.query.book);
      if (bookFilter) query.book = bookFilter;
    }
  }

  try {
    const res = await apiRequest('ledger_history.php', {
      method: 'GET',
      query,
    });

    if (requestId !== activeRequestId) {
      return;
    }

    const data = res.data || {};
    target.value = data.target || null;
    items.value = Array.isArray(data.items) ? data.items : [];

    summary.borrow_count = Number(data.summary?.borrow_count) || 0;
    summary.borrowing_count = Number(data.summary?.borrowing_count) || 0;
    summary.late_return_count = Number(data.summary?.late_return_count) || 0;

    activeFilters.book = data.filters?.book || '';
    activeFilters.reader = data.filters?.reader || '';
    activeFilters.from_date = data.filters?.from_date || '';
    activeFilters.to_date = data.filters?.to_date || '';

    pagination.page = Number(data.pagination?.page) || 1;
    pagination.per_page = Number(data.pagination?.per_page) || 10;
    pagination.total = Number(data.pagination?.total) || 0;
    pagination.total_pages = Number(data.pagination?.total_pages) || 1;
  } catch (err) {
    if (requestId !== activeRequestId) {
      return;
    }
    if (err?.code === 401) {
      authStore.clearSession();
      await router.push('/login');
      return;
    }
    if (err?.code === 403) {
      await router.push('/user');
      return;
    }
    target.value = null;
    items.value = [];
    errorMessage.value = err?.message || 'Không thể tải chi tiết lịch sử mượn.';
  } finally {
    if (requestId === activeRequestId) {
      loading.value = false;
    }
  }
}

const viewingAllTime = ref(false);

function handleShowAllHistory() {
  viewingAllTime.value = true;
  pagination.page = 1;
  fetchDetail({ allTime: true });
}

function handlePageChange({ page, perPage }) {
  if (loading.value) {
    return;
  }
  pagination.page = page;
  pagination.per_page = perPage;
  fetchDetail({ allTime: viewingAllTime.value });
}

function resetDetailState() {
  target.value = null;
  items.value = [];
  summary.borrow_count = 0;
  summary.borrowing_count = 0;
  summary.late_return_count = 0;
  activeFilters.book = '';
  activeFilters.reader = '';
  activeFilters.from_date = '';
  activeFilters.to_date = '';
  pagination.total = 0;
  pagination.total_pages = 1;
}

watch(
  () => [props.targetType, targetId.value, route.fullPath],
  (nextValues, prevValues) => {
    if (
      route.name !== 'admin-history-book-detail' &&
      route.name !== 'admin-history-user-detail'
    ) {
      return;
    }
    const targetChanged =
      !prevValues ||
      nextValues[0] !== prevValues[0] ||
      nextValues[1] !== prevValues[1];
    if (targetChanged) {
      resetDetailState();
    }
    viewingAllTime.value = false;
    pagination.page = 1;
    fetchDetail({ allTime: false });
  },
  { immediate: true }
);
</script>
