<template>
  <div class="activate-page">
    <AppHeader />

    <main class="page-stage narrow">
      <section class="blk">
        <h3>USER &gt; KÍCH HOẠT EMAIL</h3>

        <div v-if="loading" class="activate-loading" role="status">
          <span class="spinner" aria-hidden="true"></span>
          <span>Đang kiểm tra liên kết kích hoạt...</span>
        </div>

        <template v-else-if="state === 'success'">
          <div class="alert alert-success" role="status">
            {{ message }}
          </div>
          <div class="btns">
            <router-link to="/login" class="btn pri">Đăng nhập</router-link>
          </div>
        </template>

        <template v-else-if="state === 'expired'">
          <div class="alert alert-error" role="alert">
            {{ message }}
          </div>
          <div class="btns">
            <router-link to="/register" class="btn pri">
              Đăng ký lại
            </router-link>
          </div>
        </template>

        <template v-else>
          <div class="alert alert-error" role="alert">
            {{ message }}
          </div>
          <div class="btns">
            <router-link to="/login" class="btn">
              Về trang đăng nhập
            </router-link>
          </div>
        </template>
      </section>
    </main>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import { apiRequest } from '../../services/api';

const route = useRoute();

const loading = ref(true);
const state = ref('invalid');
const message = ref('');

onMounted(async () => {
  const rawToken = route.query.token;
  const token = Array.isArray(rawToken)
    ? String(rawToken[0] || '').trim()
    : String(rawToken || '').trim();

  if (!token) {
    state.value = 'invalid';
    message.value = 'Liên kết kích hoạt không hợp lệ hoặc thiếu mã kích hoạt.';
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
      message.value = err?.message || 'Liên kết kích hoạt đã hết hạn.';
    } else {
      state.value = 'invalid';
      message.value = err?.message || 'Liên kết kích hoạt không hợp lệ.';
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
