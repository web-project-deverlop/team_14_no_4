<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="NGƯỜI DÙNG > ĐĂNG KÝ" :current-step="currentStep" />

      <!-- Step 1: Input -->
      <template v-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <div class="fr">
            <label for="user-name">Họ và tên</label>
            <div class="ctl">
              <div v-if="fieldErrors.name" class="field-error" role="alert">
                {{ fieldErrors.name }}
              </div>
              <input
                id="user-name"
                v-model="form.name"
                type="text"
                name="name"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.name) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 100 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label>Phân loại</label>
            <div class="ctl">
              <div v-if="fieldErrors.type" class="field-error" role="alert">
                {{ fieldErrors.type }}
              </div>
              <div class="ctl-row radio-group" :class="{ 'has-error-group': Boolean(fieldErrors.type) }">
                <label class="radio-option">
                  <input
                    v-model="form.type"
                    type="radio"
                    name="type"
                    value="1"
                    :disabled="submitting"
                  />
                  <span>Giáo viên</span>
                </label>
                <label class="radio-option">
                  <input
                    v-model="form.type"
                    type="radio"
                    name="type"
                    value="2"
                    :disabled="submitting"
                  />
                  <span>Sinh viên</span>
                </label>
              </div>
            </div>
          </div>

          <div class="fr">
            <label for="user-code">Mã người dùng</label>
            <div class="ctl">
              <div v-if="fieldErrors.user_code" class="field-error" role="alert">
                {{ fieldErrors.user_code }}
              </div>
              <input
                id="user-code"
                v-model="form.user_code"
                type="text"
                name="user_code"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.user_code) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 10 ký tự chữ hoặc số tiếng Anh</span>
            </div>
          </div>

          <div class="fr">
            <label for="user-email">Email</label>
            <div class="ctl">
              <div v-if="fieldErrors.email" class="field-error" role="alert">
                {{ fieldErrors.email }}
              </div>
              <input
                id="user-email"
                v-model="form.email"
                type="email"
                name="email"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.email) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 100 ký tự, đúng định dạng email</span>
            </div>
          </div>

          <div class="fr">
            <label for="user-password">Mật khẩu ban đầu</label>
            <div class="ctl">
              <div v-if="fieldErrors.password" class="field-error" role="alert">
                {{ fieldErrors.password }}
              </div>
              <input
                id="user-password"
                v-model="form.password"
                type="password"
                name="password"
                autocomplete="new-password"
                :class="{ 'has-error': Boolean(fieldErrors.password) }"
                :disabled="submitting"
              />
              <span class="hint">Từ 8 đến 32 ký tự, gồm cả chữ và số</span>
            </div>
          </div>

          <div class="fr">
            <label for="user-description">Mô tả chi tiết</label>
            <div class="ctl">
              <div v-if="fieldErrors.description" class="field-error" role="alert">
                {{ fieldErrors.description }}
              </div>
              <textarea
                id="user-description"
                v-model="form.description"
                name="description"
                rows="4"
                :class="{ 'has-error': Boolean(fieldErrors.description) }"
                :disabled="submitting"
              ></textarea>
              <span class="hint">Tối đa 1000 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="user-avatar">Avatar</label>
            <div class="ctl">
              <div v-if="fieldErrors.avatar" class="field-error" role="alert">
                {{ fieldErrors.avatar }}
              </div>
              <input
                id="user-avatar"
                ref="fileInputRef"
                type="file"
                name="avatar"
                accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
                :disabled="submitting"
                @change="handleFileChange"
              />
              <span class="hint">Định dạng jpg, jpeg, png hoặc gif; dung lượng tối đa 2MB</span>
              <div v-if="avatarPreviewUrl" class="avatar-preview-wrap">
                <img
                  :src="avatarPreviewUrl"
                  alt="Xem trước avatar"
                  class="avatar-preview-img"
                />
                <span class="avatar-filename">{{ selectedFile?.name }}</span>
              </div>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
            </button>
            <router-link to="/admin/users" class="btn">
              Quay lại danh sách
            </router-link>
          </div>
        </form>
      </template>

      <!-- Step 2: Confirm -->
      <template v-else-if="currentStep === 2">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <div class="fr">
          <label for="confirm-user-name">Họ và tên</label>
          <div class="ctl">
            <input
              id="confirm-user-name"
              type="text"
              :value="confirmedData.name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-user-type">Phân loại</label>
          <div class="ctl">
            <input
              id="confirm-user-type"
              type="text"
              :value="formatUserType(confirmedData.type)"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-user-code">Mã người dùng</label>
          <div class="ctl">
            <input
              id="confirm-user-code"
              type="text"
              :value="confirmedData.user_code"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-user-email">Email</label>
          <div class="ctl">
            <input
              id="confirm-user-email"
              type="text"
              :value="confirmedData.email"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-user-password">Mật khẩu ban đầu</label>
          <div class="ctl">
            <input
              id="confirm-user-password"
              type="text"
              value="********"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-user-description">Mô tả chi tiết</label>
          <div class="ctl">
            <textarea
              id="confirm-user-description"
              rows="4"
              :value="confirmedData.description"
              readonly
            ></textarea>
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
              <span class="avatar-filename">{{ selectedFile?.name }}</span>
            </div>
          </div>
        </div>

        <div class="btns">
          <button
            type="button"
            class="btn"
            :disabled="submitting"
            @click="goBackToInput"
          >
            Sửa lại
          </button>
          <button
            type="button"
            class="btn pri"
            :disabled="submitting"
            @click="handleCreate"
          >
            {{ submitting ? 'Đang đăng ký...' : 'Đăng ký' }}
          </button>
        </div>
      </template>

      <!-- Step 3: Complete -->
      <template v-else>
        <div class="alert alert-success" role="status">
          {{ successMessage }}
        </div>

        <div class="fr">
          <label for="done-user-name">Họ và tên</label>
          <div class="ctl">
            <input
              id="done-user-name"
              type="text"
              :value="createdUser.name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-user-type">Phân loại</label>
          <div class="ctl">
            <input
              id="done-user-type"
              type="text"
              :value="formatUserType(createdUser.type)"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-user-code">Mã người dùng</label>
          <div class="ctl">
            <input
              id="done-user-code"
              type="text"
              :value="createdUser.user_code"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-user-email">Email</label>
          <div class="ctl">
            <input
              id="done-user-email"
              type="text"
              :value="createdUser.email"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-user-description">Mô tả chi tiết</label>
          <div class="ctl">
            <textarea
              id="done-user-description"
              rows="4"
              :value="createdUser.description"
              readonly
            ></textarea>
          </div>
        </div>

        <div v-if="createdAvatarSrc" class="fr">
          <label>Avatar</label>
          <div class="ctl">
            <div class="avatar-preview-wrap">
              <img
                :src="createdAvatarSrc"
                alt="Avatar người dùng"
                class="avatar-preview-img"
              />
            </div>
          </div>
        </div>

        <div class="btns">
          <router-link to="/admin" class="btn pri">
            Trở về trang chủ
          </router-link>
          <router-link to="/admin/users" class="btn">
            Xem danh sách người dùng
          </router-link>
          <button type="button" class="btn" @click="handleReset">
            Đăng ký thêm
          </button>
        </div>
      </template>
    </section>
  </main>
</template>

<script setup>
import { onBeforeUnmount, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import StepHeader from '../../components/StepHeader.vue';
import { API_ORIGIN, apiRequest, apiUpload } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');
const successMessage = ref('Bạn đã đăng ký thành công người dùng.');

const fileInputRef = ref(null);
const selectedFile = ref(null);
const avatarPreviewUrl = ref('');
const createdAvatarSrc = ref('');

const form = reactive({
  name: '',
  type: '',
  user_code: '',
  email: '',
  password: '',
  description: '',
});

const confirmedData = reactive({
  name: '',
  type: '',
  user_code: '',
  email: '',
  password: '',
  description: '',
});

const createdUser = reactive({
  name: '',
  type: '',
  user_code: '',
  email: '',
  description: '',
  avatar: '',
});

const fieldErrors = reactive({
  name: '',
  type: '',
  user_code: '',
  email: '',
  password: '',
  description: '',
  avatar: '',
});

const FIELD_KEYS = [
  'name',
  'type',
  'user_code',
  'email',
  'password',
  'description',
  'avatar',
];

function clearErrors() {
  generalError.value = '';
  for (const key of FIELD_KEYS) {
    fieldErrors[key] = '';
  }
}

function revokePreviewUrl() {
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
    avatarPreviewUrl.value = '';
  }
}

function resolveAvatarUrl(avatar) {
  const raw = String(avatar || '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|data:)/i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${API_ORIGIN}${raw}`;
  return `${API_ORIGIN}/web/avatar/${raw}`;
}

function formatUserType(type) {
  return Number(type) === 1 ? 'Giáo viên' : 'Sinh viên';
}

function handleFileChange(event) {
  const file = event.target?.files?.[0] || null;
  revokePreviewUrl();
  selectedFile.value = file;
  fieldErrors.avatar = '';
  if (file) {
    avatarPreviewUrl.value = URL.createObjectURL(file);
  }
}

function applyFieldErrorsFromMap(errorsMap) {
  if (!errorsMap || typeof errorsMap !== 'object') return false;
  let applied = false;
  for (const key of FIELD_KEYS) {
    if (errorsMap[key]) {
      fieldErrors[key] = String(errorsMap[key]);
      applied = true;
    }
  }
  return applied;
}

async function handleAuthError(err) {
  if (err?.status === 401) {
    authStore.clearSession();
    await router.push('/login');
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

    const hasFile = Boolean(selectedFile.value);
    const validatePromise = apiRequest('user.php', {
      method: 'POST',
      query: { action: 'validate' },
      body: {
        name: form.name,
        type: form.type,
        user_code: form.user_code,
        email: form.email,
        password: form.password,
        description: form.description,
        avatar_pending: hasFile,
      },
      csrfToken: authStore.csrfToken,
    });

    let uploadPromise = Promise.resolve(null);
    if (hasFile) {
      const formData = new FormData();
      formData.append('file', selectedFile.value);
      uploadPromise = apiUpload(
        'upload.php',
        formData,
        authStore.csrfToken,
        { target: 'avatar', dry_run: '1' }
      );
    }

    const [validateResult, uploadResult] = await Promise.allSettled([
      validatePromise,
      uploadPromise,
    ]);

    if (
      (validateResult.status === 'rejected' &&
        (await handleAuthError(validateResult.reason))) ||
      (uploadResult.status === 'rejected' &&
        (await handleAuthError(uploadResult.reason)))
    ) {
      return;
    }

    let hasAnyError = false;
    let hasFieldError = false;
    let firstGeneralMessage = '';

    if (validateResult.status === 'rejected') {
      hasAnyError = true;
      const err = validateResult.reason;
      if (applyFieldErrorsFromMap(err?.errors)) {
        hasFieldError = true;
      } else if (err?.message) {
        firstGeneralMessage = err.message;
      }
    }

    if (uploadResult.status === 'rejected') {
      hasAnyError = true;
      const err = uploadResult.reason;
      if (applyFieldErrorsFromMap(err?.errors)) {
        hasFieldError = true;
      } else {
        fieldErrors.avatar =
          err?.message || 'Avatar không hợp lệ. Vui lòng chọn lại.';
        hasFieldError = true;
      }
    }

    if (hasAnyError) {
      if (!hasFieldError) {
        generalError.value =
          firstGeneralMessage || 'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.';
      }
      return;
    }

    const normalized = validateResult.value?.data ?? {};
    const nextName = normalized.name ?? form.name;
    const nextType =
      normalized.type !== undefined && normalized.type !== null
        ? String(normalized.type)
        : form.type;
    const nextUserCode = normalized.user_code ?? form.user_code;
    const nextEmail = normalized.email ?? form.email;
    const nextDescription = normalized.description ?? form.description;

    confirmedData.name = nextName;
    confirmedData.type = nextType;
    confirmedData.user_code = nextUserCode;
    confirmedData.email = nextEmail;
    confirmedData.password = form.password;
    confirmedData.description = nextDescription;

    form.name = nextName;
    form.type = nextType;
    form.user_code = nextUserCode;
    form.email = nextEmail;
    form.description = nextDescription;

    currentStep.value = 2;
  } finally {
    submitting.value = false;
  }
}

function goBackToInput() {
  if (submitting.value) return;
  clearErrors();
  currentStep.value = 1;
}

async function handleCreate() {
  if (submitting.value) return;
  clearErrors();

  if (!selectedFile.value) {
    fieldErrors.avatar = 'Hãy chọn avatar.';
    currentStep.value = 1;
    return;
  }

  submitting.value = true;

  try {
    await ensureCsrfToken();

    const formData = new FormData();
    formData.append('file', selectedFile.value);
    const uploadRes = await apiUpload(
      'upload.php',
      formData,
      authStore.csrfToken,
      { target: 'avatar' }
    );

    const filename = uploadRes?.data?.filename;
    if (!filename) {
      throw new Error('Không nhận được tên tệp avatar sau khi tải lên.');
    }

    const res = await apiRequest('user.php', {
      method: 'POST',
      body: {
        name: confirmedData.name,
        type: confirmedData.type,
        user_code: confirmedData.user_code,
        email: confirmedData.email,
        password: confirmedData.password,
        description: confirmedData.description,
        avatar: filename,
      },
      csrfToken: authStore.csrfToken,
    });

    const saved = res?.data ?? {};
    createdUser.name = saved.name ?? confirmedData.name;
    createdUser.type =
      saved.type !== undefined && saved.type !== null
        ? String(saved.type)
        : confirmedData.type;
    createdUser.user_code = saved.user_code ?? confirmedData.user_code;
    createdUser.email = saved.email ?? confirmedData.email;
    createdUser.description = saved.description ?? confirmedData.description;
    createdUser.avatar = saved.avatar ?? filename;

    createdAvatarSrc.value =
      avatarPreviewUrl.value || resolveAvatarUrl(createdUser.avatar);
    successMessage.value =
      res?.message || 'Bạn đã đăng ký thành công người dùng.';
    currentStep.value = 3;
  } catch (err) {
    if (await handleAuthError(err)) return;

    if (err?.status === 422) {
      const hasFieldError = applyFieldErrorsFromMap(err?.errors);
      if (!hasFieldError) {
        generalError.value =
          err?.message || 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
      }
      currentStep.value = 1;
    } else {
      generalError.value =
        err?.message || 'Không thể đăng ký người dùng. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}

function handleReset() {
  clearErrors();
  revokePreviewUrl();
  selectedFile.value = null;
  createdAvatarSrc.value = '';
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }

  form.name = '';
  form.type = '';
  form.user_code = '';
  form.email = '';
  form.password = '';
  form.description = '';

  confirmedData.name = '';
  confirmedData.type = '';
  confirmedData.user_code = '';
  confirmedData.email = '';
  confirmedData.password = '';
  confirmedData.description = '';

  createdUser.name = '';
  createdUser.type = '';
  createdUser.user_code = '';
  createdUser.email = '';
  createdUser.description = '';
  createdUser.avatar = '';

  successMessage.value = 'Bạn đã đăng ký thành công người dùng.';
  currentStep.value = 1;
}

onBeforeUnmount(() => {
  revokePreviewUrl();
});
</script>

<style scoped>
.radio-group {
  min-height: 32px;
  gap: 18px;
}

.radio-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 400;
  color: var(--ink);
  cursor: pointer;
}

.radio-option input[type="radio"] {
  margin: 0;
  cursor: pointer;
}

.avatar-preview-wrap {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
}

.avatar-preview-img {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  object-fit: cover;
  border: 1px solid var(--line);
  background: var(--sky-xl);
}

.avatar-filename {
  font-size: 12px;
  color: var(--muted);
  word-break: break-all;
}
</style>
