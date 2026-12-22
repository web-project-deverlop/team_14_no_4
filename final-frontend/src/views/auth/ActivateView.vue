<template>
  <div class="activate-page">
    <AppHeader />

    <main class="page-stage">
      <section class="blk">
        <h3>{{ heading }}</h3>

        <div v-if="loading" class="activate-loading" role="status">
          <span class="spinner" aria-hidden="true"></span>
          <span>Đang kiểm tra liên kết kích hoạt...</span>
        </div>

        <template v-else>
          <p class="msg" :role="state === 'success' ? 'status' : 'alert'">{{ message }}</p>
          <p v-if="state === 'success'" class="center">
            <router-link to="/login">Đăng nhập</router-link>
          </p>
          <p v-else-if="state === 'expired'" class="center">
            <router-link to="/register">Đăng ký</router-link>
          </p>
        </template>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import { apiRequest } from '../../services/api';

const route = useRoute();

const loading = ref(true);
const state = ref('invalid');
const message = ref('');

const INVALID_MESSAGE = 'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.';

const HEADINGS = {
  success: 'THÀNH CÔNG',
  invalid: 'LIÊN KẾT KHÔNG HỢP LỆ',
  expired: 'LIÊN KẾT HẾT HẠN',
};

const heading = computed(() =>
  loading.value ? 'KÍCH HOẠT EMAIL' : HEADINGS[state.value] || 'KÍCH HOẠT EMAIL'
);

onMounted(async () => {
  const rawToken = route.query.token;
  const token = Array.isArray(rawToken)
    ? String(rawToken[0] || '').trim()
    : String(rawToken || '').trim();

  if (!token) {
    state.value = 'invalid';
    message.value = INVALID_MESSAGE;
    loading.value = false;
    return;
  }

  try {
    const res = await apiRequest('activate.php', {
      method: 'GET',
      query: { token },
    });
    state.value = res?.data?.state || 'success';
    message.value =
      res?.message || 'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.';
  } catch (err) {
    const code = err?.code ?? err?.status;
    if (code === 410) {
      state.value = 'expired';
      message.value =
        err?.message || 'Liên kết kích hoạt đã hết hạn. Vui lòng đăng ký lại.';
    } else if (code === 400) {
      state.value = 'invalid';
      message.value = err?.message || INVALID_MESSAGE;
    } else {
      // Loi mang / may chu: chua biet lien ket co hop le hay khong.
      state.value = 'error';
      message.value =
        err?.message || 'Không thể kiểm tra liên kết kích hoạt. Vui lòng thử lại.';
    }
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.activate-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 18px 8px;
  color: var(--muted);
  font-size: 13px;
}

.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid var(--line);
  border-top-color: var(--sky);
  border-radius: 50%;
  animation: activate-spin 0.8s linear infinite;
}

@keyframes activate-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
