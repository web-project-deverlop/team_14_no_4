<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>TRA CỨU SÁCH &gt; CHI TIẾT SÁCH</h3>
        <div class="page-head-actions">
          <router-link to="/books" class="btn">← Quay lại tra cứu</router-link>
          <router-link v-if="authStore.authenticated" :to="homeLink" class="btn">
            Trang chủ
          </router-link>
          <router-link v-else to="/login" class="btn pri">
            Đăng nhập
          </router-link>
        </div>
      </div>

      <div v-if="loading" class="alert alert-info">
        Đang tải chi tiết sách...
      </div>

      <div v-else-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <div v-else-if="book" class="book-detail-layout">
        <div class="book-detail-cover">
          <button
            v-if="book.cover_url"
            type="button"
            class="cover-thumb-btn book-detail-cover-btn"
            title="Bấm để xem ảnh bìa cỡ lớn"
            @click="lightboxOpen = true"
          >
            <img :src="buildAssetUrl(book.cover_url)" :alt="`Ảnh bìa ${book.name}`" class="book-detail-img" />
          </button>
          <div v-else class="book-detail-placeholder">
            Không có ảnh bìa
          </div>
          <span v-if="book.cover_url" class="hint">Bấm vào ảnh để xem cỡ lớn</span>
        </div>

        <div class="book-detail-info">
          <h2 class="book-detail-title">{{ book.name }}</h2>

          <div class="book-detail-status">
            <span v-if="book.available_count > 0" class="tg ok">
              Còn {{ book.available_count }} / {{ book.quantity }} cuốn
            </span>
            <span v-else class="tg huy">
              <template v-if="book.expected_return_date">
                Hết — dự kiến có lại {{ book.expected_return_date }}
              </template>
              <template v-else>Hết sách</template>
            </span>
          </div>

          <dl class="detail-dl">
            <dt>Tác giả</dt>
            <dd>{{ book.author }}</dd>

            <dt>Thể loại</dt>
            <dd>{{ book.category_name }}</dd>

            <dt>ISBN</dt>
            <dd>{{ book.isbn || '—' }}</dd>

            <dt>Nhà xuất bản</dt>
            <dd>{{ book.publisher || '—' }}</dd>

            <dt>Năm xuất bản</dt>
            <dd>{{ book.publish_year ?? '—' }}</dd>

            <dt>Vị trí kệ</dt>
            <dd><strong>{{ book.shelf || '—' }}</strong></dd>

            <dt>Số lượng</dt>
            <dd>
              Tổng {{ book.quantity }} cuốn · Đang mượn {{ book.borrowed_count }} · Còn lại {{ book.available_count }}
            </dd>

            <dt>Mô tả</dt>
            <dd class="detail-desc">{{ book.description || '(Chưa có mô tả)' }}</dd>
          </dl>

          <div class="alert alert-info" style="margin-top: 14px">
            Sách chỉ phục vụ tra cứu trực tuyến. Để mượn sách, bạn đọc vui lòng mang thẻ tới quầy thủ thư.
          </div>
        </div>
      </div>
    </section>
  </main>

  <ImageLightbox
    v-if="book && book.cover_url"
    v-model:open="lightboxOpen"
    :src="buildAssetUrl(book.cover_url)"
    :alt="`Ảnh bìa ${book.name}`"
    :caption="book.isbn ? `${book.name} — ISBN ${book.isbn}` : book.name"
  />
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import ImageLightbox from '../../components/ImageLightbox.vue';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();

const book = ref(null);
const loading = ref(true);
const errorMessage = ref('');
const lightboxOpen = ref(false);

const bookId = computed(() => {
  const n = Number(route.params.id);
  return Number.isInteger(n) && n > 0 ? n : 0;
});

const homeLink = computed(() => (authStore.role === 'admin' ? '/admin' : '/user'));

async function loadDetail() {
  if (bookId.value <= 0) {
    book.value = null;
    errorMessage.value = 'ID đầu sách không hợp lệ.';
    loading.value = false;
    return;
  }

  loading.value = true;
  errorMessage.value = '';
  try {
    const res = await apiRequest('opac.php', {
      method: 'GET',
      query: { id: bookId.value },
    });
    book.value = res?.data?.book ?? null;
    if (!book.value) {
      errorMessage.value = 'Không tìm thấy đầu sách.';
    }
  } catch (err) {
    book.value = null;
    errorMessage.value = err?.message || 'Không tìm thấy đầu sách.';
  } finally {
    loading.value = false;
  }
}

watch(bookId, () => {
  loadDetail();
});

onMounted(() => {
  loadDetail();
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

.book-detail-layout {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.book-detail-cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.book-detail-cover-btn {
  width: 190px;
  height: 260px;
  align-items: center;
  justify-content: center;
}

.book-detail-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.book-detail-placeholder {
  width: 190px;
  height: 260px;
  border: 1px dashed var(--line);
  border-radius: 6px;
  background: var(--sky-xl);
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
}

.book-detail-title {
  margin: 0 0 8px;
  font-size: 19px;
  color: var(--ink);
}

.book-detail-status {
  margin-bottom: 14px;
}

.detail-dl {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  gap: 8px 14px;
  margin: 0;
}

.detail-dl dt {
  font-weight: 600;
  color: var(--muted);
}

.detail-dl dd {
  margin: 0;
  color: var(--ink);
}

.detail-desc {
  white-space: pre-wrap;
}

@media (max-width: 640px) {
  .book-detail-layout {
    grid-template-columns: 1fr;
  }

  .detail-dl {
    grid-template-columns: 1fr;
    gap: 2px;
  }

  .detail-dl dd {
    margin-bottom: 8px;
  }
}
</style>
