<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <h3>{{ screenId }} — {{ title }}</h3>

      <div class="alert alert-info">
        Màn hình giữ chỗ sẵn cho mốc <strong>{{ milestone }}</strong> — Phụ trách:
        <strong>{{ assignee }}</strong>.
      </div>

      <p v-if="description">{{ description }}</p>

      <div class="btns l">
        <router-link :to="homePath" class="btn pri">
          ← Quay lại Trang chủ
        </router-link>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed } from 'vue';
import AppHeader from '../components/AppHeader.vue';
import { authStore } from '../stores/auth';

defineProps({
  screenId: {
    type: String,
    default: 'TBD',
  },
  title: {
    type: String,
    default: 'Màn hình đang phát triển',
  },
  milestone: {
    type: String,
    default: 'T2',
  },
  assignee: {
    type: String,
    default: 'Team 14',
  },
  description: {
    type: String,
    default: '',
  },
});

const homePath = computed(() =>
  authStore.role === 'admin' ? '/admin' : '/user'
);
</script>
