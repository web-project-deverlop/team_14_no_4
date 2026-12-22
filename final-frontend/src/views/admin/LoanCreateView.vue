<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <StepHeader title="MƯỢN SÁCH" :current-step="currentStep" />

      <!-- Step 1: Input -->
      <template v-if="currentStep === 1">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <form novalidate @submit.prevent="handleValidate">
          <!-- Danh sách chọn có ô tìm: bạn đọc, sách -->
          <div v-for="picker in pickers" :key="picker.field" class="fr">
            <label :for="picker.inputId">{{ picker.label }}</label>
            <div class="ctl">
              <div v-if="fieldErrors[picker.field]" class="field-error" role="alert">
                {{ fieldErrors[picker.field] }}
              </div>

              <div class="picker">
                <input
                  :id="picker.inputId"
                  v-model="picker.text"
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  autocomplete="off"
                  maxlength="100"
                  :aria-expanded="picker.open"
                  :aria-controls="`${picker.inputId}-list`"
                  :aria-activedescendant="
                    picker.open && picker.activeIndex >= 0
                      ? `${picker.inputId}-option-${picker.activeIndex}`
                      : undefined
                  "
                  :placeholder="picker.placeholder"
                  :class="{ 'has-error': Boolean(fieldErrors[picker.field]) }"
                  :disabled="submitting"
                  @focus="openPicker(picker, $event)"
                  @click="openPicker(picker, $event)"
                  @input="handlePickerInput(picker)"
                  @blur="closePicker(picker)"
                  @keydown="handlePickerKeydown(picker, $event)"
                />
                <ul
                  v-if="picker.open"
                  :id="`${picker.inputId}-list`"
                  class="picker-list"
                  :class="{ 'has-more': picker.hasMore && !picker.loading }"
                  role="listbox"
                  :aria-label="picker.label"
                  @mousedown.prevent
                >
                  <li v-if="picker.loading" class="picker-note">Đang tìm...</li>
                  <li v-else-if="picker.items.length === 0" class="picker-note">
                    {{ picker.emptyText }}
                  </li>
                  <template v-else>
                    <li
                      v-for="(item, index) in picker.items"
                      :id="`${picker.inputId}-option-${index}`"
                      :key="item.id"
                      class="picker-option"
                      :class="{ active: index === picker.activeIndex }"
                      role="option"
                      :aria-selected="picker.selected?.id === item.id"
                      @mousemove="picker.activeIndex = index"
                      @click="selectItem(picker, item)"
                    >
                      {{ picker.optionLabel(item) }}
                    </li>
                    <li v-if="picker.hasMore" class="picker-note picker-more">
                      {{ picker.moreText }}
                    </li>
                  </template>
                </ul>
              </div>

              <div v-if="picker.error" class="field-error" role="alert">
                {{ picker.error }}
              </div>
              <span v-if="picker.refreshing" class="hint">Đang cập nhật...</span>
              <span v-else-if="picker.selected" class="hint picker-info">
                {{ picker.infoText(picker.selected) }}
              </span>
            </div>
          </div>

          <div class="fr">
            <label for="loan-borrowed-date">Ngày mượn</label>
            <div class="ctl">
              <output id="loan-borrowed-date" class="static-value">
                {{ borrowDate || '—' }}
              </output>
            </div>
          </div>

          <div class="fr">
            <label for="loan-return-plan-date">Hạn trả</label>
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
                :min="minDueDate || undefined"
                :max="maxDueDate || undefined"
                :class="{ 'has-error': Boolean(fieldErrors.return_plan_date) }"
                :disabled="submitting"
              />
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
                placeholder="Tình trạng sách lúc mượn (tối đa 500 ký tự)"
                :class="{ 'has-error': Boolean(fieldErrors.description) }"
                :disabled="submitting"
              ></textarea>
            </div>
          </div>

          <div class="btns">
            <button type="submit" class="btn pri" :disabled="submitting">
              {{ submitting ? 'Đang kiểm tra...' : 'Xác nhận' }}
            </button>
            <router-link to="/admin/ledger" class="btn">Về Sổ cái</router-link>
            <router-link to="/admin" class="btn">← Trang chủ</router-link>
          </div>
        </form>
      </template>

      <!-- Step 2: Confirm -->
      <template v-else-if="currentStep === 2 && preview">
        <div v-if="generalError" class="alert alert-error" role="alert">
          {{ generalError }}
        </div>

        <div v-for="row in confirmRows" :key="row.id" class="fr">
          <label :for="row.id">{{ row.label }}</label>
          <div class="ctl">
            <input :id="row.id" type="text" :value="row.value" readonly />
          </div>
        </div>

        <div class="fr">
          <label for="confirm-description">Ghi chú</label>
          <div class="ctl">
            <textarea
              id="confirm-description"
              rows="3"
              :value="preview.description"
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
            {{ submitting ? 'Đang lưu...' : 'Lưu phiếu mượn' }}
          </button>
        </div>
      </template>

      <!-- Step 3: Complete -->
      <template v-else-if="createdTransaction">
        <p class="msg" role="status">
          Đã lập phiếu mượn: <b>{{ createdTransaction.book_name }}</b> cho
          <b>{{ createdTransaction.user_display }}</b>, hạn trả
          {{ createdTransaction.return_plan_date }}.
        </p>

        <div class="btns">
          <button type="button" class="btn pri" @click="borrowMoreForReader">
            Mượn tiếp cho bạn đọc này
          </button>
          <router-link to="/admin/ledger" class="btn">Về Sổ cái</router-link>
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

const form = reactive({
  return_plan_date: '',
  description: '',
});

const fieldErrors = reactive({
  user_id: '',
  book_id: '',
  return_plan_date: '',
  description: '',
});

const PICKER_LIMIT = 15;

function createPicker(config) {
  return reactive({
    ...config,
    text: '',
    items: [],
    hasMore: false,
    selected: null,
    open: false,
    activeIndex: -1,
    loading: false,
    refreshing: false,
    error: '',
    requestId: 0,
    debounceTimer: null,
  });
}

const readerPicker = createPicker({
  action: 'readers',
  field: 'user_id',
  inputId: 'loan-reader-search',
  label: 'Bạn đọc',
  placeholder: '-- Chọn -- (tìm theo mã, tên hoặc email)',
  emptyText: 'Không tìm thấy bạn đọc đang hoạt động.',
  moreText: `Chỉ hiện ${PICKER_LIMIT} kết quả đầu, gõ mã, tên hoặc email để tìm thêm.`,
  optionLabel: (reader) => `${reader.display_name} (${reader.type_label})`,
  infoText: (reader) => {
    const overdue =
      reader.overdue_loans_count > 0
        ? `${reader.overdue_loans_count} sách quá hạn`
        : 'không có sách quá hạn';
    return `${reader.type_label} · đang mượn ${reader.open_loans_count} / ${reader.rule.max_books} cuốn · ${overdue}`;
  },
  refreshKeyword: (reader) => reader.email,
});

const bookPicker = createPicker({
  action: 'books',
  field: 'book_id',
  inputId: 'loan-book-search',
  label: 'Sách',
  placeholder: '-- Chọn -- (tìm theo tên, ISBN hoặc tác giả)',
  emptyText: 'Không tìm thấy sách còn để mượn.',
  moreText: `Chỉ hiện ${PICKER_LIMIT} kết quả đầu, gõ tên, ISBN hoặc tác giả để tìm thêm.`,
  optionLabel: (book) =>
    `${book.name} – ${book.author} (còn ${book.available_count})`,
  infoText: (book) =>
    `${book.shelf ? `Kệ ${book.shelf}` : 'Chưa có vị trí kệ'} · còn ${book.available_count} / ${book.quantity} cuốn`,
  refreshKeyword: (book) => book.isbn || book.name,
});

const pickers = [readerPicker, bookPicker];

const preview = ref(null);
const createdTransaction = ref(null);

// Ngày mượn = hôm nay theo giờ server, do API trả về.
const borrowDate = ref('');
const minDueDate = computed(() =>
  borrowDate.value ? addDays(borrowDate.value, 1) : ''
);
const maxDueDate = computed(() => readerPicker.selected?.default_due_date || '');

const confirmRows = computed(() => {
  const { user, book, borrowed_date: borrowed, return_plan_date: due } =
    preview.value;
  return [
    {
      id: 'confirm-reader-name',
      label: 'Bạn đọc',
      value: `${user.display_name} (${user.type_label})`,
    },
    {
      id: 'confirm-book-name',
      label: 'Sách',
      value: `${book.name} – ${book.author}`,
    },
    {
      id: 'confirm-book-shelf',
      label: 'Vị trí kệ',
      value: book.shelf || '(chưa có)',
    },
    { id: 'confirm-borrowed-date', label: 'Ngày mượn', value: borrowed },
    { id: 'confirm-return-plan-date', label: 'Hạn trả', value: due },
  ];
});

let isUnmounted = false;

function addDays(dateText, days) {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
}

function getDueDateError() {
  const dueDate = form.return_plan_date;
  if (!dueDate) return 'Hãy chọn hạn trả.';
  if (borrowDate.value && dueDate <= borrowDate.value) {
    return 'Hạn trả phải sau ngày mượn.';
  }
  if (maxDueDate.value && dueDate > maxDueDate.value) {
    const { type_label: typeLabel, rule } = readerPicker.selected;
    return `${typeLabel} được mượn tối đa ${rule.loan_days} ngày.`;
  }
  return '';
}

function clearErrors() {
  generalError.value = '';
  fieldErrors.user_id = '';
  fieldErrors.book_id = '';
  fieldErrors.return_plan_date = '';
  fieldErrors.description = '';
}

async function handleAuthError(err) {
  const status = err?.code ?? err?.status;
  if (status === 401) {
    authStore.clearSession();
    await router.push('/login');
    return true;
  }
  if (status === 403) {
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

function applyServerErrors(err, fallbackMessage) {
  const serverErrors =
    err?.errors && typeof err.errors === 'object' ? err.errors : {};
  let hasFieldError = false;

  for (const key of Object.keys(fieldErrors)) {
    if (serverErrors[key]) {
      fieldErrors[key] = String(serverErrors[key]);
      hasFieldError = true;
    }
  }

  if (!hasFieldError) {
    generalError.value = err?.message || fallbackMessage;
  }
}

async function requestPickerItems(picker, keyword, limit) {
  const res = await apiRequest('loan.php', {
    method: 'GET',
    query: { action: picker.action, q: keyword, limit },
  });
  if (!isUnmounted && res?.data?.today) {
    borrowDate.value = res.data.today;
  }
  return Array.isArray(res?.data?.items) ? res.data.items : [];
}

async function searchPicker(picker, keyword = '') {
  clearTimeout(picker.debounceTimer);
  const requestId = ++picker.requestId;
  picker.loading = true;
  picker.error = '';

  try {
    // Xin dư 1 mục để biết còn kết quả chưa hiện hay không.
    const found = await requestPickerItems(
      picker,
      keyword.trim(),
      PICKER_LIMIT + 1
    );
    if (isUnmounted || requestId !== picker.requestId) return;
    picker.items = found.slice(0, PICKER_LIMIT);
    picker.hasMore = found.length > PICKER_LIMIT;
    picker.activeIndex = picker.items.findIndex(
      (item) => item.id === picker.selected?.id
    );
  } catch (err) {
    if (isUnmounted || requestId !== picker.requestId) return;
    if (await handleAuthError(err)) return;
    picker.items = [];
    picker.hasMore = false;
    picker.error = err?.message || 'Không thể tải danh sách.';
  } finally {
    if (!isUnmounted && requestId === picker.requestId) {
      picker.loading = false;
    }
  }
}

function openPicker(picker, event = null) {
  if (picker.open || submitting.value) return;
  picker.open = true;
  picker.activeIndex = -1;
  event?.target.select();
  searchPicker(picker);
}

function closePicker(picker) {
  clearTimeout(picker.debounceTimer);
  picker.open = false;
  // Xóa trắng ô = bỏ chọn; gõ dở mà không chọn thì trả lại giá trị đang chọn.
  if (picker.text.trim() === '' && picker.selected) {
    setSelected(picker, null);
  } else {
    syncPickerText(picker);
  }
}

function syncPickerText(picker) {
  picker.text = picker.selected ? picker.optionLabel(picker.selected) : '';
}

function setSelected(picker, item) {
  const changed = picker.selected?.id !== item?.id;
  picker.selected = item;
  syncPickerText(picker);
  if (changed) {
    fieldErrors[picker.field] = '';
    if (picker === readerPicker) {
      form.return_plan_date = item?.default_due_date || '';
      fieldErrors.return_plan_date = '';
    }
  }
}

function selectItem(picker, item) {
  setSelected(picker, item);
  picker.open = false;
}

function handlePickerInput(picker) {
  picker.open = true;
  picker.activeIndex = -1;
  clearTimeout(picker.debounceTimer);
  picker.requestId += 1;
  picker.loading = true;
  picker.debounceTimer = setTimeout(
    () => searchPicker(picker, picker.text),
    300
  );
}

function handlePickerKeydown(picker, event) {
  if (event.isComposing) return;

  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (!picker.open) {
      openPicker(picker);
      return;
    }
    const count = picker.items.length;
    if (picker.loading || count === 0) return;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    picker.activeIndex =
      picker.activeIndex < 0 && step < 0
        ? count - 1
        : (picker.activeIndex + step + count) % count;
    document
      .getElementById(`${picker.inputId}-option-${picker.activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  } else if (event.key === 'Enter' && picker.open) {
    event.preventDefault();
    const item = picker.items[picker.activeIndex];
    if (item && !picker.loading) selectItem(picker, item);
  } else if (event.key === 'Escape' && picker.open) {
    closePicker(picker);
  }
}

// Đọc lại số liệu của mục đang chọn (sau khi lưu phiếu hoặc khi điều kiện đã đổi).
async function refreshSelected(picker) {
  const current = picker.selected;
  if (!current) return;
  picker.refreshing = true;
  picker.error = '';

  try {
    const keyword = [...picker.refreshKeyword(current)].slice(0, 100).join('');
    const items = await requestPickerItems(picker, keyword, 100);
    if (isUnmounted || picker.selected?.id !== current.id) return;
    const fresh = items.find((item) => item.id === current.id);
    if (fresh) setSelected(picker, fresh);
  } catch (err) {
    if (isUnmounted) return;
    if (await handleAuthError(err)) return;
    picker.error = err?.message || 'Không thể cập nhật thông tin.';
  } finally {
    if (!isUnmounted) picker.refreshing = false;
  }
}

async function handleValidate() {
  if (submitting.value) return;
  clearErrors();

  if (!readerPicker.selected) {
    fieldErrors.user_id = 'Hãy chọn bạn đọc.';
  }
  if (!bookPicker.selected) {
    fieldErrors.book_id = 'Hãy chọn sách.';
  }
  fieldErrors.return_plan_date = getDueDateError();
  if (
    fieldErrors.user_id ||
    fieldErrors.book_id ||
    fieldErrors.return_plan_date
  ) {
    return;
  }

  submitting.value = true;
  try {
    await ensureCsrfToken();

    const res = await apiRequest('loan.php', {
      method: 'POST',
      query: { action: 'validate' },
      body: {
        user_id: readerPicker.selected.id,
        book_id: bookPicker.selected.id,
        return_plan_date: form.return_plan_date,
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
      pickers.forEach(refreshSelected);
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

function borrowMoreForReader() {
  clearErrors();
  setSelected(bookPicker, null);
  form.return_plan_date = readerPicker.selected?.default_due_date || '';
  form.description = '';
  preview.value = null;
  createdTransaction.value = null;
  currentStep.value = 1;
  refreshSelected(readerPicker);
}

onMounted(() => {
  pickers.forEach((picker) => searchPicker(picker));
});

onBeforeUnmount(() => {
  isUnmounted = true;
  pickers.forEach((picker) => clearTimeout(picker.debounceTimer));
});
</script>

<style scoped>
.picker {
  position: relative;
  max-width: 440px;
}

.picker input[type="text"] {
  max-width: none;
}

.picker-list {
  position: absolute;
  z-index: 20;
  top: calc(100% + 2px);
  left: 0;
  right: 0;
  max-height: 240px;
  overflow-y: auto;
  margin: 0;
  padding: 4px 0;
  list-style: none;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 4px;
  box-shadow: 0 4px 14px rgba(23, 50, 77, 0.18);
}

/* Chừa chỗ cho ghi chú dính đáy (tối đa 2 dòng) khi cuộn bằng phím mũi tên. */
.picker-list.has-more {
  padding-bottom: 0;
  scroll-padding-bottom: 56px;
}

.picker-option,
.picker-note {
  padding: 6px 10px;
  font-size: 13px;
}

.picker-option {
  cursor: pointer;
}

.picker-option.active {
  background: var(--sky-l);
}

.picker-option[aria-selected="true"] {
  font-weight: 600;
}

.picker-note {
  color: var(--muted);
}

.picker-more {
  position: sticky;
  bottom: 0;
  background: #fff;
  border-top: 1px solid var(--line);
}

.picker-info {
  color: var(--sky-d);
}

.static-value {
  line-height: 32px;
}

.fr input[readonly] {
  max-width: 440px;
}
</style>
