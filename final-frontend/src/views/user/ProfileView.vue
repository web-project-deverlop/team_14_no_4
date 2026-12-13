<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>HỒ SƠ TÀI KHOẢN</h3>
        <div class="page-head-actions">
          <router-link to="/user" class="btn">Trang chủ</router-link>
        </div>
      </div>

      <div v-if="loadingInitial" class="loading-box">
        Đang tải thông tin hồ sơ...
      </div>

      <template v-else>
        <!-- Section 1: Account info -->
        <h4 class="sub">1) THÔNG TIN TÀI KHOẢN</h4>

        <div v-if="profileGeneralError" class="alert alert-error" role="alert">
          {{ profileGeneralError }}
        </div>
        <div v-if="profileSuccess" class="alert alert-success" role="status">
          {{ profileSuccess }}
        </div>

        <form novalidate @submit.prevent="handleUpdateProfile">
          <div class="fr">
            <label for="profile-email">Email</label>
            <div class="ctl">
              <input
                id="profile-email"
                type="text"
                :value="profile.email"
                readonly
              />
            </div>
          </div>

          <div class="fr">
            <label for="profile-code">Mã</label>
            <div class="ctl">
              <input
                id="profile-code"
                type="text"
                :value="profile.user_code || '(chưa cấp)'"
                readonly
              />
            </div>
          </div>

          <div class="fr">
            <label for="profile-type">Phân loại</label>
            <div class="ctl">
              <input
                id="profile-type"
                type="text"
                :value="Number(profile.type) === 1 ? 'Giáo viên' : 'Sinh viên'"
                readonly
              />
            </div>
          </div>

          <div class="fr">
            <label for="profile-name">Họ và tên</label>
            <div class="ctl">
              <div v-if="profileErrors.name" class="field-error" role="alert">
                {{ profileErrors.name }}
              </div>
              <input
                id="profile-name"
                v-model="profileForm.name"
                type="text"
                name="name"
                autocomplete="name"
                :class="{ 'has-error': Boolean(profileErrors.name) }"
                :disabled="savingProfile"
              />
              <span class="hint">Tối đa 100 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="profile-avatar">Avatar</label>
            <div class="ctl">
              <div v-if="profileErrors.avatar" class="field-error" role="alert">
                {{ profileErrors.avatar }}
              </div>
              <div class="avatar-preview-wrap">
                <span class="profile-avatar-circle" aria-hidden="true">
                  <img
                    v-if="avatarDisplaySrc"
                    :src="avatarDisplaySrc"
                    :alt="profileForm.name || profile.email || 'Avatar'"
                    @error="handleAvatarImgError"
                  />
                  <svg v-else viewBox="0 0 40 40" aria-hidden="true">
                    <rect width="40" height="40" fill="#C9CED6" />
                    <circle cx="20" cy="15.5" r="7.5" fill="#fff" fill-opacity="0.85" />
                    <path
                      d="M5 40c1.2-9 7.6-13.5 15-13.5S33.8 31 35 40z"
                      fill="#fff"
                      fill-opacity="0.85"
                    />
                  </svg>
                </span>
                <span v-if="selectedFile" class="avatar-filename">
                  Ảnh mới: {{ selectedFile.name }}
                </span>
              </div>
              <input
                id="profile-avatar"
                ref="fileInputRef"
                type="file"
                name="avatar"
                accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif"
                :disabled="savingProfile"
                @change="handleFileChange"
              />
              <span class="hint">Định dạng jpg, jpeg, png hoặc gif; dung lượng tối đa 2MB. Không chọn nếu giữ ảnh cũ</span>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="savingProfile">
              {{ savingProfile ? 'Đang cập nhật...' : 'Cập nhật' }}
            </button>
          </div>
        </form>

        <hr class="section-divider" />

        <!-- Section 2: Change password -->
        <h4 class="sub">2) ĐỔI MẬT KHẨU</h4>

        <div v-if="passwordGeneralError" class="alert alert-error" role="alert">
          {{ passwordGeneralError }}
        </div>
        <div v-if="passwordSuccess" class="alert alert-success" role="status">
          {{ passwordSuccess }}
        </div>

        <form novalidate @submit.prevent="handleChangePassword">
          <div class="fr">
            <label for="current-password">Mật khẩu hiện tại</label>
            <div class="ctl">
              <div v-if="passwordErrors.current_password" class="field-error" role="alert">
                {{ passwordErrors.current_password }}
              </div>
              <input
                id="current-password"
                v-model="passwordForm.current_password"
                type="password"
                name="current_password"
                autocomplete="current-password"
                :class="{ 'has-error': Boolean(passwordErrors.current_password) }"
                :disabled="changingPassword"
              />
            </div>
          </div>

          <div class="fr">
            <label for="new-password">Mật khẩu mới</label>
            <div class="ctl">
              <div v-if="passwordErrors.new_password" class="field-error" role="alert">
                {{ passwordErrors.new_password }}
              </div>
              <input
                id="new-password"
                v-model="passwordForm.new_password"
                type="password"
                name="new_password"
                autocomplete="new-password"
                :class="{ 'has-error': Boolean(passwordErrors.new_password) }"
                :disabled="changingPassword"
              />
              <span class="hint">Từ 8 đến 32 ký tự, gồm cả chữ và số</span>
            </div>
          </div>

          <div class="fr">
            <label for="confirm-password">Nhập lại mật khẩu mới</label>
            <div class="ctl">
              <div v-if="passwordErrors.confirm_password" class="field-error" role="alert">
                {{ passwordErrors.confirm_password }}
              </div>
              <input
                id="confirm-password"
                v-model="passwordForm.confirm_password"
                type="password"
                name="confirm_password"
                autocomplete="new-password"
                :class="{ 'has-error': Boolean(passwordErrors.confirm_password) }"
                :disabled="changingPassword"
              />
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="changingPassword">
              {{ changingPassword ? 'Đang đổi mật khẩu...' : 'Đổi mật khẩu' }}
            </button>
          </div>
        </form>
      </template>
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import { API_ORIGIN, apiRequest, apiUpload } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const loadingInitial = ref(true);

const profile = reactive({
  id: null,
  email: '',
  user_code: '',
  type: 2,
  name: '',
  avatar: '',
});

const profileForm = reactive({
  name: '',
});

const profileErrors = reactive({
  name: '',
  avatar: '',
});
const profileGeneralError = ref('');
const profileSuccess = ref('');
const savingProfile = ref(false);

const fileInputRef = ref(null);
const selectedFile = ref(null);
const avatarPreviewUrl = ref('');
const existingAvatarBroken = ref(false);

const passwordForm = reactive({
  current_password: '',
  new_password: '',
  confirm_password: '',
});

const passwordErrors = reactive({
  current_password: '',
  new_password: '',
  confirm_password: '',
});
const passwordGeneralError = ref('');
const passwordSuccess = ref('');
const changingPassword = ref(false);

function resolveAvatarUrl(avatar) {
  const raw = String(avatar || '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|data:)/i.test(raw)) return raw;
  if (raw.startsWith('/')) return `${API_ORIGIN}${raw}`;
  return `${API_ORIGIN}/web/avatar/${raw}`;
}

const avatarDisplaySrc = computed(() => {
  if (avatarPreviewUrl.value) return avatarPreviewUrl.value;
  if (existingAvatarBroken.value) return '';
  return resolveAvatarUrl(profile.avatar);
});

function handleAvatarImgError() {
  if (!avatarPreviewUrl.value) {
    existingAvatarBroken.value = true;
  }
}

function revokePreviewUrl() {
  if (avatarPreviewUrl.value) {
    URL.revokeObjectURL(avatarPreviewUrl.value);
    avatarPreviewUrl.value = '';
  }
}

function clearProfileMessages() {
  profileGeneralError.value = '';
  profileSuccess.value = '';
  profileErrors.name = '';
  profileErrors.avatar = '';
}

function clearPasswordMessages() {
  passwordGeneralError.value = '';
  passwordSuccess.value = '';
  passwordErrors.current_password = '';
  passwordErrors.new_password = '';
  passwordErrors.confirm_password = '';
}

function handleFileChange(event) {
  const file = event.target?.files?.[0] || null;
  revokePreviewUrl();
  selectedFile.value = file;
  profileErrors.avatar = '';
  if (file) {
    avatarPreviewUrl.value = URL.createObjectURL(file);
  }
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

function applyProfileData(data) {
  if (!data || typeof data !== 'object') return;
  profile.id = data.id ?? profile.id;
  profile.email = String(data.email ?? '');
  profile.user_code = String(data.user_code ?? '');
  profile.type = Number(data.type) === 1 ? 1 : 2;
  profile.name = String(data.name ?? '');
  profile.avatar = String(data.avatar ?? '').trim();
  profileForm.name = profile.name;
  existingAvatarBroken.value = false;
}

async function loadProfile() {
  loadingInitial.value = true;
  clearProfileMessages();

  try {
    const res = await apiRequest('profile.php', {
      method: 'GET',
    });
    const data = res?.data?.profile ?? res?.data ?? null;
    if (data && typeof data === 'object') {
      applyProfileData(data);
    }
  } catch (err) {
    if (await handleAuthError(err)) return;
    profileGeneralError.value =
      err?.message || 'Không thể tải thông tin hồ sơ.';
  } finally {
    loadingInitial.value = false;
  }
}

async function handleUpdateProfile() {
  if (savingProfile.value) return;
  clearProfileMessages();
  savingProfile.value = true;

  try {
    await ensureCsrfToken();

    let uploadedFilename = '';
    if (selectedFile.value) {
      const formData = new FormData();
      formData.append('file', selectedFile.value);
      try {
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
      } catch (uploadErr) {
        if (await handleAuthError(uploadErr)) return;
        profileErrors.avatar =
          uploadErr?.errors?.avatar ||
          uploadErr?.message ||
          'Avatar không hợp lệ. Vui lòng chọn lại.';
        return;
      }
    }

    const res = await apiRequest('profile.php', {
      method: 'POST',
      query: { action: 'update' },
      body: {
        name: profileForm.name,
        avatar: uploadedFilename || '',
      },
      csrfToken: authStore.csrfToken,
    });

    const payload = res?.data ?? {};
    const updatedProfile = payload.user ?? payload.profile ?? payload;
    applyProfileData({
      ...profile,
      ...updatedProfile,
      avatar:
        updatedProfile?.avatar !== undefined
          ? updatedProfile.avatar
          : uploadedFilename || profile.avatar,
    });

    revokePreviewUrl();
    selectedFile.value = null;
    if (fileInputRef.value) {
      fileInputRef.value.value = '';
    }

    const sessionData = payload.session ?? null;
    if (sessionData && typeof sessionData === 'object') {
      if (sessionData.csrf_token) {
        authStore.csrfToken = sessionData.csrf_token;
      }
      const nextAccount =
        sessionData.account ?? sessionData.user ?? null;
      if (nextAccount && typeof nextAccount === 'object') {
        authStore.account = {
          ...(authStore.account || {}),
          ...nextAccount,
        };
      } else {
        authStore.account = {
          ...(authStore.account || {}),
          name: profile.name,
          avatar: profile.avatar,
        };
      }
    } else {
      if (payload.csrf_token) {
        authStore.csrfToken = payload.csrf_token;
      }
      authStore.account = {
        ...(authStore.account || {}),
        name: profile.name,
        avatar: profile.avatar,
      };
      await authStore.fetchMe(true);
    }

    profileSuccess.value = res?.message || 'Đã cập nhật hồ sơ.';
  } catch (err) {
    if (await handleAuthError(err)) return;
    const errs = err?.errors && typeof err.errors === 'object' ? err.errors : {};
    let hasFieldError = false;
    if (errs.name) {
      profileErrors.name = String(errs.name);
      hasFieldError = true;
    }
    if (errs.avatar) {
      profileErrors.avatar = String(errs.avatar);
      hasFieldError = true;
    }
    if (!hasFieldError) {
      profileGeneralError.value =
        err?.message || 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
    }
  } finally {
    savingProfile.value = false;
  }
}

async function handleChangePassword() {
  if (changingPassword.value) return;
  clearPasswordMessages();
  changingPassword.value = true;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('profile.php', {
      method: 'POST',
      query: { action: 'change_password' },
      body: {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
        confirm_password: passwordForm.confirm_password,
      },
      csrfToken: authStore.csrfToken,
    });

    const nextCsrf =
      res?.data?.csrf_token ?? res?.data?.session?.csrf_token ?? '';
    if (nextCsrf) {
      authStore.csrfToken = nextCsrf;
    } else {
      await authStore.fetchMe(true);
    }

    passwordForm.current_password = '';
    passwordForm.new_password = '';
    passwordForm.confirm_password = '';
    passwordSuccess.value = res?.message || 'Đã đổi mật khẩu.';
  } catch (err) {
    if (await handleAuthError(err)) return;
    const errs = err?.errors && typeof err.errors === 'object' ? err.errors : {};
    let hasFieldError = false;
    if (errs.current_password) {
      passwordErrors.current_password = String(errs.current_password);
      hasFieldError = true;
    }
    if (errs.new_password) {
      passwordErrors.new_password = String(errs.new_password);
      hasFieldError = true;
    }
    if (errs.confirm_password) {
      passwordErrors.confirm_password = String(errs.confirm_password);
      hasFieldError = true;
    }
    if (!hasFieldError) {
      passwordGeneralError.value =
        err?.message || 'Không thể đổi mật khẩu. Vui lòng thử lại.';
    }
  } finally {
    changingPassword.value = false;
  }
}

onMounted(() => {
  loadProfile();
});

onBeforeUnmount(() => {
  revokePreviewUrl();
});
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 10px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--line);
}

.page-head h3 {
  margin: 0;
  font-size: 15px;
  color: var(--sky-d);
  letter-spacing: 0.02em;
}

.page-head-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.loading-box {
  text-align: center;
  color: var(--muted);
  padding: 24px 12px;
}

.avatar-preview-wrap {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;
}

.profile-avatar-circle {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line);
  background: #C9CED6;
  flex: none;
}

.profile-avatar-circle img,
.profile-avatar-circle svg {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.avatar-filename {
  font-size: 12px;
  color: var(--muted);
  word-break: break-all;
}

.section-divider {
  border: 0;
  border-top: 1px solid var(--line);
  margin: 24px 0 18px;
}
</style>
