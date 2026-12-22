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
        <h3>TRA CỨU SÁCH</h3>
        <div v-if="authStore.authenticated" class="page-head-actions">
          <router-link v-if="authStore.role === 'user'" to="/user/my-books" class="btn">
            Sách của tôi
          </router-link>
          <router-link :to="homePath" class="btn">Trang chủ</router-link>
        </div>
      </div>

      <form class="search-form" novalidate @submit.prevent="handleSearch">
        <div class="fr">
          <label for="opac-filter-category">Thể loại</label>
          <div class="ctl">
            <select
              id="opac-filter-category"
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
          <label for="opac-filter-keyword">Từ khóa</label>
          <div class="ctl">
            <input
              id="opac-filter-keyword"
              v-model="filters.q"
              type="text"
              name="q"
              placeholder="Tên sách, tác giả, ISBN, NXB"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="fr">
          <span aria-hidden="true"></span>
          <div class="ctl">
            <div class="ctl-row">
              <label class="checkbox-inline" for="opac-filter-available">
                <input
                  id="opac-filter-available"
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
        </div>
      </form>

      <div v-if="errorMessage" class="alert alert-error alert-dismissible" role="alert">
        <span>{{ errorMessage }}</span>
        <button
          type="button"
          class="alert-close"
          aria-label="Đóng thông báo lỗi"
          @click="errorMessage = ''"
        >
          ×
        </button>
      </div>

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
              <th>NXB / năm</th>
              <th>Vị trí kệ</th>
              <th>Tình trạng</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loading && items.length === 0">
              <td colspan="8" class="empty-cell">Đang tải danh sách sách...</td>
            </tr>
            <tr v-else-if="!loading && items.length === 0">
              <td colspan="8" class="empty-cell">Không tìm thấy sách nào.</td>
            </tr>
            <tr v-for="(item, idx) in items" v-else :key="item.id">
              <td>{{ (pagination.page - 1) * pagination.per_page + idx + 1 }}</td>
              <td>
                <button
                  v-if="getCoverSrc(item)"
                  type="button"
                  class="cover-thumb"
                  :title="`Xem ảnh bìa của ${item.name}`"
                  @click="openLightbox(item)"
                >
                  <img
                    :src="getCoverSrc(item)"
                    :alt="item.name"
                    class="cover-thumb-img"
                    @error="markCoverBroken(item.id)"
                  />
                </button>
                <span v-else class="cover-placeholder" aria-hidden="true">Bìa</span>
              </td>
              <td>
                <router-link v-slot="{ href }" :to="bookDetailLocation(item.id)" custom>
                  <a :href="href" class="book-link" @click.exact.prevent="detailId = item.id">
                    {{ item.name }}
                  </a>
                </router-link>
              </td>
              <td>{{ item.author }}</td>
              <td>{{ item.category_name || '—' }}</td>
              <td>{{ formatPublisherLine(item) || '—' }}</td>
              <td class="nw">{{ item.shelf || '—' }}</td>
              <td>
                <span v-if="Number(item.available_count) > 0" class="tg ok">
                  Còn {{ item.available_count }} / {{ item.quantity }}
                </span>
                <span v-else class="tg huy">{{ formatOutOfStock(item) }}</span>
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
    :open="lightbox.open"
    :src="lightbox.src"
    :alt="lightbox.alt"
    @close="closeLightbox"
  />

  <DetailDialog :open="detailId !== null" title="CHI TIẾT SÁCH" @close="detailId = null">
    <BookDetail :book-id="detailId" />
  </DetailDialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import BookDetail from '../../components/BookDetail.vue';
import DetailDialog from '../../components/DetailDialog.vue';
import ImageLightbox from '../../components/ImageLightbox.vue';
import PaginationBar from '../../components/PaginationBar.vue';
import { apiRequest, buildAssetUrl } from '../../services/api';
import { authStore } from '../../stores/auth';

const route = useRoute();
const router = useRouter();

const homePath = computed(() => {
  return authStore.role === 'admin' ? '/admin' : '/user';
});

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

const categories = ref([]);
const items = ref([]);
const brokenCovers = reactive({});
const loading = ref(false);
const detailId = ref(null); // sách đang mở popup chi tiết
const errorMessage = ref('');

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
});

function formatPublisherLine(item) {
  const parts = [];
  if (item.publisher) parts.push(item.publisher);
  if (item.publish_year) parts.push(String(item.publish_year));
  return parts.join(', ');
}

function formatOutOfStock(item) {
  return item.expected_return_date
    ? `Hết — dự kiến có lại ${item.expected_return_date}`
    : 'Hết';
}

function getCoverSrc(item) {
  if (!item || brokenCovers[item.id]) return '';
  return buildAssetUrl(item.cover, 'cover');
}

function markCoverBroken(id) {
  if (id !== undefined && id !== null) {
    brokenCovers[id] = true;
  }
}

function openLightbox(item) {
  const src = getCoverSrc(item);
  if (!src) return;
  lightbox.src = src;
  lightbox.alt = item.name;
  lightbox.open = true;
}

function closeLightbox() {
  lightbox.open = false;
}

function buildCurrentQuery() {
  const query = {};
  if (appliedFilters.q !== '') {
    query.q = appliedFilters.q;
  }
  if (appliedFilters.category_id !== '') {
    query.category_id = appliedFilters.category_id;
  }
  if (appliedFilters.available_only) {
    query.available_only = '1';
  }
  if (pagination.page > 1) {
    query.page = String(pagination.page);
  }
  if (pagination.per_page !== 10) {
    query.per_page = String(pagination.per_page);
  }
  return query;
}

function bookDetailLocation(bookId) {
  return {
    path: `/books/${bookId}`,
    query: buildCurrentQuery(),
  };
}

function hydrateFromRouteQuery() {
  const q = typeof route.query.q === 'string' ? route.query.q.trim() : '';
  const rawCat = typeof route.query.category_id === 'string' ? route.query.category_id.trim() : '';
  const categoryId = /^[1-9]\d*$/.test(rawCat) ? rawCat : '';
  const rawAvail = typeof route.query.available_only === 'string'
    ? route.query.available_only.trim().toLowerCase()
    : '';
  const availableOnly = rawAvail === '1' || rawAvail === 'true';

  const rawPage = Number(route.query.page);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawPerPage = Number(route.query.per_page);
  const perPage = rawPerPage === 20 ? 20 : 10;

  filters.q = q;
  filters.category_id = categoryId;
  filters.available_only = availableOnly;

  appliedFilters.q = q;
  appliedFilters.category_id = categoryId;
  appliedFilters.available_only = availableOnly;

  pagination.page = page;
  pagination.per_page = perPage;
}

async function syncRouteQuery() {
  await router.replace({
    path: '/books',
    query: buildCurrentQuery(),
  });
}

async function loadBooks() {
  loading.value = true;
  try {
    const query = {
      page: pagination.page,
      per_page: pagination.per_page,
    };
    if (appliedFilters.q !== '') {
      query.q = appliedFilters.q;
    }
    if (appliedFilters.category_id !== '') {
      query.category_id = appliedFilters.category_id;
    }
    if (appliedFilters.available_only) {
      query.available_only = '1';
    }

    const res = await apiRequest('opac.php', {
      method: 'GET',
      query,
    });

    const data = res?.data ?? {};
    items.value = Array.isArray(data.items) ? data.items : [];
    if (Array.isArray(data.categories)) {
      categories.value = data.categories;
    }
    for (const key of Object.keys(brokenCovers)) {
      delete brokenCovers[key];
    }

    const pg = data.pagination ?? {};
    pagination.page = Number(pg.page) || 1;
    pagination.per_page = Number(pg.per_page) || pagination.per_page;
    pagination.total = Number(pg.total) || 0;
    pagination.total_pages = Math.max(1, Number(pg.total_pages) || 1);
  } catch (err) {
    errorMessage.value = err?.message || 'Không thể tải danh sách sách.';
  } finally {
    loading.value = false;
  }
}

async function handleSearch() {
  errorMessage.value = '';
  appliedFilters.category_id = filters.category_id;
  appliedFilters.q = filters.q.trim();
  appliedFilters.available_only = Boolean(filters.available_only);
  pagination.page = 1;
  await syncRouteQuery();
  await loadBooks();
}

async function handlePaginationChange({ page, perPage }) {
  errorMessage.value = '';
  pagination.page = page;
  pagination.per_page = perPage;
  await syncRouteQuery();
  await loadBooks();
}

onMounted(() => {
  hydrateFromRouteQuery();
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

.search-form {
  margin-bottom: 8px;
}

.checkbox-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 400;
  color: var(--ink);
  cursor: pointer;
}

.checkbox-inline input[type="checkbox"] {
  width: 15px;
  height: 15px;
  margin: 0;
  cursor: pointer;
}

.alert-dismissible {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.alert-close {
  background: none;
  border: 0;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  padding: 0 4px;
}

.cover-thumb {
  display: block;
  width: 40px;
  height: 54px;
  padding: 0;
  cursor: pointer;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--sky-xl);
}

.cover-thumb:hover,
.cover-thumb:focus-visible {
  border-color: var(--sky);
  box-shadow: 0 0 0 2px rgba(43, 138, 219, 0.2);
}

.cover-thumb-img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.cover-placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 54px;
  border-radius: 4px;
  border: 1px dashed var(--line);
  background: var(--sky-xl);
  color: var(--muted);
  font-size: 11px;
}

.book-link {
  font-weight: 600;
  color: var(--sky-d);
  text-decoration: none;
}

.book-link:hover {
  text-decoration: underline;
}
</style>
