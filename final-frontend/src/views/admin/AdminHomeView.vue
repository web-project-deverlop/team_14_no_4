<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>TRANG CHỦ (ADMIN)</h3>

      <div class="menu">
        <div class="menu-group">
          <h4>Thể loại</h4>
          <div class="menu-links">
            <router-link to="/admin/categories">
              <span>Tìm kiếm</span>
              <span class="milestone-badge t2">T2</span>
            </router-link>
            <router-link to="/admin/categories/create">
              <span>Thêm mới</span>
              <span class="milestone-badge t2">T2</span>
            </router-link>
          </div>
        </div>

        <div class="menu-group">
          <h4>Sách</h4>
          <div class="menu-links">
            <router-link to="/admin/books">
              <span>Tìm kiếm</span>
              <span class="milestone-badge t2">T4</span>
            </router-link>
            <router-link to="/admin/books/create">
              <span>Thêm mới</span>
              <span class="milestone-badge t2">T4</span>
            </router-link>
          </div>
        </div>

        <div class="menu-group">
          <h4>Người dùng</h4>
          <div class="menu-links">
            <router-link to="/admin/users">
              <span>Tìm kiếm</span>
              <span class="milestone-badge t2">T4</span>
            </router-link>
            <router-link to="/admin/users/create">
              <span>Thêm mới</span>
              <span class="milestone-badge t2">T4</span>
            </router-link>
          </div>
        </div>

        <div class="menu-group">
          <h4>Mượn / trả</h4>
          <div class="menu-links">
            <router-link to="/admin/loans/create">
              <span>Mượn sách</span>
              <span class="milestone-badge t2">T4</span>
            </router-link>
            <router-link to="/admin/ledger">
              <span>Sổ cái</span>
              <span class="milestone-badge t2">T4</span>
            </router-link>
          </div>
        </div>

        <div class="menu-group">
          <h4>Lịch sử mượn</h4>
          <div class="menu-links">
            <router-link to="/admin/history">
              <span>Xem lịch sử</span>
              <span class="milestone-badge t2">T2</span>
            </router-link>
          </div>
        </div>
      </div>
    </section>

    <section class="blk">
      <div class="dash-head">
        <h3>TỔNG QUAN HỆ THỐNG</h3>
        <button
          type="button"
          class="btn"
          :disabled="loading"
          @click="fetchDashboard"
        >
          {{ loading ? 'Đang tải...' : 'Làm mới' }}
        </button>
      </div>

      <div v-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <div class="kpi-grid" aria-label="Chỉ số tổng quan thư viện">
        <div class="kpi-card">
          <div class="kpi-label">Tổng số sách</div>
          <div class="kpi-value">{{ kpi.total_book_titles }} đầu sách</div>
          <div class="kpi-sub">{{ kpi.total_book_copies }} bản</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Đang mượn</div>
          <div class="kpi-value">{{ kpi.currently_borrowed }}</div>
          <div class="kpi-sub">Phiếu mượn chưa trả</div>
        </div>

        <div class="kpi-card" :class="{ 'kpi-danger': kpi.overdue_count > 0 }">
          <div class="kpi-label">Quá hạn</div>
          <div class="kpi-value">{{ kpi.overdue_count }}</div>
          <div class="kpi-sub">
            <router-link to="/admin/ledger?status=overdue">
              Xem sổ cái quá hạn
            </router-link>
          </div>
        </div>

        <div class="kpi-card" :class="{ 'kpi-warn': kpi.due_in_3_days > 0 }">
          <div class="kpi-label">Đến hạn trong 3 ngày</div>
          <div class="kpi-value">{{ kpi.due_in_3_days }}</div>
          <div class="kpi-sub">Cần theo dõi sắp đến hạn</div>
        </div>
      </div>

      <div class="overdue-head">
        <h4 class="sub">Top 5 phiếu quá hạn lâu nhất</h4>
        <router-link to="/admin/ledger?status=overdue" class="btn">
          Xem tất cả quá hạn →
        </router-link>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>Sách</th>
              <th>Bạn đọc</th>
              <th class="nw">Ngày mượn</th>
              <th class="nw">Hạn trả</th>
              <th class="num nw">Gia hạn</th>
              <th class="nw">Quá hạn</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && topOverdue.length === 0">
              <td colspan="6" class="empty-cell">
                Đang tải dữ liệu tổng quan...
              </td>
            </tr>
            <tr v-else-if="topOverdue.length === 0">
              <td colspan="6" class="empty-cell">
                Không có phiếu mượn nào đang quá hạn.
              </td>
            </tr>
            <tr v-for="item in topOverdue" v-else :key="item.id">
              <td>
                <router-link
                  :to="`/admin/history/book/${item.book_id}`"
                  class="table-link"
                >
                  {{ item.book_name }}
                </router-link>
                <div v-if="item.book_isbn" class="cell-sub">
                  ISBN: {{ item.book_isbn }}
                </div>
              </td>
              <td>
                <router-link
                  :to="`/admin/history/user/${item.user_id}`"
                  class="table-link"
                >
                  {{ item.user_display }}
                </router-link>
                <div v-if="item.user_type_label" class="cell-sub">
                  {{ item.user_type_label }}
                </div>
              </td>
              <td class="nw">{{ item.borrowed_date }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td class="num nw">{{ item.renew_count }}</td>
              <td class="nw">
                <span class="tg qh">Quá hạn {{ item.overdue_days }} ngày</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const loading = ref(false);
const errorMessage = ref('');

const kpi = reactive({
  total_book_titles: 0,
  total_book_copies: 0,
  currently_borrowed: 0,
  overdue_count: 0,
  due_in_3_days: 0,
});

const topOverdue = ref([]);

let isUnmounted = false;
let activeRequestId = 0;

onBeforeUnmount(() => {
  isUnmounted = true;
  activeRequestId += 1;
});

async function fetchDashboard() {
  errorMessage.value = '';
  const requestId = ++activeRequestId;
  loading.value = true;

  try {
    const res = await apiRequest('dashboard.php', {
      method: 'GET',
    });

    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }

    const data = res?.data || {};
    const kpiData = data.kpi || {};
    kpi.total_book_titles = Number(kpiData.total_book_titles) || 0;
    kpi.total_book_copies = Number(kpiData.total_book_copies) || 0;
    kpi.currently_borrowed = Number(kpiData.currently_borrowed) || 0;
    kpi.overdue_count = Number(kpiData.overdue_count) || 0;
    kpi.due_in_3_days = Number(kpiData.due_in_3_days) || 0;

    topOverdue.value = Array.isArray(data.top_overdue) ? data.top_overdue : [];
  } catch (err) {
    if (isUnmounted || requestId !== activeRequestId) {
      return;
    }
    const code = err?.code ?? err?.status;
    if (code === 401) {
      authStore.clearSession();
      await router.push('/login');
      return;
    }
    if (code === 403) {
      await router.push('/user');
      return;
    }
    errorMessage.value = err?.message || 'Không thể tải dữ liệu tổng quan hệ thống.';
  } finally {
    if (!isUnmounted && requestId === activeRequestId) {
      loading.value = false;
    }
  }
}

onMounted(() => {
  fetchDashboard();
});
</script>

<style scoped>
.dash-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 10px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--line);
}

.dash-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--sky-d);
  letter-spacing: 0.02em;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
  font-size: 20px;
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

.overdue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin: 8px 0 8px;
}

.overdue-head h4.sub {
  margin: 0;
}

.table-link {
  font-weight: 600;
  text-decoration: none;
}

.table-link:hover {
  text-decoration: underline;
}
</style>
