<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="MƯỢN SÁCH" :current-step="currentStep" />

      <!-- Buoc 1: Nhap thong tin -->
      <template v-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <!-- Ban doc -->
          <div class="fr">
            <label for="loan-reader-search">Bạn đọc</label>
            <div class="ctl">
              <div v-if="fieldErrors.user_id" class="field-error" role="alert">
                {{ fieldErrors.user_id }}
              </div>
              <input
                id="loan-reader-search"
                v-model="readerQuery"
                type="text"
                autocomplete="off"
                placeholder="Tìm theo mã, họ tên hoặc email bạn đọc..."
                :disabled="submitting"
                @input="scheduleReaderSearch"
              />
              <select
                id="loan-reader-select"
                aria-label="Chọn bạn đọc"
                v-model="selectedUserId"
                name="user_id"
                :class="{ 'has-error': Boolean(fieldErrors.user_id) }"
                :disabled="submitting || loadingReaders"
                @change="handleReaderSelected"
              >
                <option value="">
                  {{ loadingReaders ? 'Đang tải bạn đọc...' : '-- Chọn bạn đọc (đang hoạt động) --' }}
                </option>
                <option v-for="r in readers" :key="r.id" :value="String(r.id)">
                  {{ r.display_name }} ({{ r.type_label }}) — {{ r.email }}
                </option>
              </select>
              <span v-if="!loadingReaders && readers.length === 0" class="hint">
                Không tìm thấy bạn đọc đang hoạt động khớp từ khóa.
              </span>

              <div v-if="selectedReader" class="picker-info" :class="{ 'is-blocked': !selectedReader.can_borrow }">
                <div class="picker-info-row">
                  <span><strong>Loại:</strong> {{ selectedReader.type_label }}</span>
                  <span>
                    <strong>Đang mượn:</strong>
                    {{ selectedReader.open_loans_count }} / {{ selectedReader.rule.max_books }} cuốn
                  </span>
                  <span>
                    <strong>Quá hạn:</strong>{{ ' ' }}
                    <span :class="selectedReader.overdue_loans_count > 0 ? 'text-danger' : ''">
                      {{ selectedReader.overdue_loans_count }} phiếu
                    </span>
                  </span>
                  <span><strong>Mượn tối đa:</strong> {{ selectedReader.rule.loan_days }} ngày</span>
                </div>
                <div v-if="!selectedReader.can_borrow" class="picker-warning" role="alert">
                  {{ selectedReader.block_reason }}
                </div>
              </div>
            </div>
          </div>

          <!-- Sach -->
          <div class="fr">
            <label for="loan-book-search">Sách</label>
            <div class="ctl">
              <div v-if="fieldErrors.book_id" class="field-error" role="alert">
                {{ fieldErrors.book_id }}
              </div>
              <input
                id="loan-book-search"
                v-model="bookQuery"
                type="text"
                autocomplete="off"
                placeholder="Tìm theo tên sách, ISBN hoặc tác giả..."
                :disabled="submitting"
                @input="scheduleBookSearch"
              />
              <select
                id="loan-book-select"
                aria-label="Chọn sách"
                v-model="selectedBookId"
                name="book_id"
                :class="{ 'has-error': Boolean(fieldErrors.book_id) }"
                :disabled="submitting || loadingBooks"
              >
                <option value="">
                  {{ loadingBooks ? 'Đang tải danh sách sách...' : '-- Chọn sách còn trong kho --' }}
                </option>
                <option v-for="b in books" :key="b.id" :value="String(b.id)">
                  {{ b.name }} – {{ b.author }} (còn {{ b.available_count }})
                </option>
              </select>
              <span v-if="!loadingBooks && books.length === 0" class="hint">
                Không có đầu sách còn cuốn nào khớp từ khóa.
              </span>

              <div v-if="selectedBook" class="picker-info">
                <div class="picker-info-row">
                  <span v-if="selectedBook.isbn"><strong>ISBN:</strong> {{ selectedBook.isbn }}</span>
                  <span><strong>Vị trí kệ:</strong> {{ selectedBook.shelf || '(chưa ghi)' }}</span>
                  <span>
                    <strong>Còn lại:</strong> {{ selectedBook.available_count }} / {{ selectedBook.quantity }} cuốn
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Ngay muon -->
          <div class="fr">
            <label for="loan-borrowed-date">Ngày mượn</label>
            <div class="ctl">
              <input
                id="loan-borrowed-date"
                type="text"
                :value="serverToday || 'Đang lấy giờ máy chủ...'"
                readonly
              />
              <span class="hint">Lấy theo ngày hiện tại của máy chủ (không cho nhập lùi)</span>
            </div>
          </div>

          <!-- Han tra -->
          <div class="fr">
            <label for="loan-due-date">Hạn trả</label>
            <div class="ctl">
              <div v-if="fieldErrors.return_plan_date" class="field-error" role="alert">
                {{ fieldErrors.return_plan_date }}
              </div>
              <input
                id="loan-due-date"
                v-model="returnPlanDate"
                type="date"
                name="return_plan_date"
                :min="minDueDate || undefined"
                :max="maxDueDate || undefined"
                :class="{ 'has-error': Boolean(fieldErrors.return_plan_date) }"
                :disabled="submitting"
              />
              <span v-if="selectedReader" class="hint">
                Mặc định {{ selectedReader.default_due_date }} (tối đa {{ selectedReader.rule.loan_days }} ngày; có thể chọn ngắn hơn)
              </span>
              <span v-else class="hint">
                Chọn bạn đọc để tự động điền hạn trả mặc định theo quy định
              </span>
            </div>
          </div>

          <!-- Ghi chu -->
          <div class="fr">
            <label for="loan-description">Ghi chú</label>
            <div class="ctl">
              <div v-if="fieldErrors.description" class="field-error" role="alert">
                {{ fieldErrors.description }}
              </div>
              <textarea
                id="loan-description"
                v-model="description"
                name="description"
                rows="3"
                placeholder="Tình trạng sách lúc mượn (rách bìa, ghi chú...)..."
                :class="{ 'has-error': Boolean(fieldErrors.description) }"
                :disabled="submitting"
              />
              <span class="hint">Không bắt buộc, tối đa 500 ký tự</span>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
            </button>
            <router-link to="/admin/ledger" class="btn">
              Về Sổ cái
            </router-link>
            <router-link to="/admin" class="btn">
              Trang chủ
            </router-link>
          </div>
        </form>
      </template>

      <!-- Buoc 2: Xac nhan thong tin -->
      <template v-else-if="currentStep === 2 && preview">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <div class="fr">
          <label for="loan-confirm-reader">Bạn đọc</label>
          <div class="ctl">
            <input
              id="loan-confirm-reader"
              type="text"
              :value="`${preview.user.display_name} (${preview.user.type_label})`"
              readonly
            />
            <span class="hint">
              Email: {{ preview.user.email }} · Đang mượn {{ preview.user.open_loans_count }} / {{ preview.rule.max_books }} cuốn
            </span>
          </div>
        </div>

        <div class="fr">
          <label for="loan-confirm-book">Sách</label>
          <div class="ctl">
            <input
              id="loan-confirm-book"
              type="text"
              :value="`${preview.book.name} – ${preview.book.author}`"
              readonly
            />
            <span class="hint">
              Vị trí kệ: <strong>{{ preview.book.shelf || '(chưa ghi)' }}</strong>
              <template v-if="preview.book.isbn"> · ISBN: {{ preview.book.isbn }}</template>
              · Còn {{ preview.book.available_count }} / {{ preview.book.quantity }} cuốn
            </span>
          </div>
        </div>

        <div class="fr">
          <label for="loan-confirm-borrowed-date">Ngày mượn</label>
          <div class="ctl">
            <input id="loan-confirm-borrowed-date" type="text" :value="preview.borrowed_date" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="loan-confirm-due-date">Hạn trả</label>
          <div class="ctl">
            <input id="loan-confirm-due-date" type="text" :value="preview.return_plan_date" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="loan-confirm-description">Ghi chú</label>
          <div class="ctl">
            <textarea
              id="loan-confirm-description"
              :value="preview.description || '(không có)'"
              rows="3"
              readonly
            />
          </div>
        </div>

        <div class="btns">
          <button type="button" class="btn" :disabled="submitting" @click="goBackToInput">
            Sửa lại
          </button>
          <button type="button" class="btn pri" :disabled="submitting" @click="handleCreateLoan">
            {{ submitting ? 'Đang lưu phiếu mượn...' : 'Lưu phiếu mượn' }}
          </button>
        </div>
      </template>

      <!-- Buoc 3: Hoan tat -->
      <template v-else-if="createdLoan">
        <div class="alert alert-success" role="status">
          Đã lập phiếu mượn: <strong>{{ createdLoan.book_name }}</strong>
          cho <strong>{{ createdLoan.user_display }}</strong>,
          hạn trả <strong>{{ createdLoan.return_plan_date }}</strong>.
        </div>

        <div class="detail-summary">
          <p class="detail-summary-title">Thông tin phiếu mượn #{{ createdLoan.id }}</p>
          <div class="detail-summary-meta">
            <span><strong>Bạn đọc:</strong> {{ createdLoan.user_display }} ({{ createdLoan.user_type_label }})</span>
            <span><strong>Sách:</strong> {{ createdLoan.book_name }}</span>
            <span><strong>Ngày mượn:</strong> {{ createdLoan.borrowed_date }}</span>
            <span><strong>Hạn trả:</strong> {{ createdLoan.return_plan_date }}</span>
            <span v-if="createdLoan.description"><strong>Ghi chú:</strong> {{ createdLoan.description }}</span>
          </div>
        </div>

        <div class="btns">
          <button type="button" class="btn pri" @click="borrowMoreForSameReader">
            Mượn tiếp cho bạn đọc này
          </button>
          <router-link to="/admin/ledger" class="btn">
            Về Sổ cái
          </router-link>
          <router-link to="/admin" class="btn">
            Trở về trang chủ
          </router-link>
        </div>
      </template>
    </section>
  </main>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import StepHeader from '../../components/StepHeader.vue';
import { DENIED_ROUTE } from '../../router/denied';
import { apiRequest } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');

const serverToday = ref('');
const readerQuery = ref('');
const bookQuery = ref('');
const loadingReaders = ref(false);
const loadingBooks = ref(false);

const readers = ref([]);
const books = ref([]);
const selectedUserId = ref('');
const selectedBookId = ref('');
const returnPlanDate = ref('');
const description = ref('');

const preview = ref(null);
const createdLoan = ref(null);

const fieldErrors = reactive({
  user_id: '',
  book_id: '',
  return_plan_date: '',
  description: '',
});

let readerTimer = null;
let bookTimer = null;

const selectedReader = computed(() => {
  const id = Number(selectedUserId.value);
  if (!id) return null;
  return readers.value.find((item) => item.id === id) || null;
});

const selectedBook = computed(() => {
  const id = Number(selectedBookId.value);
  if (!id) return null;
  return books.value.find((item) => item.id === id) || null;
});

const minDueDate = computed(() => {
  if (!serverToday.value) return '';
  const [y, m, d] = serverToday.value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
});

const maxDueDate = computed(() => selectedReader.value?.default_due_date || '');

function clearErrors() {
  generalError.value = '';
  fieldErrors.user_id = '';
  fieldErrors.book_id = '';
  fieldErrors.return_plan_date = '';
  fieldErrors.description = '';
}

function applyServerErrors(err, fallbackMessage) {
  const serverErrors =
    err?.errors && typeof err.errors === 'object' ? err.errors : {};
  let hasFieldError = false;

  for (const key of ['user_id', 'book_id', 'return_plan_date', 'description']) {
    if (serverErrors[key]) {
      fieldErrors[key] = String(serverErrors[key]);
      hasFieldError = true;
    }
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

async function loadReaders(preserveSelection = true) {
  loadingReaders.value = true;
  try {
    const query = { action: 'readers', limit: 50 };
    if (readerQuery.value.trim()) {
      query.q = readerQuery.value.trim();
    }
    const res = await apiRequest('loan.php', { method: 'GET', query });
    const data = res?.data ?? {};
    if (typeof data.today === 'string' && data.today) {
      serverToday.value = data.today;
    }
    readers.value = Array.isArray(data.items) ? data.items : [];

    if (preserveSelection && selectedUserId.value) {
      const stillPresent = readers.value.some((r) => String(r.id) === selectedUserId.value);
      if (!stillPresent) {
        selectedUserId.value = '';
        returnPlanDate.value = '';
      }
    }
  } catch (err) {
    if (await handleAuthError(err)) return;
    generalError.value = err?.message || 'Không thể tải danh sách bạn đọc.';
  } finally {
    loadingReaders.value = false;
  }
}

async function loadBooks(preserveSelection = true) {
  loadingBooks.value = true;
  try {
    const query = { action: 'books', limit: 50 };
    if (bookQuery.value.trim()) {
      query.q = bookQuery.value.trim();
    }
    const res = await apiRequest('loan.php', { method: 'GET', query });
    const data = res?.data ?? {};
    books.value = Array.isArray(data.items) ? data.items : [];

    if (preserveSelection && selectedBookId.value) {
      const stillPresent = books.value.some((b) => String(b.id) === selectedBookId.value);
      if (!stillPresent) {
        selectedBookId.value = '';
      }
    }
  } catch (err) {
    if (await handleAuthError(err)) return;
    generalError.value = err?.message || 'Không thể tải danh sách sách có sẵn.';
  } finally {
    loadingBooks.value = false;
  }
}

function scheduleReaderSearch() {
  if (readerTimer) clearTimeout(readerTimer);
  readerTimer = setTimeout(() => {
    loadReaders(true);
  }, 250);
}

function scheduleBookSearch() {
  if (bookTimer) clearTimeout(bookTimer);
  bookTimer = setTimeout(() => {
    loadBooks(true);
  }, 250);
}

function handleReaderSelected() {
  fieldErrors.user_id = '';
  fieldErrors.return_plan_date = '';
  if (selectedReader.value) {
    returnPlanDate.value = selectedReader.value.default_due_date || '';
  } else {
    returnPlanDate.value = '';
  }
}

async function handleValidate() {
  if (submitting.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('loan.php', {
      method: 'POST',
      query: { action: 'validate' },
      body: {
        user_id: selectedUserId.value,
        book_id: selectedBookId.value,
        return_plan_date: returnPlanDate.value,
        description: description.value,
      },
      csrfToken: authStore.csrfToken,
    });

    preview.value = res?.data?.preview ?? null;
    if (preview.value) {
      returnPlanDate.value = preview.value.return_plan_date;
      description.value = preview.value.description;
      currentStep.value = 2;
    }
  } catch (err) {
    if (await handleAuthError(err)) return;
    applyServerErrors(err, 'Dữ liệu lập phiếu mượn không hợp lệ.');
  } finally {
    submitting.value = false;
  }
}

function goBackToInput() {
  if (submitting.value) return;
  clearErrors();
  currentStep.value = 1;
}

async function handleCreateLoan() {
  if (submitting.value || !preview.value) return;
  clearErrors();
  submitting.value = true;

  try {
    await ensureCsrfToken();

    const res = await apiRequest('loan.php', {
      method: 'POST',
      body: {
        user_id: preview.value.user.id,
        book_id: preview.value.book.id,
        return_plan_date: preview.value.return_plan_date,
        description: preview.value.description,
      },
      csrfToken: authStore.csrfToken,
    });

    createdLoan.value = res?.data?.transaction ?? null;
    currentStep.value = 3;
  } catch (err) {
    if (await handleAuthError(err)) return;
    applyServerErrors(err, 'Không thể lập phiếu mượn. Vui lòng kiểm tra lại.');
    currentStep.value = 1;
    await Promise.all([loadReaders(true), loadBooks(true)]);
  } finally {
    submitting.value = false;
  }
}

async function borrowMoreForSameReader() {
  const keepUserId = createdLoan.value ? String(createdLoan.value.user_id) : selectedUserId.value;
  clearErrors();
  preview.value = null;
  createdLoan.value = null;
  selectedBookId.value = '';
  bookQuery.value = '';
  description.value = '';
  currentStep.value = 1;

  await Promise.all([loadReaders(false), loadBooks(false)]);
  if (keepUserId && readers.value.some((r) => String(r.id) === keepUserId)) {
    selectedUserId.value = keepUserId;
    handleReaderSelected();
  } else {
    selectedUserId.value = '';
    returnPlanDate.value = '';
  }
}

onMounted(() => {
  loadReaders(false);
  loadBooks(false);
});

onBeforeUnmount(() => {
  if (readerTimer) clearTimeout(readerTimer);
  if (bookTimer) clearTimeout(bookTimer);
});
</script>
