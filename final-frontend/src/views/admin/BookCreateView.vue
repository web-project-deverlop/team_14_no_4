<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="SÁCH > ĐĂNG KÝ" :current-step="currentStep" />

      <div v-if="loadingCategories" class="loading-box">
        Đang tải danh mục thể loại...
      </div>

      <!-- Step 1: Input -->
      <template v-else-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <div class="fr">
            <label for="book-category">Thể loại</label>
            <div class="ctl">
              <div v-if="fieldErrors.category_id" class="field-error" role="alert">
                {{ fieldErrors.category_id }}
              </div>
              <select
                id="book-category"
                v-model="form.category_id"
                name="category_id"
                :class="{ 'has-error': Boolean(fieldErrors.category_id) }"
                :disabled="submitting"
              >
                <option value="">-- Chọn --</option>
                <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
                  {{ cat.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="fr">
            <label for="book-isbn">ISBN</label>
            <div class="ctl">
              <div v-if="fieldErrors.isbn" class="field-error" role="alert">
                {{ fieldErrors.isbn }}
              </div>
              <input
                id="book-isbn"
                v-model="form.isbn"
                type="text"
                name="isbn"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.isbn) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc; gồm đúng 10 hoặc 13 chữ số (có thể kèm dấu gạch ngang)</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-name">Tên sách</label>
            <div class="ctl">
              <div v-if="fieldErrors.name" class="field-error" role="alert">
                {{ fieldErrors.name }}
              </div>
              <input
                id="book-name"
                v-model="form.name"
                type="text"
                name="name"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.name) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 250 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-author">Tác giả</label>
            <div class="ctl">
              <div v-if="fieldErrors.author" class="field-error" role="alert">
                {{ fieldErrors.author }}
              </div>
              <input
                id="book-author"
                v-model="form.author"
                type="text"
                name="author"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.author) }"
                :disabled="submitting"
              />
              <span class="hint">Tối đa 250 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-publisher">Nhà xuất bản</label>
            <div class="ctl">
              <div v-if="fieldErrors.publisher" class="field-error" role="alert">
                {{ fieldErrors.publisher }}
              </div>
              <input
                id="book-publisher"
                v-model="form.publisher"
                type="text"
                name="publisher"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.publisher) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc; tối đa 100 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-publish-year">Năm xuất bản</label>
            <div class="ctl">
              <div v-if="fieldErrors.publish_year" class="field-error" role="alert">
                {{ fieldErrors.publish_year }}
              </div>
              <input
                id="book-publish-year"
                v-model="form.publish_year"
                type="text"
                inputmode="numeric"
                name="publish_year"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.publish_year) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc; số nguyên từ 1900 đến {{ maxPublishYear }}</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-shelf">Vị trí kệ</label>
            <div class="ctl">
              <div v-if="fieldErrors.shelf" class="field-error" role="alert">
                {{ fieldErrors.shelf }}
              </div>
              <input
                id="book-shelf"
                v-model="form.shelf"
                type="text"
                name="shelf"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.shelf) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc; tối đa 20 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-quantity">Số lượng</label>
            <div class="ctl">
              <div v-if="fieldErrors.quantity" class="field-error" role="alert">
                {{ fieldErrors.quantity }}
              </div>
              <input
                id="book-quantity"
                v-model="form.quantity"
                type="text"
                inputmode="numeric"
                name="quantity"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.quantity) }"
                :disabled="submitting"
              />
              <span class="hint">Số nguyên từ 1 đến 999</span>
            </div>
          </div>

          <div class="fr">
            <label for="book-cover">Ảnh bìa</label>
            <div class="ctl">
              <div v-if="fieldErrors.cover" class="field-error" role="alert">
                {{ fieldErrors.cover }}
              </div>
              <input
                id="book-cover"
                ref="fileInputRef"
                type="file"
                name="cover"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                :disabled="submitting"
                @change="handleFileChange"
              />
              <span class="hint">Không bắt buộc; định dạng jpg, jpeg hoặc png; dung lượng tối đa 2MB</span>
              <div v-if="coverPreviewUrl" class="cover-preview-wrap">
                <img
                  :src="coverPreviewUrl"
                  alt="Xem trước ảnh bìa"
                  class="cover-preview-img"
                />
                <div class="cover-preview-meta">
                  <span class="cover-filename">{{ selectedFile?.name }}</span>
                  <button
                    type="button"
                    class="btn sm"
                    :disabled="submitting"
                    @click="clearSelectedFile"
                  >
                    Bỏ chọn ảnh
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="fr">
            <label for="book-description">Mô tả</label>
            <div class="ctl">
              <div v-if="fieldErrors.description" class="field-error" role="alert">
                {{ fieldErrors.description }}
              </div>
              <textarea
                id="book-description"
                v-model="form.description"
                name="description"
                rows="5"
                :class="{ 'has-error': Boolean(fieldErrors.description) }"
                :disabled="submitting"
              ></textarea>
              <span class="hint">Không bắt buộc; tối đa 2000 ký tự</span>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
            </button>
            <router-link to="/admin/books" class="btn">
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
          <label for="confirm-book-category">Thể loại</label>
          <div class="ctl">
            <input
              id="confirm-book-category"
              type="text"
              :value="getCategoryDisplayName(confirmedData.category_id)"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-isbn">ISBN</label>
          <div class="ctl">
            <input
              id="confirm-book-isbn"
              type="text"
              :value="confirmedData.isbn || '(Không có)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-name">Tên sách</label>
          <div class="ctl">
            <input id="confirm-book-name" type="text" :value="confirmedData.name" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-author">Tác giả</label>
          <div class="ctl">
            <input id="confirm-book-author" type="text" :value="confirmedData.author" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-publisher">Nhà xuất bản</label>
          <div class="ctl">
            <input
              id="confirm-book-publisher"
              type="text"
              :value="confirmedData.publisher || '(Không có)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-year">Năm xuất bản</label>
          <div class="ctl">
            <input
              id="confirm-book-year"
              type="text"
              :value="confirmedData.publish_year ? String(confirmedData.publish_year) : '(Không có)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-shelf">Vị trí kệ</label>
          <div class="ctl">
            <input
              id="confirm-book-shelf"
              type="text"
              :value="confirmedData.shelf || '(Không có)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-quantity">Số lượng</label>
          <div class="ctl">
            <input
              id="confirm-book-quantity"
              type="text"
              :value="String(confirmedData.quantity)"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label>Ảnh bìa</label>
          <div class="ctl">
            <div v-if="coverPreviewUrl" class="cover-preview-wrap">
              <img
                :src="coverPreviewUrl"
                alt="Ảnh bìa đã chọn"
                class="cover-preview-img"
              />
              <span class="cover-filename">{{ selectedFile?.name }}</span>
            </div>
            <input v-else type="text" value="(Không có)" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-description">Mô tả</label>
          <div class="ctl">
            <textarea
              id="confirm-book-description"
              rows="5"
              :value="confirmedData.description || ''"
              readonly
            ></textarea>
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
        <p class="msg" role="status">{{ successMessage }}</p>
        <p class="center">
          <router-link to="/admin">Trở về trang chủ</router-link>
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

const maxPublishYear = new Date().getFullYear();

const loadingCategories = ref(true);
const categories = ref([]);
const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');
const successMessage = ref('Bạn đã đăng ký thành công sách.');

const fileInputRef = ref(null);
const selectedFile = ref(null);
const coverPreviewUrl = ref('');

const form = reactive({
  category_id: '',
  isbn: '',
  name: '',
  author: '',
  publisher: '',
  publish_year: '',
  shelf: '',
  quantity: '',
  description: '',
});

const confirmedData = reactive({
  category_id: '',
  isbn: '',
  name: '',
  author: '',
  publisher: '',
  publish_year: '',
  shelf: '',
  quantity: '',
  description: '',
});

const fieldErrors = reactive({
  category_id: '',
  isbn: '',
  name: '',
  author: '',
  publisher: '',
  publish_year: '',
  shelf: '',
  quantity: '',
  description: '',
  cover: '',
});

const FIELD_KEYS = [
  'category_id',
  'isbn',
  'name',
  'author',
  'publisher',
  'publish_year',
  'shelf',
  'quantity',
  'description',
  'cover',
];

function clearErrors() {
  generalError.value = '';
  for (const key of FIELD_KEYS) {
    fieldErrors[key] = '';
  }
}

function revokePreviewUrl() {
  if (coverPreviewUrl.value) {
    URL.revokeObjectURL(coverPreviewUrl.value);
    coverPreviewUrl.value = '';
  }
}

function getCategoryDisplayName(categoryId) {
  const found = categories.value.find((c) => String(c.id) === String(categoryId));
  return found ? found.name : String(categoryId || '');
}

function handleFileChange(event) {
  const file = event.target?.files?.[0] || null;
  revokePreviewUrl();
  selectedFile.value = file;
  fieldErrors.cover = '';
  if (file) {
    coverPreviewUrl.value = URL.createObjectURL(file);
  }
}

function clearSelectedFile() {
  revokePreviewUrl();
  selectedFile.value = null;
  fieldErrors.cover = '';
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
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
  if (errorsMap.file && !fieldErrors.cover) {
    fieldErrors.cover = String(errorsMap.file);
    applied = true;
  }
  return applied;
}

async function handleAuthError(err) {
  if (err?.status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (err?.status === 403) {
    await router.push(authStore.role === 'user' ? '/user' : '/login');
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function loadCategories() {
  loadingCategories.value = true;
  try {
    const res = await apiRequest('book.php', {
      method: 'GET',
      query: { page: 1, per_page: 10 },
    });
    const list = res?.data?.categories;
    categories.value = Array.isArray(list) ? list : [];
  } catch (err) {
    if (await handleAuthError(err)) return;
    generalError.value = err?.message || 'Không thể tải danh mục thể loại.';
  } finally {
    loadingCategories.value = false;
  }
}

function buildPayload(source) {
  return {
    category_id: source.category_id,
    isbn: source.isbn,
    name: source.name,
    author: source.author,
    publisher: source.publisher,
    publish_year: source.publish_year,
    shelf: source.shelf,
    quantity: source.quantity,
    description: source.description,
  };
}

async function handleValidate() {
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const validatePromise = apiRequest('book.php', {
      method: 'POST',
      query: { action: 'validate' },
      body: buildPayload(form),
      csrfToken: authStore.csrfToken,
    });

    let uploadPromise = Promise.resolve(null);
    if (selectedFile.value) {
      const fd = new FormData();
      fd.append('file', selectedFile.value);
      uploadPromise = apiUpload(
        'upload.php',
        fd,
        authStore.csrfToken,
        { target: 'cover', dry_run: 1 }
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
        fieldErrors.cover =
          err?.message || 'Ảnh bìa không hợp lệ. Vui lòng chọn lại.';
        hasFieldError = true;
      }
    }

    if (hasAnyError) {
      if (!hasFieldError) {
        generalError.value =
          firstGeneralMessage || 'Dữ liệu sách không hợp lệ. Vui lòng kiểm tra lại.';
      }
      return;
    }

    const normalized = validateResult.value?.data?.normalized ?? {};
    confirmedData.category_id =
      normalized.category_id !== undefined && normalized.category_id !== null
        ? String(normalized.category_id)
        : form.category_id;
    confirmedData.isbn = normalized.isbn ?? '';
    confirmedData.name = normalized.name ?? form.name;
    confirmedData.author = normalized.author ?? form.author;
    confirmedData.publisher = normalized.publisher ?? '';
    confirmedData.publish_year =
      normalized.publish_year !== undefined && normalized.publish_year !== null
        ? String(normalized.publish_year)
        : '';
    confirmedData.shelf = normalized.shelf ?? '';
    confirmedData.quantity =
      normalized.quantity !== undefined && normalized.quantity !== null
        ? String(normalized.quantity)
        : form.quantity;
    confirmedData.description = normalized.description ?? '';

    form.category_id = confirmedData.category_id;
    form.isbn = confirmedData.isbn;
    form.name = confirmedData.name;
    form.author = confirmedData.author;
    form.publisher = confirmedData.publisher;
    form.publish_year = confirmedData.publish_year;
    form.shelf = confirmedData.shelf;
    form.quantity = confirmedData.quantity;
    form.description = confirmedData.description;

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
  submitting.value = true;

  try {
    await ensureCsrfToken();

    let uploadedFilename = '';
    if (selectedFile.value) {
      const fd = new FormData();
      fd.append('file', selectedFile.value);
      const up = await apiUpload(
        'upload.php',
        fd,
        authStore.csrfToken,
        { target: 'cover' }
      );
      uploadedFilename = up?.data?.filename || '';
      if (!uploadedFilename) {
        throw new Error('Không nhận được tên tệp ảnh bìa sau khi tải lên.');
      }
    }

    const body = buildPayload(confirmedData);
    if (uploadedFilename) {
      body.cover = uploadedFilename;
    }

    const res = await apiRequest('book.php', {
      method: 'POST',
      body,
      csrfToken: authStore.csrfToken,
    });

    successMessage.value = res?.message || 'Bạn đã đăng ký thành công sách.';
    currentStep.value = 3;
  } catch (err) {
    if (await handleAuthError(err)) return;

    if (err?.status === 422) {
      const hasFieldError = applyFieldErrorsFromMap(err?.errors);
      if (!hasFieldError) {
        generalError.value =
          err?.message || 'Dữ liệu sách không hợp lệ. Vui lòng kiểm tra lại.';
      }
      currentStep.value = 1;
    } else {
      generalError.value =
        err?.message || 'Không thể thêm sách. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  loadCategories();
});

onBeforeUnmount(() => {
  revokePreviewUrl();
});
</script>

<style scoped>
.loading-box {
  padding: 24px 12px;
  text-align: center;
  color: var(--muted);
}

.cover-preview-wrap {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
}

.cover-preview-img {
  width: 72px;
  height: 96px;
  border-radius: 4px;
  object-fit: cover;
  border: 1px solid var(--line);
  background: var(--sky-xl);
}

.cover-preview-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.cover-filename {
  font-size: 12px;
  color: var(--muted);
  word-break: break-all;
}
</style>
