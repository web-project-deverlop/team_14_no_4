<template>
  <div class="login-page">
    <header class="app-header">
      <div class="app-brand">
        <span class="app-brand-badge" aria-hidden="true">TV</span>
        <span>Quản lý Thư viện</span>
      </div>
    </header>

    <main class="page-stage">
      <section class="blk">
        <h3>ĐĂNG NHẬP</h3>

        <div v-if="denied" class="alert alert-error" role="alert">
          Bạn không có quyền truy cập màn hình này. Hãy đăng nhập bằng tài khoản phù hợp hoặc
          <router-link to="/">về trang chủ của bạn</router-link>.
        </div>

        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleSubmit">
          <div class="fr">
            <label for="login-input">Người dùng</label>
            <div class="ctl">
              <div v-if="fieldErrors.login" class="field-error" role="alert">
                {{ fieldErrors.login }}
              </div>
              <input
                id="login-input"
                v-model="login"
                type="text"
                name="login"
                autocomplete="username"
                :class="{ 'has-error': Boolean(fieldErrors.login) }"
                :disabled="submitting"
              />
            </div>
          </div>

          <div class="fr">
            <label for="password-input">Mật khẩu</label>
            <div class="ctl">
              <div v-if="fieldErrors.password" class="field-error" role="alert">
                {{ fieldErrors.password }}
              </div>
              <input
                id="password-input"
                v-model="password"
                type="password"
                name="password"
                autocomplete="current-password"
                :class="{ 'has-error': Boolean(fieldErrors.password) }"
                :disabled="submitting"
              />
            </div>
          </div>

          <div class="btns lg">
            <router-link class="fg" to="/forgot-password">Quên mật khẩu</router-link>
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang đăng nhập...' : 'Đăng nhập' }}
            </button>
            <span></span>
          </div>
        </form>

        <div class="auth-links">
          <router-link to="/register">Đăng ký tài khoản</router-link>
          <span class="auth-sep" aria-hidden="true">|</span>
          <router-link to="/books">Tra cứu sách</router-link>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const denied = computed(() => route.query.denied === '1' && authStore.authenticated);

const login = ref('');
const password = ref('');
const submitting = ref(false);
const generalError = ref('');
const fieldErrors = reactive({
  login: '',
  password: '',
});

function resetErrors() {
  generalError.value = '';
  fieldErrors.login = '';
  fieldErrors.password = '';
}

function validateForm() {
  let valid = true;
  const trimmedLogin = login.value.trim();

  if (!trimmedLogin) {
    fieldErrors.login = 'Hãy nhập login id';
    valid = false;
  } else if (trimmedLogin.length < 4) {
    fieldErrors.login = 'Hãy nhập login id tối thiểu 4 ký tự';
    valid = false;
  }

  if (!password.value) {
    fieldErrors.password = 'Hãy nhập password';
    valid = false;
  } else if (password.value.length < 6) {
    fieldErrors.password = 'Hãy nhập mật khẩu tối thiểu 6 ký tự';
    valid = false;
  }

  return valid;
}

async function handleSubmit() {
  resetErrors();
  if (!validateForm()) {
    return;
  }

  submitting.value = true;
  try {
    await authStore.login(login.value.trim(), password.value);
    const target = authStore.role === 'admin' ? '/admin' : '/user';
    await router.push(target);
  } catch (err) {
    const serverErrors = err?.errors && typeof err.errors === 'object' ? err.errors : {};
    let hasFieldError = false;

    if (serverErrors.login) {
      fieldErrors.login = String(serverErrors.login);
      hasFieldError = true;
    }
    if (serverErrors.password) {
      fieldErrors.password = String(serverErrors.password);
      hasFieldError = true;
    }
    if (!hasFieldError) {
      generalError.value = err?.message || 'Đăng nhập thất bại. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.auth-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 12px;
  margin-top: 14px;
  font-size: 13px;
}

.auth-sep {
  color: var(--line);
}
</style>
