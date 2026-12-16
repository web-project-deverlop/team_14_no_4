<template>
  <AppHeader v-if="authStore.authenticated" />
  <header v-else class="app-header">
    <router-link to="/books" class="app-brand">
      <span class="app-brand-badge" aria-hidden="true">TV</span>
      <span>Quản lý Thư viện</span>
    </router-link>
    <router-link to="/login" class="btn">Đăng nhập</router-link>
  </header>

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>TRA CỨU SÁCH &gt; CHI TIẾT SÁCH</h3>
        <div class="page-head-actions">
          <router-link :to="backToListLocation" class="btn">Quay lại</router-link>
        </div>
      </div>

      <div v-if="loading" class="loading-box">
        Đang tải thông tin sách...
      </div>

      <div v-else-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <div v-else-if="book" class="detail-layout">
        <div class="detail-cover-col">
          <div v-if="coverSrc && !coverBroken" class="detail-cover-box">
            <img
              :src="coverSrc"
              :alt="book.name"
              class="detail-cover-img"
              @error="coverBroken = true"
            />
          </div>
          <div v-else class="detail-cover-placeholder" aria-hidden="true">
            Chưa có ảnh bìa
          </div>
        </div>

        <div class="detail-info-col">
          <h2 class="detail-title">{{ book.name }}</h2>

          <div class="detail-status-row">
            <span v-if="Number(book.available_count) > 0" class="tg ok">Còn sách</span>
            <template v-else>
              <span class="tg qh">Hết sách</span>
              <span v-if="book.expected_return_date" class="detail-return-note">
                Dự kiến trả: <strong>{{ book.expected_return_date }}</strong>
              </span>
            </template>
          </div>

          <dl class="detail-meta">
            <div class="meta-row">
              <dt>Tác giả</dt>
              <dd>{{ book.author }}</dd>
            </div>
            <div class="meta-row">
              <dt>Thể loại</dt>
              <dd>{{ formatCategory(book) }}</dd>
            </div>
            <div class="meta-row">
              <dt>ISBN</dt>
              <dd>{{ book.isbn || '—' }}</dd>
            </div>
            <div class="meta-row">
              <dt>Nhà xuất bản</dt>
              <dd>{{ book.publisher || '—' }}</dd>
            </div>
            <div class="meta-row">
              <dt>Năm xuất bản</dt>
              <dd>{{ book.publish_year ?? '—' }}</dd>
            </div>
            <div class="meta-row">
              <dt>Vị trí kệ</dt>
              <dd>{{ book.shelf || '—' }}</dd>
            </div>
            <div class="meta-row">
              <dt>Tồn kho</dt>
              <dd>
                <strong>{{ book.available_count }} / {{ book.quantity }}</strong>
                <span class="stock-sub">
                  (Đang mượn: {{ book.borrowed_count }})
                </span>
              </dd>
            </div>
          </dl>

          <h4 class="sub">Mô tả chi tiết</h4>
          <p class="detail-description">
            {{ book.description || 'Chưa có mô tả cho cuốn sách này.' }}
          </p>
        </div>
      </div>

      <div class="btns l">
        <router-link :to="backToListLocation" class="btn">
          Quay lại
        </router-link>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();

const loading = ref(true);
const errorMessage = ref('');
const book = ref(null);
const coverBroken = ref(false);

const coverSrc = computed(() => {
  if (!book.value?.cover) return '';
  return buildAssetUrl(book.value.cover, 'cover');
});

const backToListLocation = computed(() => {
  const preserved = {};
  const allowedKeys = ['q', 'category_id', 'available_only', 'page', 'per_page'];
  for (const key of allowedKeys) {
    const val = route.query[key];
    if (typeof val === 'string' && val.trim() !== '') {
      preserved[key] = val;
    }
  }
  return {
    path: '/books',
    query: preserved,
  };
});

function parsePositiveId(raw) {
  const str = String(raw ?? '').trim();
  if (!/^[1-9]\d*$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function formatCategory(item) {
  if (item.category_code && item.category_name) {
    return `${item.category_code} — ${item.category_name}`;
  }
  return item.category_name || '—';
}

async function loadBook(rawId) {
  const parsedId = parsePositiveId(rawId);
  loading.value = true;
  errorMessage.value = '';
  book.value = null;
  coverBroken.value = false;

  if (parsedId === null) {
    errorMessage.value = 'Mã sách không hợp lệ.';
    loading.value = false;
    return;
  }

  try {
    const res = await apiRequest('opac.php', {
      method: 'GET',
      query: { id: parsedId },
    });
    const found = res?.data?.book;
    if (!found || typeof found !== 'object') {
      errorMessage.value = 'Không tìm thấy sách.';
      return;
    }
    book.value = found;
  } catch (err) {
    errorMessage.value = err?.message || 'Không thể tải thông tin sách.';
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.params.id,
  (nextId) => {
    loadBook(nextId);
  },
  { immediate: true }
);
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
  padding: 24px 12px;
  text-align: center;
  color: var(--muted);
}

.detail-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.detail-cover-box {
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--sky-xl);
}

.detail-cover-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.detail-cover-placeholder {
  width: 100%;
  aspect-ratio: 3 / 4;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px dashed var(--line);
  background: var(--sky-xl);
  color: var(--muted);
  font-size: 13px;
  text-align: center;
  padding: 12px;
}

.detail-title {
  margin: 0 0 10px;
  font-size: 20px;
  line-height: 1.3;
  color: var(--ink);
}

.detail-status-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.detail-return-note {
  font-size: 13px;
  color: var(--danger);
}

.detail-meta {
  margin: 0 0 18px;
  border: 1px solid var(--sky-l);
  border-radius: 6px;
  overflow: hidden;
}

.meta-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  border-bottom: 1px solid var(--sky-l);
}

.meta-row:last-child {
  border-bottom: 0;
}

.meta-row dt {
  margin: 0;
  padding: 8px 12px;
  background: var(--sky-xl);
  font-size: 13px;
  font-weight: 600;
  color: var(--sky-d);
}

.meta-row dd {
  margin: 0;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--ink);
}

.stock-sub {
  margin-left: 6px;
  color: var(--muted);
}

.detail-description {
  margin: 0;
  padding: 12px 14px;
  background: var(--sky-xl);
  border: 1px solid var(--line);
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink);
  white-space: pre-line;
}

@media (max-width: 720px) {
  .detail-layout {
    grid-template-columns: 1fr;
  }

  .detail-cover-col {
    max-width: 220px;
  }

  .meta-row {
    grid-template-columns: 1fr;
  }
}
</style>
