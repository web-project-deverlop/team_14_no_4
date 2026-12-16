<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="THỂ LOẠI > SỬA" :current-step="currentStep" />

      <div v-if="loadingInitial" class="loading-box">
        Đang tải thông tin thể loại...
      </div>

      <!-- Step 1: Input -->
      <template v-else-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <div class="fr">
            <label for="category-edit-code">Mã thể loại</label>
            <div class="ctl">
              <div v-if="fieldErrors.code" class="field-error" role="alert">
                {{ fieldErrors.code }}
              </div>
              <input
                id="category-edit-code"
                v-model="form.code"
                type="text"
                name="code"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.code) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 10 ký tự, chỉ chữ in hoa và số</span>
            </div>
          </div>

          <div class="fr">
            <label for="category-edit-name">Tên thể loại</label>
            <div class="ctl">
              <div v-if="fieldErrors.name" class="field-error" role="alert">
                {{ fieldErrors.name }}
              </div>
              <input
                id="category-edit-name"
                v-model="form.name"
                type="text"
                name="name"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.name) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 50 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="category-edit-sort-order">Thứ tự hiển thị</label>
            <div class="ctl">
              <div v-if="fieldErrors.sort_order" class="field-error" role="alert">
                {{ fieldErrors.sort_order }}
              </div>
              <input
                id="category-edit-sort-order"
                v-model="form.sort_order"
                type="text"
                inputmode="numeric"
                name="sort_order"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.sort_order) }"
                :disabled="submitting"
              />
              <span class="hint">Số nguyên từ 0 đến 999</span>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
            </button>
            <router-link to="/admin/categories" class="btn">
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
          <label for="confirm-edit-code">Mã thể loại</label>
          <div class="ctl">
            <input
              id="confirm-edit-code"
              type="text"
              :value="confirmedData.code"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-edit-name">Tên thể loại</label>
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
          <label for="confirm-edit-sort-order">Thứ tự hiển thị</label>
          <div class="ctl">
            <input
              id="confirm-edit-sort-order"
              type="text"
              :value="confirmedData.sort_order"
              readonly
            />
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
          <label for="done-edit-code">Mã thể loại</label>
          <div class="ctl">
            <input
              id="done-edit-code"
              type="text"
              :value="updatedCategory.code"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-edit-name">Tên thể loại</label>
          <div class="ctl">
            <input
              id="done-edit-name"
              type="text"
              :value="updatedCategory.name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-edit-sort-order">Thứ tự hiển thị</label>
          <div class="ctl">
            <input
              id="done-edit-sort-order"
              type="text"
              :value="updatedCategory.sort_order"
              readonly
            />
          </div>
        </div>

        <div class="btns">
          <router-link to="/admin" class="btn pri">
            Trở về trang chủ
          </router-link>
          <router-link to="/admin/categories" class="btn">
            Xem danh sách thể loại
          </router-link>
        </div>
      </template>
    </section>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import StepHeader from '../../components/StepHeader.vue';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const categoryId = ref(null);
const loadingInitial = ref(true);
const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');
const successMessage = ref('Bạn đã cập nhật thành công thể loại.');

const form = reactive({
  code: '',
  name: '',
  sort_order: '',
});

const confirmedData = reactive({
  code: '',
  name: '',
  sort_order: '',
});

const updatedCategory = reactive({
  code: '',
  name: '',
  sort_order: '',
});

const fieldErrors = reactive({
  code: '',
  name: '',
  sort_order: '',
});

function clearErrors() {
  generalError.value = '';
  fieldErrors.code = '';
  fieldErrors.name = '';
  fieldErrors.sort_order = '';
}

function applyServerErrors(err, fallbackMessage) {
  const serverErrors =
    err?.errors && typeof err.errors === 'object' ? err.errors : {};
  let hasFieldError = false;

  if (serverErrors.code) {
    fieldErrors.code = String(serverErrors.code);
    hasFieldError = true;
  }
  if (serverErrors.name) {
    fieldErrors.name = String(serverErrors.name);
    hasFieldError = true;
  }
  if (serverErrors.sort_order) {
    fieldErrors.sort_order = String(serverErrors.sort_order);
    hasFieldError = true;
  }

  if (!hasFieldError) {
    generalError.value = err?.message || fallbackMessage;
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

function parsePositiveId(raw) {
  const str = String(raw ?? '').trim();
  if (!/^[1-9]\d*$/.test(str)) {
    return null;
  }
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

async function loadCategory() {
  const parsedId = parsePositiveId(route.params.id);
  if (parsedId === null) {
    await router.replace('/admin/categories');
    return;
  }

  categoryId.value = parsedId;
  loadingInitial.value = true;
  clearErrors();

  try {
    const res = await apiRequest('category.php', {
      method: 'GET',
      query: { id: parsedId },
    });

    const cat = res?.data;
    if (!cat || typeof cat !== 'object') {
      await router.replace('/admin/categories');
      return;
    }

    form.code = String(cat.code ?? '');
    form.name = String(cat.name ?? '');
    form.sort_order =
      cat.sort_order !== undefined && cat.sort_order !== null
        ? String(cat.sort_order)
        : '';
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404 || err?.status === 400) {
      await router.replace('/admin/categories');
      return;
    }
    generalError.value = err?.message || 'Không thể tải thông tin thể loại.';
  } finally {
    loadingInitial.value = false;
  }
}

async function handleValidate() {
  if (submitting.value || categoryId.value === null) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('category.php', {
      method: 'POST',
      query: { action: 'validate', id: categoryId.value },
      body: {
        code: form.code,
        name: form.name,
        sort_order: form.sort_order,
      },
      csrfToken: authStore.csrfToken,
    });

    const normalized = res?.data ?? {};
    const nextCode = normalized.code ?? form.code;
    const nextName = normalized.name ?? form.name;
    const nextSortOrder =
      normalized.sort_order !== undefined && normalized.sort_order !== null
        ? String(normalized.sort_order)
        : form.sort_order;

    confirmedData.code = nextCode;
    confirmedData.name = nextName;
    confirmedData.sort_order = nextSortOrder;

    form.code = nextCode;
    form.name = nextName;
    form.sort_order = nextSortOrder;

    currentStep.value = 2;
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404 || err?.status === 400) {
      await router.replace('/admin/categories');
      return;
    }
    applyServerErrors(err, 'Dữ liệu nhập không hợp lệ. Vui lòng kiểm tra lại.');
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
  if (submitting.value || categoryId.value === null) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('category.php', {
      method: 'PUT',
      query: { id: categoryId.value },
      body: {
        code: confirmedData.code,
        name: confirmedData.name,
        sort_order: confirmedData.sort_order,
      },
      csrfToken: authStore.csrfToken,
    });

    const saved = res?.data ?? {};
    updatedCategory.code = saved.code ?? confirmedData.code;
    updatedCategory.name = saved.name ?? confirmedData.name;
    updatedCategory.sort_order =
      saved.sort_order !== undefined && saved.sort_order !== null
        ? String(saved.sort_order)
        : confirmedData.sort_order;

    successMessage.value =
      res?.message || 'Bạn đã cập nhật thành công thể loại.';
    currentStep.value = 3;
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404 || err?.status === 400) {
      await router.replace('/admin/categories');
      return;
    }

    if (err?.status === 422) {
      applyServerErrors(err, 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.');
      currentStep.value = 1;
    } else {
      generalError.value =
        err?.message || 'Không thể cập nhật thể loại. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  loadCategory();
});
</script>

<style scoped>
.loading-box {
  text-align: center;
  color: var(--muted);
  padding: 24px 12px;
}
</style>
