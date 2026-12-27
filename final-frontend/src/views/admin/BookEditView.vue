<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="SÁCH > SỬA" :current-step="currentStep" />

      <div v-if="loadingBook" class="alert alert-info">
        Đang tải thông tin sách...
      </div>

      <!-- Buoc 1: Nhap thong tin -->
      <template v-else-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <div class="fr">
            <label for="edit-book-category">Thể loại</label>
            <div class="ctl">
              <div v-if="fieldErrors.category_id" class="field-error" role="alert">
                {{ fieldErrors.category_id }}
              </div>
              <select
                id="edit-book-category"
                v-model="form.category_id"
                name="category_id"
                :class="{ 'has-error': Boolean(fieldErrors.category_id) }"
                :disabled="submitting"
              >
                <option value="">-- Chọn thể loại --</option>
                <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
                  {{ cat.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-isbn">ISBN</label>
            <div class="ctl">
              <div v-if="fieldErrors.isbn" class="field-error" role="alert">
                {{ fieldErrors.isbn }}
              </div>
              <input
                id="edit-book-isbn"
                v-model="form.isbn"
                type="text"
                name="isbn"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.isbn) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc; 10 hoặc 13 chữ số (có thể nhập dấu gạch ngang)</span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-name">Tên sách</label>
            <div class="ctl">
              <div v-if="fieldErrors.name" class="field-error" role="alert">
                {{ fieldErrors.name }}
              </div>
              <input
                id="edit-book-name"
                v-model="form.name"
                type="text"
                name="name"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.name) }"
                :disabled="submitting"
              />
              <span class="hint">Bắt buộc, tối đa 250 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-author">Tác giả</label>
            <div class="ctl">
              <div v-if="fieldErrors.author" class="field-error" role="alert">
                {{ fieldErrors.author }}
              </div>
              <input
                id="edit-book-author"
                v-model="form.author"
                type="text"
                name="author"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.author) }"
                :disabled="submitting"
              />
              <span class="hint">Bắt buộc, tối đa 250 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-publisher">Nhà xuất bản</label>
            <div class="ctl">
              <div v-if="fieldErrors.publisher" class="field-error" role="alert">
                {{ fieldErrors.publisher }}
              </div>
              <input
                id="edit-book-publisher"
                v-model="form.publisher"
                type="text"
                name="publisher"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.publisher) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc, tối đa 100 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-publish-year">Năm xuất bản</label>
            <div class="ctl">
              <div v-if="fieldErrors.publish_year" class="field-error" role="alert">
                {{ fieldErrors.publish_year }}
              </div>
              <input
                id="edit-book-publish-year"
                v-model="form.publish_year"
                type="text"
                inputmode="numeric"
                name="publish_year"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.publish_year) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc, số nguyên từ 1900 đến {{ currentYear }}</span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-shelf">Vị trí kệ</label>
            <div class="ctl">
              <div v-if="fieldErrors.shelf" class="field-error" role="alert">
                {{ fieldErrors.shelf }}
              </div>
              <input
                id="edit-book-shelf"
                v-model="form.shelf"
                type="text"
                name="shelf"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.shelf) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc, tối đa 20 ký tự</span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-quantity">Số lượng</label>
            <div class="ctl">
              <div v-if="fieldErrors.quantity" class="field-error" role="alert">
                {{ fieldErrors.quantity }}
              </div>
              <input
                id="edit-book-quantity"
                v-model="form.quantity"
                type="text"
                inputmode="numeric"
                name="quantity"
                autocomplete="off"
                :class="{ 'has-error': Boolean(fieldErrors.quantity) }"
                :disabled="submitting"
              />
              <span class="hint">
                Số nguyên 1–999. Hiện đang có <strong>{{ borrowedCount }}</strong> cuốn được mượn
                (số lượng phải ≥ {{ Math.max(1, borrowedCount) }}).
              </span>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-cover">Ảnh bìa</label>
            <div class="ctl">
              <div v-if="fieldErrors.cover" class="field-error" role="alert">
                {{ fieldErrors.cover }}
              </div>
              <div class="ctl-row">
                <input
                  id="edit-book-cover"
                  ref="coverInputRef"
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  :disabled="submitting"
                  @change="handleCoverChange"
                />
                <button
                  v-if="selectedFile"
                  type="button"
                  class="btn"
                  :disabled="submitting"
                  @click="clearSelectedCover"
                >
                  Giữ ảnh cũ
                </button>
              </div>
              <span class="hint">Không chọn ảnh mới sẽ giữ nguyên ảnh bìa hiện tại (jpg, jpeg, png ≤ 2MB)</span>
              <div v-if="activePreviewUrl" class="cover-preview-box">
                <button
                  type="button"
                  class="cover-thumb-btn"
                  title="Xem ảnh cỡ lớn"
                  @click="openLightbox"
                >
                  <img :src="activePreviewUrl" alt="Ảnh bìa sách" class="cover-preview-img" />
                </button>
                <span class="hint">
                  {{ selectedFile ? `Ảnh mới: ${selectedFile.name}` : 'Ảnh bìa hiện tại' }}
                </span>
              </div>
            </div>
          </div>

          <div class="fr">
            <label for="edit-book-description">Mô tả</label>
            <div class="ctl">
              <div v-if="fieldErrors.description" class="field-error" role="alert">
                {{ fieldErrors.description }}
              </div>
              <textarea
                id="edit-book-description"
                v-model="form.description"
                name="description"
                rows="4"
                :class="{ 'has-error': Boolean(fieldErrors.description) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc, tối đa 2000 ký tự</span>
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

      <!-- Buoc 2: Xac nhan thong tin -->
      <template v-else-if="currentStep === 2">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <div class="fr">
          <label for="edit-book-confirm-category">Thể loại</label>
          <div class="ctl">
            <input id="edit-book-confirm-category" type="text" :value="confirmedData.category_name" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-isbn">ISBN</label>
          <div class="ctl">
            <input id="edit-book-confirm-isbn" type="text" :value="confirmedData.isbn || '(không nhập)'" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-name">Tên sách</label>
          <div class="ctl">
            <input id="edit-book-confirm-name" type="text" :value="confirmedData.name" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-author">Tác giả</label>
          <div class="ctl">
            <input id="edit-book-confirm-author" type="text" :value="confirmedData.author" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-publisher">Nhà xuất bản</label>
          <div class="ctl">
            <input id="edit-book-confirm-publisher" type="text" :value="confirmedData.publisher || '(không nhập)'" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-publish-year">Năm xuất bản</label>
          <div class="ctl">
            <input
              id="edit-book-confirm-publish-year"
              type="text"
              :value="confirmedData.publish_year !== null ? String(confirmedData.publish_year) : '(không nhập)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-shelf">Vị trí kệ</label>
          <div class="ctl">
            <input id="edit-book-confirm-shelf" type="text" :value="confirmedData.shelf || '(không nhập)'" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-quantity">Số lượng</label>
          <div class="ctl">
            <input id="edit-book-confirm-quantity" type="text" :value="String(confirmedData.quantity)" readonly />
          </div>
        </div>

        <div class="fr">
          <label>Ảnh bìa</label>
          <div class="ctl">
            <div v-if="activePreviewUrl" class="cover-preview-box">
              <img :src="activePreviewUrl" alt="Ảnh bìa" class="cover-preview-img" />
              <span class="hint">
                {{ selectedFile ? `Đổi sang ảnh mới: ${selectedFile.name}` : 'Giữ ảnh bìa hiện tại' }}
              </span>
            </div>
            <input v-else type="text" value="(không có ảnh bìa)" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="edit-book-confirm-description">Mô tả</label>
          <div class="ctl">
            <textarea
              id="edit-book-confirm-description"
              :value="confirmedData.description || '(không nhập)'"
              rows="4"
              readonly
            />
          </div>
        </div>

        <div class="btns">
          <button type="button" class="btn" :disabled="submitting" @click="goBackToInput">
            Sửa lại
          </button>
          <button type="button" class="btn pri" :disabled="submitting" @click="handleUpdate">
            {{ submitting ? 'Đang cập nhật...' : 'Cập nhật' }}
          </button>
        </div>
      </template>

      <!-- Buoc 3: Hoan tat -->
      <template v-else>
        <div class="alert alert-success" role="status">
          {{ successMessage }}
        </div>

        <div v-if="updatedBook" class="detail-summary">
          <p class="detail-summary-title">{{ updatedBook.name }}</p>
          <div class="detail-summary-meta">
            <span><strong>Thể loại:</strong> {{ updatedBook.category_name }}</span>
            <span><strong>Tác giả:</strong> {{ updatedBook.author }}</span>
            <span v-if="updatedBook.isbn"><strong>ISBN:</strong> {{ updatedBook.isbn }}</span>
            <span v-if="updatedBook.shelf"><strong>Vị trí kệ:</strong> {{ updatedBook.shelf }}</span>
            <span><strong>Số lượng:</strong> {{ updatedBook.quantity }}</span>
            <span><strong>Còn lại:</strong> {{ updatedBook.available_count }}</span>
          </div>
          <div v-if="updatedBook.cover_url" class="cover-preview-box" style="margin-top: 10px">
            <img :src="buildAssetUrl(updatedBook.cover_url)" :alt="updatedBook.name" class="cover-preview-img" />
          </div>
        </div>

        <div class="btns">
          <router-link to="/admin" class="btn pri">
            Trở về trang chủ
          </router-link>
          <router-link to="/admin/books" class="btn">
            Xem danh sách sách
          </router-link>
        </div>
      </template>
    </section>
  </main>

  <ImageLightbox
    v-model:open="lightboxOpen"
    :src="activePreviewUrl"
    :alt="form.name || 'Ảnh bìa sách'"
    :caption="form.name"
  />
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ImageLightbox from '../../components/ImageLightbox.vue';
import StepHeader from '../../components/StepHeader.vue';
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest, apiUpload, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();
const currentYear = new Date().getFullYear();

const bookId = computed(() => {
  const raw = Number(route.params.id);
  return Number.isInteger(raw) && raw > 0 ? raw : 0;
});

const currentStep = ref(1);
const loadingBook = ref(true);
const submitting = ref(false);
const generalError = ref('');
const successMessage = ref('Bạn đã cập nhật thành công sách.');

const categories = ref([]);
const borrowedCount = ref(0);
const existingCoverUrl = ref('');
const coverInputRef = ref(null);
const selectedFile = ref(null);
const coverPreviewUrl = ref('');
const updatedBook = ref(null);
const lightboxOpen = ref(false);

const activePreviewUrl = computed(() => coverPreviewUrl.value || existingCoverUrl.value);

const form = reactive({
  category_id: '',
  isbn: '',
  name: '',
  author: '',
  publisher: '',
  publish_year: '',
  shelf: '',
  quantity: '1',
  description: '',
});

const confirmedData = reactive({
  category_id: 0,
  category_name: '',
  isbn: null,
  name: '',
  author: '',
  publisher: '',
  publish_year: null,
  shelf: '',
  quantity: 1,
  description: null,
});

const fieldKeys = [
  'category_id',
  'isbn',
  'name',
  'author',
  'publisher',
  'publish_year',
  'shelf',
  'quantity',
  'cover',
  'description',
];

const fieldErrors = reactive(
  Object.fromEntries(fieldKeys.map((key) => [key, '']))
);

function clearErrors() {
  generalError.value = '';
  for (const key of fieldKeys) {
    fieldErrors[key] = '';
  }
}

function revokePreviewUrl() {
  if (coverPreviewUrl.value) {
    URL.revokeObjectURL(coverPreviewUrl.value);
    coverPreviewUrl.value = '';
  }
}

function clearSelectedCover() {
  selectedFile.value = null;
  revokePreviewUrl();
  fieldErrors.cover = '';
  if (coverInputRef.value) {
    coverInputRef.value.value = '';
  }
}

function handleCoverChange(event) {
  fieldErrors.cover = '';
  revokePreviewUrl();
  const file = event.target?.files?.[0] ?? null;
  selectedFile.value = file;
  if (file) {
    coverPreviewUrl.value = URL.createObjectURL(file);
  }
}

function openLightbox() {
  if (!activePreviewUrl.value) return;
  lightboxOpen.value = true;
}

function applyServerErrors(err, fallbackMessage) {
  const serverErrors =
    err?.errors && typeof err.errors === 'object' ? err.errors : {};
  let hasFieldError = false;

  for (const key of fieldKeys) {
    if (serverErrors[key]) {
      fieldErrors[key] = String(serverErrors[key]);
      hasFieldError = true;
    }
  }

  if (!hasFieldError && fallbackMessage) {
    generalError.value = err?.message || fallbackMessage;
  }
}

async function handleAuthError(err) {
  if (err?.status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (err?.status === 403) {
    await router.push(DENIED_ROUTE);
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
}

async function loadBookDetail() {
  if (bookId.value <= 0) {
    await router.replace({
      path: '/admin/books',
      query: { notice: 'ID sách không hợp lệ.' },
    });
    return;
  }

  loadingBook.value = true;
  try {
    const res = await apiRequest('book.php', {
      method: 'GET',
      query: { id: bookId.value },
    });

    const book = res?.data?.book;
    if (!book) {
      await router.replace({
        path: '/admin/books',
        query: { notice: 'Không tìm thấy sách.' },
      });
      return;
    }

    if (Array.isArray(res?.data?.categories)) {
      categories.value = res.data.categories;
    }

    form.category_id = String(book.category_id ?? '');
    form.isbn = book.isbn ?? '';
    form.name = book.name ?? '';
    form.author = book.author ?? '';
    form.publisher = book.publisher ?? '';
    form.publish_year = book.publish_year !== null && book.publish_year !== undefined
      ? String(book.publish_year)
      : '';
    form.shelf = book.shelf ?? '';
    form.quantity = String(book.quantity ?? 1);
    form.description = book.description ?? '';

    borrowedCount.value = Number(book.borrowed_count) || 0;
    existingCoverUrl.value = book.cover_url || '';
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404 || err?.status === 422) {
      await router.replace({
        path: '/admin/books',
        query: { notice: err?.message || 'Không tìm thấy sách.' },
      });
      return;
    }
    generalError.value = err?.message || 'Không thể tải thông tin sách.';
  } finally {
    loadingBook.value = false;
  }
}

function buildPayload(coverFilename = null) {
  const payload = {
    category_id: form.category_id,
    isbn: form.isbn,
    name: form.name,
    author: form.author,
    publisher: form.publisher,
    publish_year: form.publish_year,
    shelf: form.shelf,
    quantity: form.quantity,
    description: form.description,
  };
  if (coverFilename !== null) {
    payload.cover = coverFilename;
  }
  return payload;
}

async function handleValidate() {
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    let validatedBook = null;
    let hasError = false;

    try {
      const res = await apiRequest('book.php', {
        method: 'POST',
        query: { action: 'validate', id: bookId.value },
        body: buildPayload(),
        csrfToken: authStore.csrfToken,
      });
      validatedBook = res?.data?.normalized ?? null;
    } catch (err) {
      if (await handleAuthError(err)) return;
      if (err?.status === 404) {
        await router.replace({
          path: '/admin/books',
          query: { notice: 'Không tìm thấy sách.' },
        });
        return;
      }
      applyServerErrors(err, 'Dữ liệu sách không hợp lệ. Vui lòng kiểm tra lại.');
      hasError = true;
    }

    if (selectedFile.value) {
      try {
        const fd = new FormData();
        fd.append('file', selectedFile.value);
        await apiUpload('upload.php', fd, authStore.csrfToken, {
          target: 'cover',
          dry_run: '1',
        });
      } catch (err) {
        if (await handleAuthError(err)) return;
        if (err?.errors?.cover) {
          fieldErrors.cover = String(err.errors.cover);
        } else {
          fieldErrors.cover = err?.message || 'Ảnh bìa không hợp lệ.';
        }
        hasError = true;
      }
    }

    if (hasError || !validatedBook) {
      return;
    }

    confirmedData.category_id = validatedBook.category_id;
    confirmedData.category_name = validatedBook.category_name || '';
    confirmedData.isbn = validatedBook.isbn;
    confirmedData.name = validatedBook.name;
    confirmedData.author = validatedBook.author;
    confirmedData.publisher = validatedBook.publisher || '';
    confirmedData.publish_year = validatedBook.publish_year;
    confirmedData.shelf = validatedBook.shelf || '';
    confirmedData.quantity = validatedBook.quantity;
    confirmedData.description = validatedBook.description;

    form.category_id = String(validatedBook.category_id);
    form.isbn = validatedBook.isbn ?? '';
    form.name = validatedBook.name;
    form.author = validatedBook.author;
    form.publisher = validatedBook.publisher ?? '';
    form.publish_year = validatedBook.publish_year !== null ? String(validatedBook.publish_year) : '';
    form.shelf = validatedBook.shelf ?? '';
    form.quantity = String(validatedBook.quantity);
    form.description = validatedBook.description ?? '';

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
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    let nextCoverFilename = null;
    if (selectedFile.value) {
      const fd = new FormData();
      fd.append('file', selectedFile.value);
      const uploadRes = await apiUpload('upload.php', fd, authStore.csrfToken, {
        target: 'cover',
      });
      nextCoverFilename = uploadRes?.data?.filename ?? null;
    }

    const res = await apiRequest('book.php', {
      method: 'PUT',
      query: { id: bookId.value },
      body: buildPayload(nextCoverFilename),
      csrfToken: authStore.csrfToken,
    });

    updatedBook.value = res?.data?.book ?? null;
    successMessage.value = res?.message || 'Bạn đã cập nhật thành công sách.';
    currentStep.value = 3;
  } catch (err) {
    if (await handleAuthError(err)) return;
    if (err?.status === 404) {
      await router.replace({
        path: '/admin/books',
        query: { notice: 'Không tìm thấy sách.' },
      });
      return;
    }
    if (err?.status === 422) {
      applyServerErrors(err, 'Dữ liệu sách không hợp lệ. Vui lòng kiểm tra lại.');
      currentStep.value = 1;
    } else {
      generalError.value = err?.message || 'Không thể cập nhật sách. Vui lòng thử lại.';
    }
  } finally {
    submitting.value = false;
  }
}

onMounted(() => {
  loadBookDetail();
});

onBeforeUnmount(() => {
  revokePreviewUrl();
});
</script>
