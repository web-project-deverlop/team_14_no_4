<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>TRA CỨU SÁCH</h3>
        <div class="page-head-actions">
          <router-link v-if="authStore.authenticated" :to="homeLink" class="btn">
            Trang chủ
          </router-link>
          <router-link v-if="authStore.role === 'user'" to="/user/my-books" class="btn pri">
            Sách của tôi
          </router-link>
          <router-link v-if="!authStore.authenticated" to="/login" class="btn pri">
            Đăng nhập
          </router-link>
        </div>
      </div>

      <p class="opac-note">
        Tra cứu công khai kho sách thư viện. Bạn đọc mang thẻ đến quầy thủ thư để thực hiện mượn và trả sách.
      </p>

      <div v-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </div>

      <form class="search-form" novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="opac-category">Thể loại</label>
          <div class="ctl">
            <select
              id="opac-category"
              v-model="filters.category_id"
              name="category_id"
              :disabled="loading"
            >
              <option value="">-- Tất cả --</option>
              <option v-for="cat in categories" :key="cat.id" :value="String(cat.id)">
                {{ cat.name }}
              </option>
            </select>
          </div>
        </div>

        <div class="fr">
          <label for="opac-q">Từ khóa</label>
          <div class="ctl">
            <input
              id="opac-q"
              v-model="filters.q"
              type="text"
              name="q"
              maxlength="100"
              placeholder="Tên sách, tác giả, ISBN hoặc nhà xuất bản..."
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <label>Tình trạng</label>
          <div class="ctl">
            <div class="chk-group">
              <label class="chk-item">
                <input
                  v-model="filters.available_only"
                  type="checkbox"
                  name="available_only"
                  :disabled="loading"
                />
                <span>Chỉ sách còn có thể mượn</span>
              </label>
            </div>
          </div>
        </div>

        <div class="btns">
          <button type="submit" class="btn pri" :disabled="loading">
            {{ loading ? 'Đang tìm...' : 'Tìm kiếm' }}
          </button>
          <button type="button" class="btn" :disabled="loading" @click="handleReset">
            Đặt lại
          </button>
        </div>
      </form>

      <p class="count">Số sách tìm thấy: {{ pagination.total }}</p>

      <div class="table-wrap">
        <table class="lst">
          <thead>
            <tr>
              <th>STT</th>
              <th>Ảnh bìa</th>
              <th>Tên sách</th>
              <th>Tác giả</th>
              <th>Thể loại</th>
              <th>NXB / Năm</th>
              <th class="nw">Vị trí kệ</th>
              <th>Tình trạng</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && items.length === 0">
              <td colspan="8" class="empty-cell">Đang tải danh sách sách...</td>
            </tr>
            <tr v-else-if="!loading && items.length === 0">
              <td colspan="8" class="empty-cell">Không tìm thấy đầu sách phù hợp.</td>
            </tr>
            <tr v-for="(item, idx) in items" v-else :key="item.id">
              <td>{{ (pagination.page - 1) * pagination.per_page + idx + 1 }}</td>
              <td>
                <button
                  v-if="item.cover_url"
                  type="button"
                  class="cover-thumb-btn"
                  :title="`Xem ảnh bìa: ${item.name}`"
                  @click="openLightbox(item)"
                >
                  <img
                    :src="buildAssetUrl(item.cover_url)"
                    :alt="`Ảnh bìa ${item.name}`"
                    class="cover-thumb"
                    loading="lazy"
                  />
                </button>
                <span v-else class="cover-empty">Không có</span>
              </td>
              <td>
                <router-link v-slot="{ href }" :to="`/books/${item.id}`" custom>
                  <a :href="href" class="book-title-link" @click.exact.prevent="detailId = item.id">
                    {{ item.name }}
                  </a>
                </router-link>
                <div v-if="item.isbn" class="cell-sub">ISBN {{ item.isbn }}</div>
              </td>
              <td>{{ item.author }}</td>
              <td>{{ item.category_name }}</td>
              <td>{{ [item.publisher, item.publish_year].filter(Boolean).join(', ') || '—' }}</td>
              <td class="nw">{{ item.shelf || '—' }}</td>
              <td class="nw">
                <span v-if="item.available_count > 0" class="tg ok">
                  Còn {{ item.available_count }} / {{ item.quantity }}
                </span>
                <span v-else class="tg huy">
                  <template v-if="item.expected_return_date">
                    Hết — dự kiến có lại {{ item.expected_return_date }}
                  </template>
                  <template v-else>Hết sách</template>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <PaginationBar
        :page="pagination.page"
        :per-page="pagination.per_page"
        :total="pagination.total"
        :total-pages="pagination.total_pages"
        :per-page-options="[10, 20]"
        :disabled="loading"
        @change="handlePaginationChange"
      />
    </section>
  </main>

  <ImageLightbox
    v-model:open="lightbox.open"
    :src="lightbox.src"
    :alt="lightbox.alt"
    :caption="lightbox.caption"
  />

  <DetailDialog :open="detailId !== null" title="CHI TIẾT SÁCH" @close="detailId = null">
    <BookDetail :book-id="detailId" />
  </DetailDialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppHeader from '../../components/AppHeader.vue';
import BookDetail from '../../components/BookDetail.vue';
import DetailDialog from '../../components/DetailDialog.vue';
import ImageLightbox from '../../components/ImageLightbox.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const categories = ref([]);
const items = ref([]);
const loading = ref(false);
const errorMessage = ref('');
const detailId = ref(null); // sách đang mở popup chi tiết

const filters = reactive({
  category_id: '',
  q: '',
  available_only: false,
});

const appliedFilters = reactive({
  category_id: '',
  q: '',
  available_only: false,
});

const pagination = reactive({
  page: 1,
  per_page: 10,
  total: 0,
  total_pages: 1,
});

const lightbox = reactive({
  open: false,
  src: '',
  alt: '',
  caption: '',
});

const homeLink = computed(() => (authStore.role === 'admin' ? '/admin' : '/user'));

async function loadBooks() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const query = {
      page: pagination.page,
      per_page: pagination.per_page,
    };

    if (appliedFilters.category_id) {
      query.category_id = appliedFilters.category_id;
    }
    if (appliedFilters.q) {
      query.q = appliedFilters.q;
    }
    if (appliedFilters.available_only) {
      query.available_only = '1';
    }

    const res = await apiRequest('opac.php', { method: 'GET', query });
    const data = res?.data ?? {};

    items.value = Array.isArray(data.items) ? data.items : [];
    if (Array.isArray(data.categories)) {
      categories.value = data.categories;
    }

    const pg = data.pagination ?? {};
    pagination.page = Number(pg.page) || 1;
    pagination.per_page = Number(pg.per_page) || pagination.per_page;
    pagination.total = Number(pg.total) || 0;
    pagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);
  } catch (err) {
    errorMessage.value = err?.message || 'Không thể tải danh sách tra cứu sách.';
  } finally {
    loading.value = false;
  }
}

async function handleSearch() {
  appliedFilters.category_id = filters.category_id;
  appliedFilters.q = filters.q.trim();
  appliedFilters.available_only = filters.available_only;
  pagination.page = 1;
  await loadBooks();
}

async function handleReset() {
  filters.category_id = '';
  filters.q = '';
  filters.available_only = false;
  appliedFilters.category_id = '';
  appliedFilters.q = '';
  appliedFilters.available_only = false;
  pagination.page = 1;
  await loadBooks();
}

async function handlePaginationChange({ page, perPage }) {
  pagination.page = page;
  pagination.per_page = perPage;
  await loadBooks();
}

function openLightbox(item) {
  if (!item.cover_url) return;
  lightbox.src = buildAssetUrl(item.cover_url);
  lightbox.alt = `Ảnh bìa ${item.name}`;
  lightbox.caption = item.isbn ? `${item.name} — ISBN ${item.isbn}` : item.name;
  lightbox.open = true;
}

onMounted(() => {
  loadBooks();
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
  margin-bottom: 14px;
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

.opac-note {
  margin: 0 0 14px;
  font-size: 13px;
  color: var(--muted);
}

.book-title-link {
  font-weight: 600;
  text-decoration: none;
}

.book-title-link:hover {
  text-decoration: underline;
}
</style>
