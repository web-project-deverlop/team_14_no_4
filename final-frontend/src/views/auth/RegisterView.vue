<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader
        title="USER > ĐĂNG KÝ TÀI KHOẢN"
        :current-step="currentStep"
      />

      <!-- Step 1: Input -->
      <template v-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <div class="fr">
            <label for="reg-email">Email</label>
            <div class="ctl">
              <div v-if="fieldErrors.email" class="field-error" role="alert">
                {{ fieldErrors.email }}
              </div>
              <input
                id="reg-email"
                v-model="form.email"
                type="email"
                name="email"
                autocomplete="email"
                :class="{ 'has-error': Boolean(fieldErrors.email) }"
                :disabled="submitting"
              />
            </div>
          </div>

          <div class="fr">
            <label for="reg-password">Mật khẩu</label>
            <div class="ctl">
              <div
                v-if="fieldErrors.password"
                class="field-error"
                role="alert"
              >
                {{ fieldErrors.password }}
              </div>
              <input
                id="reg-password"
                v-model="form.password"
                type="password"
                name="password"
                autocomplete="new-password"
                :class="{ 'has-error': Boolean(fieldErrors.password) }"
                :disabled="submitting"
              />
            </div>
          </div>

          <div class="fr">
            <label for="reg-password-confirm">Nhập lại mật khẩu</label>
            <div class="ctl">
              <div
                v-if="fieldErrors.password_confirm"
                class="field-error"
                role="alert"
              >
                {{ fieldErrors.password_confirm }}
              </div>
              <input
                id="reg-password-confirm"
                v-model="form.password_confirm"
                type="password"
                name="password_confirm"
                autocomplete="new-password"
                :class="{ 'has-error': Boolean(fieldErrors.password_confirm) }"
                :disabled="submitting"
              />
            </div>
          </div>

          <div class="fr">
            <label for="reg-name">Họ và tên</label>
            <div class="ctl">
              <div v-if="fieldErrors.name" class="field-error" role="alert">
                {{ fieldErrors.name }}
              </div>
              <input
                id="reg-name"
                v-model="form.name"
                type="text"
                name="name"
                autocomplete="name"
                :class="{ 'has-error': Boolean(fieldErrors.name) }"
                :disabled="submitting"
              />
            </div>
          </div>

          <div class="fr">
            <label for="reg-avatar">Avatar</label>
            <div class="ctl">
              <div v-if="fieldErrors.avatar" class="field-error" role="alert">
                {{ fieldErrors.avatar }}
              </div>
              <input
                id="reg-avatar"
                ref="avatarInputRef"
                type="file"
                name="avatar"
                accept=".jpg,.jpeg,.png,.gif"
                :disabled="submitting"
                @change="handleAvatarChange"
              />
              <span class="hint">
                Không bắt buộc; định dạng jpg, jpeg, png hoặc gif; tối đa 2MB
              </span>
              <div v-if="avatarPreviewUrl" class="avatar-preview-wrap">
                <img
                  :src="avatarPreviewUrl"
                  alt="Xem trước avatar"
                  class="avatar-preview-img"
                />
                <div class="avatar-preview-meta">
                  <span class="avatar-file-name">{{ avatarFile?.name }}</span>
                  <button
                    type="button"
                    class="btn btn-sm"
                    :disabled="submitting"
                    @click="clearAvatar"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
            </button>
          </div>
          <p class="center"><router-link to="/login">Đăng nhập</router-link></p>
        </form>
      </template>

      <!-- Step 2: Confirm -->
      <template v-else-if="currentStep === 2">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <div class="fr">
          <label for="confirm-email">Email</label>
          <div class="ctl">
            <input
              id="confirm-email"
              type="text"
              :value="form.email"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-password">Mật khẩu</label>
          <div class="ctl">
            <input
              id="confirm-password"
              type="password"
              value="********"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-password-confirm">Nhập lại mật khẩu</label>
          <div class="ctl">
            <input
              id="confirm-password-confirm"
              type="password"
              value="********"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-name">Họ và tên</label>
          <div class="ctl">
            <input
              id="confirm-name"
              type="text"
              :value="form.name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label>Avatar</label>
          <div class="ctl">
            <div v-if="avatarPreviewUrl" class="avatar-preview-wrap">
              <img
                :src="avatarPreviewUrl"
                alt="Avatar đã chọn"
                class="avatar-preview-img"
              />
            </div>
            <input v-else type="text" value="(không có avatar)" readonly />
          </div>
        </div>

        <div class="btns">
          <button
            type="button"
            class="btn pri"
            :disabled="submitting"
            @click="goBackToInput"
          >
            Sửa lại
          </button>
          <button
            type="button"
            class="btn pri"
            :disabled="submitting"
            @click="handleRegister"
          >
            {{ submitting ? 'Đang đăng ký...' : 'Đăng ký' }}
          </button>
        </div>
      </template>

      <!-- Step 3: Complete -->
      <template v-else>
        <p class="msg" role="status">
          Đăng ký thành công. Email kích hoạt đã được gửi tới <b>{{ registeredEmail }}</b>.
        </p>
        <p class="msg">Vui lòng bấm vào liên kết trong email trong vòng 24 giờ.</p>
        <p class="center">
          <router-link to="/login">Đến trang đăng nhập</router-link>
        </p>
      </template>
    </section>
  </main>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import StepHeader from '../../components/StepHeader.vue';
import { apiRequest, apiUpload } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');
const registeredEmail = ref('');

const avatarInputRef = ref(null);
const avatarFile = ref(null);
const avatarPreviewUrl = ref('');

const form = reactive({
  email: '',
  password: '',
  password_confirm: '',
  name: '',
});

const fieldErrors = reactive({
  email: '',
  password: '',
  password_confirm: '',
  name: '',
  avatar: '',
});

onMounted(async () => {
  if (!authStore.initialized) {
    await authStore.fetchMe();
  }
  if (authStore.authenticated && authStore.role === 'user') {
    router.replace('/user/profile');
  }
});

function revokePreviewUrl() {
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
    avatarPreviewUrl.value = '';
  }
}

onBeforeUnmount(() => {
  revokePreviewUrl();
});

function clearErrors() {
  generalError.value = '';
  fieldErrors.email = '';
  fieldErrors.password = '';
  fieldErrors.password_confirm = '';
  fieldErrors.name = '';
  fieldErrors.avatar = '';
}

function handleAvatarChange(event) {
  fieldErrors.avatar = '';
  revokePreviewUrl();

  const file = event?.target?.files?.[0] || null;
  avatarFile.value = file;
  if (file) {
    avatarPreviewUrl.value = URL.createObjectURL(file);
  }
}

function clearAvatar() {
  fieldErrors.avatar = '';
  revokePreviewUrl();
  avatarFile.value = null;
  if (avatarInputRef.value) {
    avatarInputRef.value.value = '';
  }
}

/** API tra 403 kem redirect khi user da dang nhap (vd dang nhap o tab khac). */
async function redirectIfLoggedIn(err) {
  if (err?.status === 403 && err?.errors?.redirect) {
    await authStore.fetchMe(true);
    await router.replace('/user/profile');
    return true;
  }
  return false;
}

function applyRegisterErrors(err) {
  const serverErrors =
    err?.errors && typeof err.errors === 'object' ? err.errors : {};
  let hasFieldError = false;

  if (serverErrors.email) {
    fieldErrors.email = String(serverErrors.email);
    hasFieldError = true;
  }
  if (serverErrors.password) {
    fieldErrors.password = String(serverErrors.password);
    hasFieldError = true;
  }
  if (serverErrors.password_confirm) {
    fieldErrors.password_confirm = String(serverErrors.password_confirm);
    hasFieldError = true;
  }
  if (serverErrors.name) {
    fieldErrors.name = String(serverErrors.name);
    hasFieldError = true;
  }
  if (serverErrors.avatar) {
    fieldErrors.avatar = String(serverErrors.avatar);
    hasFieldError = true;
  }

  return hasFieldError;
}

function applyAvatarError(err) {
  const serverErrors =
    err?.errors && typeof err.errors === 'object' ? err.errors : {};
  const msg = serverErrors.avatar || serverErrors.file;
  if (msg) {
    fieldErrors.avatar = String(msg);
    return true;
  }
  if ((err?.code ?? err?.status) === 422 && err?.message) {
    fieldErrors.avatar = String(err.message);
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function handleValidate() {
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const tasks = [
      apiRequest('register.php', {
        method: 'POST',
        query: { action: 'validate' },
        body: {
          email: form.email,
          password: form.password,
          password_confirm: form.password_confirm,
          name: form.name,
        },
        csrfToken: authStore.csrfToken,
      }),
    ];

    if (avatarFile.value) {
      const fd = new FormData();
      fd.append('file', avatarFile.value);
      tasks.push(
        apiUpload('upload.php', fd, authStore.csrfToken, {
          target: 'avatar',
          dry_run: 1,
        })
      );
    }

    const results = await Promise.allSettled(tasks);
    const registerResult = results[0];
    const avatarResult = results[1] || null;

    if (
      registerResult.status === 'rejected' &&
      (await redirectIfLoggedIn(registerResult.reason))
    ) {
      return;
    }

    let hasError = false;
    let hasFieldError = false;
    let fallbackGeneral = '';

    if (registerResult.status === 'rejected') {
      hasError = true;
      const err = registerResult.reason;
      if (applyRegisterErrors(err)) {
        hasFieldError = true;
      } else {
        fallbackGeneral =
          err?.message || 'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.';
      }
    }

    if (avatarResult && avatarResult.status === 'rejected') {
      hasError = true;
      const err = avatarResult.reason;
      if (applyAvatarError(err)) {
        hasFieldError = true;
      } else if (!fallbackGeneral) {
        fallbackGeneral =
          err?.message || 'Tệp ảnh đại diện không hợp lệ. Vui lòng kiểm tra lại.';
      }
    }

    if (hasError) {
      if (fallbackGeneral && !hasFieldError) {
        generalError.value = fallbackGeneral;
      } else if (fallbackGeneral && hasFieldError) {
        generalError.value = fallbackGeneral;
      }
      return;
    }

    currentStep.value = 2;
  } catch (err) {
    generalError.value =
      err?.message || 'Không thể kiểm tra thông tin. Vui lòng thử lại.';
  } finally {
    submitting.value = false;
  }
}

function goBackToInput() {
  if (submitting.value) return;
  clearErrors();
  currentStep.value = 1;
}

async function handleRegister() {
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    let uploadedAvatar = '';
    if (avatarFile.value) {
      const fd = new FormData();
      fd.append('file', avatarFile.value);
      try {
        const uploadRes = await apiUpload(
          'upload.php',
          fd,
          authStore.csrfToken,
          { target: 'avatar' }
        );
        uploadedAvatar = uploadRes?.data?.filename || '';
      } catch (uploadErr) {
        const code = uploadErr?.code ?? uploadErr?.status;
        if (code === 422) {
          applyAvatarError(uploadErr);
          currentStep.value = 1;
        } else {
          generalError.value =
            uploadErr?.message || 'Không thể tải ảnh đại diện. Vui lòng thử lại.';
        }
        return;
      }
    }

    const res = await apiRequest('register.php', {
      method: 'POST',
      body: {
        email: form.email,
        password: form.password,
        password_confirm: form.password_confirm,
        name: form.name,
        avatar: uploadedAvatar,
      },
      csrfToken: authStore.csrfToken,
    });

    registeredEmail.value = res?.data?.email || form.email;
    revokePreviewUrl();
    avatarFile.value = null;
    currentStep.value = 3;
  } catch (err) {
    if (await redirectIfLoggedIn(err)) return;
    const code = err?.code ?? err?.status;
    if (code === 422) {
      const hasFieldError = applyRegisterErrors(err);
      if (!hasFieldError) {
        generalError.value =
          err?.message || 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
      }
      currentStep.value = 1;
    } else {
      generalError.value =
        err?.message || 'Không thể đăng ký tài khoản. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.avatar-preview-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
}

.avatar-preview-img {
  width: 72px;
  height: 72px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid var(--line);
  background: var(--sky-xl);
}

.avatar-preview-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.avatar-file-name {
  font-size: 12px;
  color: var(--muted);
  word-break: break-all;
}

.btn-sm {
  padding: 3px 10px;
  font-size: 12px;
}
</style>
