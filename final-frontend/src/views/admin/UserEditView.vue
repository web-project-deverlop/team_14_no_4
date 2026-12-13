<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="NGƯỜI DÙNG > SỬA" :current-step="currentStep" />

      <div v-if="loadingInitial" class="loading-box">
        Đang tải thông tin người dùng...
      </div>

      <!-- Step 1: Input -->
      <template v-else-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <div class="fr">
            <label for="user-edit-name">Họ và tên</label>
            <div class="ctl">
              <div v-if="fieldErrors.name" class="field-error" role="alert">
                {{ fieldErrors.name }}
              </div>
              <input
                id="user-edit-name"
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
            <label for="user-edit-code">Mã người dùng</label>
            <div class="ctl">
              <div v-if="fieldErrors.user_code" class="field-error" role="alert">
                {{ fieldErrors.user_code }}
              </div>
              <input
                id="user-edit-code"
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
            <label for="user-edit-email">Email</label>
            <div class="ctl">
              <div v-if="fieldErrors.email" class="field-error" role="alert">
                {{ fieldErrors.email }}
              </div>
              <input
                id="user-edit-email"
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
            <label for="user-edit-password">Mật khẩu mới</label>
            <div class="ctl">
              <div v-if="fieldErrors.password" class="field-error" role="alert">
                {{ fieldErrors.password }}
              </div>
              <input
                id="user-edit-password"
                v-model="form.password"
                type="password"
                name="password"
                autocomplete="new-password"
                :class="{ 'has-error': Boolean(fieldErrors.password) }"
                :disabled="submitting"
              />
              <span class="hint">Bỏ trống nếu không đổi mật khẩu (8–32 ký tự gồm chữ và số)</span>
            </div>
          </div>

          <div class="fr">
            <label for="user-edit-description">Mô tả chi tiết</label>
            <div class="ctl">
              <div v-if="fieldErrors.description" class="field-error" role="alert">
                {{ fieldErrors.description }}
              </div>
              <textarea
                id="user-edit-description"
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
            <label for="user-edit-avatar">Avatar</label>
            <div class="ctl">
              <div v-if="fieldErrors.avatar" class="field-error" role="alert">
                {{ fieldErrors.avatar }}
              </div>
              <div v-if="avatarPreviewUrl" class="avatar-preview-wrap">
                <img
                  :src="avatarPreviewUrl"
                  alt="Xem trước avatar mới"
                  class="avatar-preview-img"
                />
                <span class="avatar-filename">Ảnh mới: {{ selectedFile?.name }}</span>
              </div>
              <div v-else-if="existingAvatarSrc && !existingAvatarBroken" class="avatar-preview-wrap">
                <img
                  :src="existingAvatarSrc"
                  alt="Avatar hiện tại"
                  class="avatar-preview-img"
                  @error="existingAvatarBroken = true"
                />
                <span class="avatar-filename">Avatar hiện tại</span>
              </div>
              <input
                id="user-edit-avatar"
                ref="fileInputRef"
                type="file"
                name="avatar"
                accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
                :disabled="submitting"
                @change="handleFileChange"
              />
              <span class="hint">Không chọn nếu giữ ảnh cũ (định dạng jpg, jpeg, png hoặc gif; tối đa 2MB)</span>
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
          <label for="confirm-edit-name">Họ và tên</label>
          <div class="ctl">
            <input
              id="confirm-edit-name"
              type="text"
              :value="confirmedData.name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-edit-type">Phân loại</label>
          <div class="ctl">
            <input
              id="confirm-edit-type"
              type="text"
              :value="formatUserType(confirmedData.type)"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-edit-code">Mã người dùng</label>
          <div class="ctl">
            <input
              id="confirm-edit-code"
              type="text"
              :value="confirmedData.user_code"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-edit-email">Email</label>
          <div class="ctl">
            <input
              id="confirm-edit-email"
              type="text"
              :value="confirmedData.email"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-edit-password">Mật khẩu mới</label>
          <div class="ctl">
            <input
              id="confirm-edit-password"
              type="text"
              :value="confirmedData.password ? '********' : '(Không đổi)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-edit-description">Mô tả chi tiết</label>
          <div class="ctl">
            <textarea
              id="confirm-edit-description"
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
                alt="Avatar mới đã chọn"
                class="avatar-preview-img"
              />
              <span class="avatar-filename">{{ selectedFile?.name }}</span>
            </div>
            <div v-else-if="existingAvatarSrc && !existingAvatarBroken" class="avatar-preview-wrap">
              <img
                :src="existingAvatarSrc"
                alt="Avatar hiện tại"
                class="avatar-preview-img"
                @error="existingAvatarBroken = true"
              />
              <span class="avatar-filename">(Giữ ảnh cũ)</span>
            </div>
            <input v-else type="text" value="(Không có)" readonly />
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
            @click="handleUpdate"
          >
            {{ submitting ? 'Đang cập nhật...' : 'Cập nhật' }}
          </button>
        </div>
      </template>

      <!-- Step 3: Complete -->
      <template v-else>
        <div class="alert alert-success" role="status">
          {{ successMessage }}
        </div>

        <div class="fr">
          <label for="done-edit-name">Họ và tên</label>
          <div class="ctl">
            <input
              id="done-edit-name"
              type="text"
              :value="updatedUser.name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-edit-type">Phân loại</label>
          <div class="ctl">
            <input
              id="done-edit-type"
              type="text"
              :value="formatUserType(updatedUser.type)"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-edit-code">Mã người dùng</label>
          <div class="ctl">
            <input
              id="done-edit-code"
              type="text"
              :value="updatedUser.user_code"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-edit-email">Email</label>
          <div class="ctl">
            <input
              id="done-edit-email"
              type="text"
              :value="updatedUser.email"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-edit-description">Mô tả chi tiết</label>
          <div class="ctl">
            <textarea
              id="done-edit-description"
              rows="4"
              :value="updatedUser.description"
              readonly
            ></textarea>
          </div>
        </div>

        <div v-if="updatedAvatarSrc" class="fr">
          <label>Avatar</label>
          <div class="ctl">
            <div class="avatar-preview-wrap">
              <img
                :src="updatedAvatarSrc"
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
        </div>
      </template>
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import StepHeader from '../../components/StepHeader.vue';
import { API_ORIGIN, apiRequest, apiUpload } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const userId = ref(null);
const loadingInitial = ref(true);
const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');
const successMessage = ref('Bạn đã cập nhật thành công người dùng.');

const fileInputRef = ref(null);
const selectedFile = ref(null);
const avatarPreviewUrl = ref('');
const existingAvatar = ref('');
const existingAvatarBroken = ref(false);
const updatedAvatarSrc = ref('');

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

const updatedUser = reactive({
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

function resolveAvatarUrl(avatar) {
  const raw = String(avatar || '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|data:)/i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${API_ORIGIN}${raw}`;
  return `${API_ORIGIN}/web/avatar/${raw}`;
}

const existingAvatarSrc = computed(() => resolveAvatarUrl(existingAvatar.value));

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

function formatUserType(type) {
  return Number(type) === 1 ? 'Giáo viên' : 'Sinh viên';
}

function parsePositiveId(raw) {
  const str = String(raw ?? '').trim();
  if (!/^[1-9]\d*$/.test(str)) {
    return null;
  }
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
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

async function loadUser() {
  const parsedId = parsePositiveId(route.params.id);
  if (parsedId === null) {
    await router.replace('/admin/users');
    return;
  }

  userId.value = parsedId;
  loadingInitial.value = true;
  clearErrors();

  try {
    const res = await apiRequest('user.php', {
      method: 'GET',
      query: { id: parsedId },
    });

    const user = res?.data;
    if (!user || typeof user !== 'object') {
      await router.replace('/admin/users');
      return;
    }

    form.name = String(user.name ?? '');
    form.type =
      user.type !== undefined && user.type !== null ? String(user.type) : '';
    form.user_code = String(user.user_code ?? '');
    form.email = String(user.email ?? '');
    form.password = '';
    form.description = String(user.description ?? '');
    existingAvatar.value = String(user.avatar ?? '').trim();
    existingAvatarBroken.value = false;
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404 || err?.status === 400) {
      await router.replace('/admin/users');
      return;
    }
    generalError.value = err?.message || 'Không thể tải thông tin người dùng.';
  } finally {
    loadingInitial.value = false;
  }
}

async function handleValidate() {
  if (submitting.value || userId.value === null) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const hasFile = Boolean(selectedFile.value);
    const validatePromise = apiRequest('user.php', {
      method: 'POST',
      query: { action: 'validate', id: userId.value },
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

    if (
      validateResult.status === 'rejected' &&
      (validateResult.reason?.status === 404 ||
        validateResult.reason?.status === 400)
    ) {
      await router.replace('/admin/users');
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
          firstGeneralMessage ||
          'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.';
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

async function handleUpdate() {
  if (submitting.value || userId.value === null) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    let uploadedFilename = '';
    if (selectedFile.value) {
      const formData = new FormData();
      formData.append('file', selectedFile.value);
      const uploadRes = await apiUpload(
        'upload.php',
        formData,
        authStore.csrfToken,
        { target: 'avatar' }
      );

      uploadedFilename = uploadRes?.data?.filename || '';
      if (!uploadedFilename) {
        throw new Error('Không nhận được tên tệp avatar sau khi tải lên.');
      }
    }

    const body = {
      name: confirmedData.name,
      type: confirmedData.type,
      user_code: confirmedData.user_code,
      email: confirmedData.email,
      password: confirmedData.password,
      description: confirmedData.description,
    };
    if (uploadedFilename) {
      body.avatar = uploadedFilename;
    }

    const res = await apiRequest('user.php', {
      method: 'PUT',
      query: { id: userId.value },
      body,
      csrfToken: authStore.csrfToken,
    });

    const saved = res?.data ?? {};
    updatedUser.name = saved.name ?? confirmedData.name;
    updatedUser.type =
      saved.type !== undefined && saved.type !== null
        ? String(saved.type)
        : confirmedData.type;
    updatedUser.user_code = saved.user_code ?? confirmedData.user_code;
    updatedUser.email = saved.email ?? confirmedData.email;
    updatedUser.description = saved.description ?? confirmedData.description;
    updatedUser.avatar = saved.avatar ?? (uploadedFilename || existingAvatar.value);

    updatedAvatarSrc.value =
      avatarPreviewUrl.value || resolveAvatarUrl(updatedUser.avatar);
    successMessage.value =
      res?.message || 'Bạn đã cập nhật thành công người dùng.';
    currentStep.value = 3;
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404 || err?.status === 400) {
      await router.replace('/admin/users');
      return;
    }

    if (err?.status === 422) {
      const hasFieldError = applyFieldErrorsFromMap(err?.errors);
      if (!hasFieldError) {
        generalError.value =
          err?.message || 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
      }
      currentStep.value = 1;
    } else {
      generalError.value =
        err?.message || 'Không thể cập nhật người dùng. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  loadUser();
});

onBeforeUnmount(() => {
  revokePreviewUrl();
});
</script>

<style scoped>
.loading-box {
  text-align: center;
  color: var(--muted);
  padding: 24px 12px;
}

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
  margin-bottom: 6px;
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
