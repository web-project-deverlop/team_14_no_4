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

      <BookDetail :book-id="String(route.params.id)" />

      <div class="btns l">
        <router-link :to="backToListLocation" class="btn">
          Quay lại
        </router-link>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import BookDetail from '../../components/BookDetail.vue';
import { authStore } from '../../stores/auth';

const route = useRoute();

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
</style>
