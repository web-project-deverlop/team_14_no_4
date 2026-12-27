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
              <span class="milestone-badge t4">T4</span>
            </router-link>
            <router-link to="/admin/books/create">
              <span>Thêm mới</span>
              <span class="milestone-badge t4">T4</span>
            </router-link>
          </div>
        </div>

        <div class="menu-group">
          <h4>Người dùng</h4>
          <div class="menu-links">
            <div class="menu-disabled" aria-disabled="true">
              <span>Tìm kiếm</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
            <div class="menu-disabled" aria-disabled="true">
              <span>Thêm mới</span>
              <span class="milestone-badge future">Mốc T4</span>
            </div>
          </div>
        </div>

        <div class="menu-group">
          <h4>Mượn / trả</h4>
          <div class="menu-links">
            <router-link to="/admin/loans/create">
              <span>Mượn sách</span>
              <span class="milestone-badge t4">T4</span>
            </router-link>
            <router-link to="/admin/ledger">
              <span>Sổ cái</span>
              <span class="milestone-badge t4">T4</span>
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

    <!-- Tong quan hom nay (T5) -->
    <section class="blk">
      <div class="dash-head">
        <h3>TỔNG QUAN HÔM NAY</h3>
        <span v-if="dashboard.today" class="hint">Ngày {{ dashboard.today }}</span>
      </div>

      <div v-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <div class="kpi-grid kpi-grid-4">
        <router-link to="/admin/books" class="kpi-card kpi-link">
          <div class="kpi-label">Đầu sách / Tổng số cuốn</div>
          <div class="kpi-value">
            {{ dashboard.kpis.book_titles }} / {{ dashboard.kpis.book_copies }}
          </div>
          <div class="kpi-sub">Quản lý kho sách →</div>
        </router-link>

        <router-link to="/admin/ledger" class="kpi-card kpi-link">
          <div class="kpi-label">Đang được mượn</div>
          <div class="kpi-value">{{ dashboard.kpis.borrowing_count }}</div>
          <div class="kpi-sub">Phiếu chưa trả tại Sổ cái →</div>
        </router-link>

        <router-link
          :to="{ path: '/admin/ledger', query: { status: 'overdue' } }"
          class="kpi-card kpi-link"
          :class="{ 'kpi-danger': dashboard.kpis.overdue_count > 0 }"
        >
          <div class="kpi-label">Quá hạn</div>
          <div class="kpi-value">{{ dashboard.kpis.overdue_count }}</div>
          <div class="kpi-sub" :class="{ 'kpi-sub-danger': dashboard.kpis.overdue_count > 0 }">
            Xem phiếu quá hạn tại Sổ cái →
          </div>
        </router-link>

        <router-link
          :to="{ path: '/admin/ledger', query: { status: 'borrowing' } }"
          class="kpi-card kpi-link"
          :class="{ 'kpi-warn': dashboard.kpis.due_soon_count > 0 }"
        >
          <div class="kpi-label">Đến hạn trong 3 ngày tới</div>
          <div class="kpi-value">{{ dashboard.kpis.due_soon_count }}</div>
          <div class="kpi-sub">Phiếu sắp đến hạn trả →</div>
        </router-link>
      </div>

      <div class="dash-table-head">
        <h4 class="sub" style="margin: 0">Phiếu quá hạn lâu nhất (Top 5)</h4>
        <router-link
          :to="{ path: '/admin/ledger', query: { status: 'overdue' } }"
          class="btn"
        >
          Xem tất cả tại Sổ cái
        </router-link>
      </div>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>Bạn đọc</th>
              <th>Sách</th>
              <th class="nw">Hạn trả</th>
              <th class="nw">Số ngày quá hạn</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="4" class="empty-cell">Đang tải số liệu tổng quan...</td>
            </tr>
            <tr v-else-if="dashboard.top_overdue.length === 0">
              <td colspan="4" class="empty-cell">Hiện không có phiếu mượn nào quá hạn.</td>
            </tr>
            <tr v-for="item in dashboard.top_overdue" v-else :key="item.id">
              <td>
                <div>{{ item.user_display }}</div>
                <div class="cell-sub">{{ item.user_type_label }}</div>
              </td>
              <td>
                <div>{{ item.book_name }}</div>
                <div v-if="item.book_isbn" class="cell-sub">ISBN {{ item.book_isbn }}</div>
              </td>
              <td class="nw">{{ item.return_plan_date }}</td>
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
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const loading = ref(false);
const errorMessage = ref('');

const dashboard = reactive({
  today: '',
  kpis: {
    book_titles: 0,
    book_copies: 0,
    borrowing_count: 0,
    overdue_count: 0,
    due_soon_count: 0,
  },
  top_overdue: [],
});

async function loadDashboard() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const res = await apiRequest('dashboard.php', { method: 'GET' });
    const data = res?.data ?? {};
    dashboard.today = data.today || '';

    const k = data.kpis ?? {};
    dashboard.kpis.book_titles = Number(k.book_titles) || 0;
    dashboard.kpis.book_copies = Number(k.book_copies) || 0;
    dashboard.kpis.borrowing_count = Number(k.borrowing_count) || 0;
    dashboard.kpis.overdue_count = Number(k.overdue_count) || 0;
    dashboard.kpis.due_soon_count = Number(k.due_soon_count) || 0;

    dashboard.top_overdue = Array.isArray(data.top_overdue) ? data.top_overdue : [];
  } catch (err) {
    if (err?.status === 401) {
      authStore.clearSession();
      await router.push('/login');
      return;
    }
    if (err?.status === 403) {
      await router.push('/user');
      return;
    }
    errorMessage.value = err?.message || 'Không thể tải tổng quan hôm nay.';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadDashboard();
});
</script>

<style scoped>
.dash-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--line);
}

.dash-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--sky-d);
  letter-spacing: 0.02em;
}

.dash-table-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin: 18px 0 10px;
}
</style>
