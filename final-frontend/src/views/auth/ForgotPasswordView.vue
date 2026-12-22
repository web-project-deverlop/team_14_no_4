<template>
  <div class="forgot-password-page">
    <AppHeader />

    <main class="page-stage">
      <section class="blk">
        <template v-if="!submitted">
          <h3>QUÊN MẬT KHẨU (USER)</h3>

          <div v-if="generalError" class="alert alert-error" role="alert">
            {{ generalError }}
          </div>

          <form novalidate @submit.prevent="handleSubmit">
            <div class="fr">
              <label for="forgot-email">Email</label>
              <div class="ctl">
                <div v-if="fieldErrors.email" class="field-error" role="alert">
                  {{ fieldErrors.email }}
                </div>
                <input
                  id="forgot-email"
                  v-model="email"
                  type="email"
                  name="email"
                  autocomplete="email"
                  :class="{ 'has-error': Boolean(fieldErrors.email) }"
                  :disabled="submitting"
                />
              </div>
            </div>

            <div class="btns">
              <button type="submit" class="btn pri" :disabled="submitting">
                {{ submitting ? 'Đang gửi...' : 'Gửi yêu cầu' }}
              </button>
            </div>
            <p class="center"><router-link to="/login">Đăng nhập</router-link></p>
          </form>
        </template>

        <template v-else>
          <h3>QUÊN MẬT KHẨU — ĐÃ GHI NHẬN</h3>

          <p class="msg" role="status">{{ successMessage }}</p>
          <p class="center"><router-link to="/login">Đăng nhập</router-link></p>
        </template>
      </section>
    </main>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import AppHeader from '../../components/AppHeader.vue';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const email = ref('');
const submitting = ref(false);
const submitted = ref(false);
const generalError = ref('');
const successMessage = ref('');
const fieldErrors = reactive({
  email: '',
});

function clearErrors() {
  generalError.value = '';
  fieldErrors.email = '';
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function handleSubmit() {
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('auth.php', {
      method: 'POST',
      query: { action: 'forgot_password' },
      body: { email: email.value.trim() },
      csrfToken: authStore.csrfToken,
    });

    successMessage.value =
      res?.message ||
      'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.';
    submitted.value = true;
  } catch (err) {
    const code = err?.code ?? err?.status;
    if (code === 429) {
      generalError.value = err?.message || 'Vui lòng thử lại sau.';
    } else if (code === 422) {
      const serverErrors =
        err?.errors && typeof err.errors === 'object' ? err.errors : {};
      if (serverErrors.email) {
        fieldErrors.email = String(serverErrors.email);
      } else {
        generalError.value =
          err?.message || 'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.';
      }
    } else {
      generalError.value =
        err?.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}
</script>
