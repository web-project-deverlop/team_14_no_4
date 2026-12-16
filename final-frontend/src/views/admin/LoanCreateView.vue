<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader
        title="MƯỢN SÁCH > LẬP PHIẾU MƯỢN"
        :current-step="currentStep"
      />

      <!-- Step 1: Input -->
      <template v-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <!-- Reader selection -->
          <h4 class="sub">1. Chọn bạn đọc</h4>

          <div class="fr">
            <label for="loan-reader-search">Tìm bạn đọc</label>
            <div class="ctl">
              <div v-if="fieldErrors.user_id" class="field-error" role="alert">
                {{ fieldErrors.user_id }}
              </div>
              <div class="search-row">
                <input
                  id="loan-reader-search"
                  v-model="readerQuery"
                  type="text"
                  maxlength="100"
                  placeholder="Nhập mã bạn đọc, họ tên hoặc email..."
                  :disabled="submitting"
                  @input="scheduleReaderSearch"
                  @keydown.enter.prevent="fetchReaders"
                />
                <button
                  type="button"
                  class="btn"
                  :disabled="readerLoading || submitting"
                  @click="fetchReaders"
                >
                  {{ readerLoading ? 'Đang tìm...' : 'Tìm' }}
                </button>
              </div>
            </div>
          </div>

          <div v-if="selectedReader" class="selected-box">
            <div class="selected-box-head">
              <div>
                <strong>Bạn đọc đã chọn:</strong>
                {{ selectedReader.display_name }}
                <span class="tg info">{{ selectedReader.type_label }}</span>
              </div>
              <button
                type="button"
                class="btn btn-sm"
                :disabled="submitting"
                @click="clearSelectedReader"
              >
                Bỏ chọn
              </button>
            </div>
            <div class="selected-box-meta">
              <span>Email: {{ selectedReader.email }}</span>
              <span>
                Đang mượn:
                <strong>{{ selectedReader.open_loans_count }} / {{ selectedReader.rule.max_books }}</strong>
                (còn {{ selectedReader.remaining_quota }} lượt)
              </span>
              <span>
                Hạn mặc định:
                <strong>{{ selectedReader.default_due_date }}</strong>
                ({{ selectedReader.rule.loan_days }} ngày)
              </span>
            </div>
          </div>

          <div v-if="readerError" class="alert alert-error" role="alert">
            {{ readerError }}
          </div>

          <div class="picker-wrap">
            <table class="lst picker-table">
              <thead>
                <tr>
                  <th>Bạn đọc</th>
                  <th>Loại</th>
                  <th class="num">Hạn mức</th>
                  <th>Trạng thái mượn</th>
                  <th>Chọn</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="readerLoading">
                  <td colspan="5" class="empty-cell">
                    Đang tải danh sách bạn đọc...
                  </td>
                </tr>
                <tr v-else-if="readers.length === 0">
                  <td colspan="5" class="empty-cell">
                    Không tìm thấy bạn đọc đang hoạt động phù hợp.
                  </td>
                </tr>
                <tr
                  v-for="reader in readers"
                  v-else
                  :key="reader.id"
                  :class="{
                    'is-selected': selectedReader?.id === reader.id,
                    'is-blocked': !reader.can_borrow,
                  }"
                >
                  <td>
                    <div>{{ reader.display_name }}</div>
                    <div class="cell-sub">{{ reader.email }}</div>
                  </td>
                  <td class="nw">{{ reader.type_label }}</td>
                  <td class="num nw">
                    {{ reader.open_loans_count }} / {{ reader.rule?.max_books ?? 0 }}
                  </td>
                  <td>
                    <div class="status-stack">
                      <span
                        v-if="reader.overdue_loans_count > 0"
                        class="tg qh"
                      >
                        Quá hạn {{ reader.overdue_loans_count }} cuốn
                      </span>
                      <span v-if="reader.can_borrow" class="tg ok">
                        Đủ điều kiện
                      </span>
                      <span v-else class="tg qh">
                        Không thể mượn
                      </span>
                    </div>
                    <div
                      v-if="!reader.can_borrow && reader.block_reason"
                      class="block-reason"
                    >
                      {{ reader.block_reason }}
                    </div>
                  </td>
                  <td class="act">
                    <button
                      type="button"
                      class="btn"
                      :class="{ pri: selectedReader?.id === reader.id }"
                      :disabled="!reader.can_borrow || submitting"
                      :title="!reader.can_borrow ? reader.block_reason : 'Chọn bạn đọc này'"
                      @click="selectReader(reader)"
                    >
                      {{ selectedReader?.id === reader.id ? 'Đã chọn' : 'Chọn' }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Book selection -->
          <h4 class="sub">2. Chọn sách có sẵn</h4>

          <div class="fr">
            <label for="loan-book-search">Tìm sách</label>
            <div class="ctl">
              <div v-if="fieldErrors.book_id" class="field-error" role="alert">
                {{ fieldErrors.book_id }}
              </div>
              <div class="search-row">
                <input
                  id="loan-book-search"
                  v-model="bookQuery"
                  type="text"
                  maxlength="100"
                  placeholder="Nhập tên sách, tác giả hoặc mã ISBN..."
                  :disabled="submitting"
                  @input="scheduleBookSearch"
                  @keydown.enter.prevent="fetchBooks"
                />
                <button
                  type="button"
                  class="btn"
                  :disabled="bookLoading || submitting"
                  @click="fetchBooks"
                >
                  {{ bookLoading ? 'Đang tìm...' : 'Tìm' }}
                </button>
              </div>
            </div>
          </div>

          <div v-if="selectedBook" class="selected-box">
            <div class="selected-box-head">
              <div class="selected-book-info">
                <img
                  v-if="getCoverUrl(selectedBook)"
                  :src="getCoverUrl(selectedBook)"
                  :alt="selectedBook.name"
                  class="book-thumb"
                  @error="markCoverBroken(selectedBook.id)"
                />
                <div v-else class="book-thumb book-thumb-placeholder">Sách</div>
                <div>
                  <div><strong>Sách đã chọn:</strong> {{ selectedBook.name }}</div>
                  <div class="cell-sub">
                    <span v-if="selectedBook.isbn">ISBN: {{ selectedBook.isbn }} · </span>
                    <span>Tác giả: {{ selectedBook.author }}</span>
                    <span v-if="selectedBook.shelf"> · Kệ: {{ selectedBook.shelf }}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                class="btn btn-sm"
                :disabled="submitting"
                @click="clearSelectedBook"
              >
                Bỏ chọn
              </button>
            </div>
            <div class="selected-box-meta">
              <span>Thể loại: {{ selectedBook.category_name }}</span>
              <span>
                Bản có sẵn:
                <strong>{{ selectedBook.available_count }} / {{ selectedBook.quantity }}</strong>
              </span>
            </div>
          </div>

          <div v-if="bookError" class="alert alert-error" role="alert">
            {{ bookError }}
          </div>

          <div class="picker-wrap">
            <table class="lst picker-table">
              <thead>
                <tr>
                  <th>Sách</th>
                  <th>Thể loại / Kệ</th>
                  <th class="num">Có sẵn</th>
                  <th>Chọn</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="bookLoading">
                  <td colspan="4" class="empty-cell">
                    Đang tải danh sách sách có sẵn...
                  </td>
                </tr>
                <tr v-else-if="books.length === 0">
                  <td colspan="4" class="empty-cell">
                    Không tìm thấy sách còn bản có sẵn phù hợp.
                  </td>
                </tr>
                <tr
                  v-for="book in books"
                  v-else
                  :key="book.id"
                  :class="{ 'is-selected': selectedBook?.id === book.id }"
                >
                  <td>
                    <div class="book-cell">
                      <img
                        v-if="getCoverUrl(book)"
                        :src="getCoverUrl(book)"
                        :alt="book.name"
                        class="book-thumb"
                        @error="markCoverBroken(book.id)"
                      />
                      <div v-else class="book-thumb book-thumb-placeholder">Sách</div>
                      <div>
                        <div>{{ book.name }}</div>
                        <div class="cell-sub">
                          <span v-if="book.isbn">ISBN: {{ book.isbn }} · </span>
                          <span>{{ book.author }}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div>{{ book.category_name }}</div>
                    <div v-if="book.shelf" class="cell-sub">Kệ: {{ book.shelf }}</div>
                  </td>
                  <td class="num nw">
                    <span class="tg ok">
                      {{ book.available_count }} / {{ book.quantity }}
                    </span>
                  </td>
                  <td class="act">
                    <button
                      type="button"
                      class="btn"
                      :class="{ pri: selectedBook?.id === book.id }"
                      :disabled="submitting"
                      @click="selectBook(book)"
                    >
                      {{ selectedBook?.id === book.id ? 'Đã chọn' : 'Chọn' }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Loan info -->
          <h4 class="sub">3. Thông tin phiếu mượn</h4>

          <div class="fr">
            <label for="loan-return-plan-date">Hạn trả dự kiến</label>
            <div class="ctl">
              <div
                v-if="fieldErrors.return_plan_date"
                class="field-error"
                role="alert"
              >
                {{ fieldErrors.return_plan_date }}
              </div>
              <input
                id="loan-return-plan-date"
                v-model="form.return_plan_date"
                type="date"
                name="return_plan_date"
                :class="{ 'has-error': Boolean(fieldErrors.return_plan_date) }"
                :disabled="submitting"
              />
              <span v-if="selectedReader" class="hint">
                Mặc định theo quy định {{ selectedReader.type_label }}:
                {{ selectedReader.rule.loan_days }} ngày ({{ selectedReader.default_due_date }}).
              </span>
              <span v-else class="hint">
                Tự động điền theo quy định khi chọn bạn đọc (có thể chỉnh sửa).
              </span>
            </div>
          </div>

          <div class="fr">
            <label for="loan-description">Ghi chú</label>
            <div class="ctl">
              <div
                v-if="fieldErrors.description"
                class="field-error"
                role="alert"
              >
                {{ fieldErrors.description }}
              </div>
              <textarea
                id="loan-description"
                v-model="form.description"
                name="description"
                rows="3"
                maxlength="500"
                placeholder="Ghi chú tình trạng sách hoặc lưu ý khi mượn (tối đa 500 ký tự)..."
                :class="{ 'has-error': Boolean(fieldErrors.description) }"
                :disabled="submitting"
              ></textarea>
              <span class="hint">{{ form.description.length }}/500 ký tự</span>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận thông tin' }}
            </button>
            <router-link to="/admin/ledger" class="btn">
              Sổ mượn trả
            </router-link>
            <router-link to="/admin" class="btn">← Trang chủ</router-link>
          </div>
        </form>
      </template>

      <!-- Step 2: Confirm -->
      <template v-else-if="currentStep === 2 && preview">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <h4 class="sub">Thông tin bạn đọc</h4>
        <div class="fr">
          <label for="confirm-reader-name">Bạn đọc</label>
          <div class="ctl">
            <input
              id="confirm-reader-name"
              type="text"
              :value="preview.user.display_name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-reader-code">Mã bạn đọc / Loại</label>
          <div class="ctl">
            <input
              id="confirm-reader-code"
              type="text"
              :value="`${preview.user.user_code || '(chưa cấp)'} — ${preview.user.type_label}`"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-reader-quota">Hạn mức sau khi mượn</label>
          <div class="ctl">
            <input
              id="confirm-reader-quota"
              type="text"
              :value="quotaAfterBorrowText"
              readonly
            />
          </div>
        </div>

        <h4 class="sub">Thông tin sách</h4>
        <div class="fr">
          <label for="confirm-book-name">Tên sách</label>
          <div class="ctl">
            <div class="confirm-book-row">
              <img
                v-if="getCoverUrl(preview.book)"
                :src="getCoverUrl(preview.book)"
                :alt="preview.book.name"
                class="book-thumb"
                @error="markCoverBroken(preview.book.id)"
              />
              <input
                id="confirm-book-name"
                type="text"
                :value="preview.book.name"
                readonly
              />
            </div>
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-isbn">Mã ISBN</label>
          <div class="ctl">
            <input
              id="confirm-book-isbn"
              type="text"
              :value="preview.book.isbn || '(không có)'"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-book-available">Số bản có sẵn</label>
          <div class="ctl">
            <input
              id="confirm-book-available"
              type="text"
              :value="`${preview.book.available_count} / ${preview.book.quantity} (còn ${Math.max(0, preview.book.available_count - 1)} sau khi mượn)`"
              readonly
            />
          </div>
        </div>

        <h4 class="sub">Chi tiết phiếu mượn</h4>
        <div class="fr">
          <label for="confirm-borrowed-date">Ngày mượn</label>
          <div class="ctl">
            <input
              id="confirm-borrowed-date"
              type="text"
              :value="preview.borrowed_date"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-return-plan-date">Hạn trả dự kiến</label>
          <div class="ctl">
            <input
              id="confirm-return-plan-date"
              type="text"
              :value="preview.return_plan_date"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-description">Ghi chú</label>
          <div class="ctl">
            <textarea
              id="confirm-description"
              rows="3"
              :value="preview.description || '(Không có)'"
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
            {{ submitting ? 'Đang lập phiếu...' : 'Lập phiếu mượn' }}
          </button>
        </div>
      </template>

      <!-- Step 3: Complete -->
      <template v-else-if="createdTransaction">
        <div class="alert alert-success" role="status">
          {{ successMessage }}
        </div>

        <div class="fr">
          <label for="done-id">Mã phiếu mượn</label>
          <div class="ctl">
            <input
              id="done-id"
              type="text"
              :value="`#${createdTransaction.id}`"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-reader">Bạn đọc</label>
          <div class="ctl">
            <input
              id="done-reader"
              type="text"
              :value="`${createdTransaction.user_display} (${createdTransaction.user_type_label})`"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-book">Sách</label>
          <div class="ctl">
            <input
              id="done-book"
              type="text"
              :value="createdTransaction.book_isbn ? `${createdTransaction.book_name} — ISBN: ${createdTransaction.book_isbn}` : createdTransaction.book_name"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-borrowed-date">Ngày mượn</label>
          <div class="ctl">
            <input
              id="done-borrowed-date"
              type="text"
              :value="createdTransaction.borrowed_date"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-return-plan-date">Hạn trả dự kiến</label>
          <div class="ctl">
            <input
              id="done-return-plan-date"
              type="text"
              :value="createdTransaction.return_plan_date"
              readonly
            />
          </div>
        </div>

        <div class="fr">
          <label for="done-description">Ghi chú</label>
          <div class="ctl">
            <textarea
              id="done-description"
              rows="2"
              :value="createdTransaction.description || '(Không có)'"
              readonly
            ></textarea>
          </div>
        </div>

        <div class="btns">
          <router-link to="/admin/ledger" class="btn pri">
            Xem sổ mượn trả
          </router-link>
          <button type="button" class="btn" @click="handleReset">
            Lập phiếu tiếp
          </button>
          <router-link to="/admin" class="btn">← Trang chủ</router-link>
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
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const router = useRouter();

const currentStep = ref(1);
const submitting = ref(false);
const generalError = ref('');
const successMessage = ref('Lập phiếu mượn thành công.');

const readerQuery = ref('');
const readerLoading = ref(false);
const readerError = ref('');
const readers = ref([]);
const selectedReader = ref(null);

const bookQuery = ref('');
const bookLoading = ref(false);
const bookError = ref('');
const books = ref([]);
const selectedBook = ref(null);

const brokenCovers = reactive({});

const form = reactive({
  user_id: null,
  book_id: null,
  return_plan_date: '',
  description: '',
});

const fieldErrors = reactive({
  user_id: '',
  book_id: '',
  return_plan_date: '',
  description: '',
});

const preview = ref(null);
const createdTransaction = ref(null);

let isUnmounted = false;
let readerRequestId = 0;
let bookRequestId = 0;
let readerDebounceTimer = null;
let bookDebounceTimer = null;

const quotaAfterBorrowText = computed(() => {
  if (!preview.value) return '';
  const open = Number(preview.value.user?.open_loans_count ?? 0);
  const maxBooks = Number(preview.value.rule?.max_books ?? 0);
  const afterOpen = open + 1;
  const afterRemaining = Math.max(0, maxBooks - afterOpen);
  return `${afterOpen} / ${maxBooks} quyển (còn ${afterRemaining} lượt)`;
});

function clearErrors() {
  generalError.value = '';
  fieldErrors.user_id = '';
  fieldErrors.book_id = '';
  fieldErrors.return_plan_date = '';
  fieldErrors.description = '';
}

function getCoverUrl(book) {
  if (!book || !book.cover || brokenCovers[book.id]) {
    return '';
  }
  return buildAssetUrl(book.cover, 'cover');
}

function markCoverBroken(bookId) {
  if (bookId !== undefined && bookId !== null) {
    brokenCovers[bookId] = true;
  }
}

async function handleAuthError(err) {
  const status = err?.code ?? err?.status;
  if (status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (status === 403) {
    await router.push('/user');
    return true;
  }
  return false;
}

async function ensureCsrfToken() {
  if (!authStore.csrfToken) {
    await authStore.fetchMe(true);
  }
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
  } else if (err?.message && (err?.code === 409 || err?.status === 409)) {
    generalError.value = err.message;
  }
}

async function fetchReaders() {
  if (readerDebounceTimer) {
    clearTimeout(readerDebounceTimer);
    readerDebounceTimer = null;
  }
  const reqId = ++readerRequestId;
  readerLoading.value = true;
  readerError.value = '';

  try {
    const res = await apiRequest('loan.php', {
      method: 'GET',
      query: {
        action: 'readers',
        q: readerQuery.value.trim(),
        limit: 15,
      },
    });
    if (isUnmounted || reqId !== readerRequestId) return;
    readers.value = Array.isArray(res?.data?.items) ? res.data.items : [];
  } catch (err) {
    if (isUnmounted || reqId !== readerRequestId) return;
    if (await handleAuthError(err)) return;
    readers.value = [];
    readerError.value = err?.message || 'Không thể tải danh sách bạn đọc.';
  } finally {
    if (!isUnmounted && reqId === readerRequestId) {
      readerLoading.value = false;
    }
  }
}

function scheduleReaderSearch() {
  if (readerDebounceTimer) {
    clearTimeout(readerDebounceTimer);
  }
  readerDebounceTimer = setTimeout(() => {
    fetchReaders();
  }, 300);
}

async function fetchBooks() {
  if (bookDebounceTimer) {
    clearTimeout(bookDebounceTimer);
    bookDebounceTimer = null;
  }
  const reqId = ++bookRequestId;
  bookLoading.value = true;
  bookError.value = '';

  try {
    const res = await apiRequest('loan.php', {
      method: 'GET',
      query: {
        action: 'books',
        q: bookQuery.value.trim(),
        limit: 15,
      },
    });
    if (isUnmounted || reqId !== bookRequestId) return;
    books.value = Array.isArray(res?.data?.items) ? res.data.items : [];
  } catch (err) {
    if (isUnmounted || reqId !== bookRequestId) return;
    if (await handleAuthError(err)) return;
    books.value = [];
    bookError.value = err?.message || 'Không thể tải danh sách sách có sẵn.';
  } finally {
    if (!isUnmounted && reqId === bookRequestId) {
      bookLoading.value = false;
    }
  }
}

function scheduleBookSearch() {
  if (bookDebounceTimer) {
    clearTimeout(bookDebounceTimer);
  }
  bookDebounceTimer = setTimeout(() => {
    fetchBooks();
  }, 300);
}

function selectReader(reader) {
  if (!reader?.can_borrow || submitting.value) return;
  selectedReader.value = reader;
  form.user_id = reader.id;
  form.return_plan_date = reader.default_due_date || '';
  fieldErrors.user_id = '';
  fieldErrors.return_plan_date = '';
}

function clearSelectedReader() {
  if (submitting.value) return;
  selectedReader.value = null;
  form.user_id = null;
}

function selectBook(book) {
  if (submitting.value) return;
  selectedBook.value = book;
  form.book_id = book.id;
  fieldErrors.book_id = '';
}

function clearSelectedBook() {
  if (submitting.value) return;
  selectedBook.value = null;
  form.book_id = null;
}

async function handleValidate() {
  if (submitting.value) return;
  clearErrors();

  let hasClientError = false;
  if (!form.user_id) {
    fieldErrors.user_id = 'Vui lòng chọn bạn đọc hợp lệ.';
    hasClientError = true;
  }
  if (!form.book_id) {
    fieldErrors.book_id = 'Vui lòng chọn sách hợp lệ.';
    hasClientError = true;
  }
  if (hasClientError) {
    return;
  }

  submitting.value = true;
  try {
    await ensureCsrfToken();

    const res = await apiRequest('loan.php', {
      method: 'POST',
      query: { action: 'validate' },
      body: {
        user_id: form.user_id,
        book_id: form.book_id,
        return_plan_date: form.return_plan_date || null,
        description: form.description,
      },
      csrfToken: authStore.csrfToken,
    });

    if (isUnmounted) return;

    const previewData = res?.data?.preview ?? null;
    if (!res?.data?.valid || !previewData) {
      generalError.value = 'Phản hồi kiểm tra phiếu mượn không hợp lệ.';
      return;
    }

    preview.value = previewData;
    form.return_plan_date = previewData.return_plan_date || form.return_plan_date;
    form.description = previewData.description ?? '';
    currentStep.value = 2;
  } catch (err) {
    if (isUnmounted) return;
    if (await handleAuthError(err)) return;
    applyServerErrors(
      err,
      'Dữ liệu lập phiếu mượn không hợp lệ. Vui lòng kiểm tra lại.'
    );
  } finally {
    if (!isUnmounted) {
      submitting.value = false;
    }
  }
}

function goBackToInput() {
  if (submitting.value) return;
  clearErrors();
  currentStep.value = 1;
}

async function handleCreate() {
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
        description: preview.value.description ?? '',
      },
      csrfToken: authStore.csrfToken,
    });

    if (isUnmounted) return;

    createdTransaction.value = res?.data?.transaction ?? null;
    successMessage.value = res?.message || 'Lập phiếu mượn thành công.';
    currentStep.value = 3;
  } catch (err) {
    if (isUnmounted) return;
    if (await handleAuthError(err)) return;

    const status = err?.code ?? err?.status;
    if (status === 422 || status === 409) {
      applyServerErrors(
        err,
        'Không thể lập phiếu mượn do điều kiện mượn đã thay đổi.'
      );
      currentStep.value = 1;
      fetchReaders();
      fetchBooks();
    } else {
      generalError.value =
        err?.message || 'Không thể lập phiếu mượn. Vui lòng thử lại.';
    }
  } finally {
    if (!isUnmounted) {
      submitting.value = false;
    }
  }
}

function handleReset() {
  clearErrors();
  selectedReader.value = null;
  selectedBook.value = null;
  form.user_id = null;
  form.book_id = null;
  form.return_plan_date = '';
  form.description = '';
  preview.value = null;
  createdTransaction.value = null;
  successMessage.value = 'Lập phiếu mượn thành công.';
  currentStep.value = 1;
  fetchReaders();
  fetchBooks();
}

onMounted(() => {
  fetchReaders();
  fetchBooks();
});

onBeforeUnmount(() => {
  isUnmounted = true;
  readerRequestId += 1;
  bookRequestId += 1;
  if (readerDebounceTimer) clearTimeout(readerDebounceTimer);
  if (bookDebounceTimer) clearTimeout(bookDebounceTimer);
});
</script>

<style scoped>
.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 440px;
}

.search-row input[type="text"] {
  flex: 1;
  max-width: none;
}

.picker-wrap {
  width: 100%;
  max-height: 280px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 6px;
  margin: 0 0 16px;
}

.picker-table {
  margin: 0;
}

.picker-table tbody tr.is-selected td {
  background: var(--sky-l);
}

.picker-table tbody tr.is-blocked td {
  background: #fafafa;
  color: var(--muted);
}

.selected-box {
  background: var(--sky-xl);
  border: 1px solid var(--sky);
  border-radius: 6px;
  padding: 10px 14px;
  margin: 0 0 12px;
}

.selected-box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.selected-box-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-top: 6px;
  font-size: 13px;
  color: var(--muted);
}

.selected-box-meta strong {
  color: var(--ink);
}

.selected-book-info,
.book-cell,
.confirm-book-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.book-thumb {
  width: 38px;
  height: 52px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid var(--line);
  flex: none;
  background: var(--sky-xl);
}

.book-thumb-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--muted);
}

.status-stack {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.block-reason {
  font-size: 12px;
  color: var(--danger);
  margin-top: 3px;
}

.hint {
  font-size: 12px;
  color: var(--muted);
}

.btn-sm {
  padding: 3px 10px;
  font-size: 12px;
}
</style>
