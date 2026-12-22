<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>TRANG CHỦ (ADMIN)</h3>

      <div class="menu">
        <div>
          <h4>Thể loại</h4>
          <router-link to="/admin/categories">Tìm kiếm</router-link>
          <router-link to="/admin/categories/create">Thêm mới</router-link>
          <router-link to="/admin/categories?mode=edit">Sửa</router-link>
        </div>

        <div>
          <h4>Sách</h4>
          <router-link to="/admin/books">Tìm kiếm</router-link>
          <router-link to="/admin/books/create">Thêm mới</router-link>
          <router-link to="/admin/books?mode=edit">Sửa</router-link>
        </div>

        <div>
          <h4>Người dùng</h4>
          <router-link to="/admin/users">Tìm kiếm</router-link>
          <router-link to="/admin/users/create">Thêm mới</router-link>
          <router-link to="/admin/users?mode=edit">Sửa</router-link>
        </div>

        <div>
          <h4>Mượn / trả</h4>
          <router-link to="/admin/loans/create">Mượn sách</router-link>
          <router-link to="/admin/ledger">Sổ cái</router-link>
        </div>

        <div>
          <h4>Lịch sử mượn</h4>
          <router-link to="/admin/history">Xem lịch sử</router-link>
        </div>
      </div>

      <h4 class="sub">Tổng quan hôm nay<template v-if="today"> ({{ today }})</template></h4>

      <div v-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <div class="kpis" aria-label="Tổng quan hôm nay">
        <div class="kpi">
          <div class="k">Đầu sách</div>
          <div class="v">{{ kpi.total_book_titles }}</div>
          <div class="d">{{ kpi.total_book_copies }} cuốn</div>
        </div>
        <div class="kpi">
          <div class="k">Đang được mượn</div>
          <div class="v">{{ kpi.currently_borrowed }}</div>
          <div class="d">phiếu chưa trả</div>
        </div>
        <div class="kpi">
          <div class="k">Quá hạn</div>
          <div class="v">
            <router-link to="/admin/ledger?status=overdue">{{ kpi.overdue_count }}</router-link>
          </div>
          <div class="d">phiếu</div>
        </div>
        <div class="kpi">
          <div class="k">Đến hạn trong 3 ngày</div>
          <div class="v">{{ kpi.due_in_3_days }}</div>
          <div class="d">phiếu</div>
        </div>
      </div>

      <h4 class="sub">Phiếu quá hạn lâu nhất</h4>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>Bạn đọc</th>
              <th>Sách</th>
              <th>Hạn trả</th>
              <th>Quá hạn</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading">
              <td colspan="4" class="empty-cell">Đang tải dữ liệu tổng quan...</td>
            </tr>
            <tr v-else-if="topOverdue.length === 0">
              <td colspan="4" class="empty-cell">
                {{ errorMessage ? 'Chưa tải được dữ liệu.' : 'Không có phiếu mượn nào đang quá hạn.' }}
              </td>
            </tr>
            <tr v-for="item in topOverdue" v-else :key="item.id">
              <td>{{ item.user_display }}</td>
              <td>{{ item.book_name }}</td>
              <td class="nw">{{ item.return_plan_date }}</td>
              <td><span class="tg qh">{{ item.overdue_days }} ngày</span></td>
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
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const loading = ref(false);
const errorMessage = ref('');
const today = ref('');

const kpi = reactive({
  total_book_titles: '–',
  total_book_copies: '–',
  currently_borrowed: '–',
  overdue_count: '–',
  due_in_3_days: '–',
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
    today.value = String(data.today || '');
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
      await router.push(DENIED_ROUTE);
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
