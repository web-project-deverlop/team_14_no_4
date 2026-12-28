<template>
  <AppHeader />

  <main class="page-stage">
    <section class="blk">
      <div class="page-head">
        <h3>CHI TIẾT LỊCH SỬ MƯỢN</h3>
        <div class="page-head-actions">
          <router-link :to="backToHistoryRoute" class="btn">← Quay lại lịch sử mượn</router-link>
          <router-link to="/admin" class="btn">Trang chủ</router-link>
        </div>
      </div>

      <HistoryDetail :target-type="targetType" :target-id="targetId" :filters="filters" />
    </section>
  </main>
</template>

<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from '../../components/AppHeader.vue';
import HistoryDetail from '../../components/HistoryDetail.vue';

const props = defineProps({
  targetType: {
    type: String,
    required: true,
    validator: (v) => v === 'book' || v === 'user',
  },
});

const route = useRoute();

function readQueryString(value) {
  if (Array.isArray(value)) {
    return typeof value[0] === 'string' ? value[0] : '';
  }
  return typeof value === 'string' ? value : '';
}

const targetId = computed(() => {
  return String((props.targetType === 'book' ? route.params.bookId : route.params.userId) || '').trim();
});

const filters = computed(() => {
  const result = {};
  if ('from_date' in route.query || 'to_date' in route.query) {
    result.from_date = readQueryString(route.query.from_date);
    result.to_date = readQueryString(route.query.to_date);
  }
  const other = props.targetType === 'book' ? 'reader' : 'book';
  const keyword = readQueryString(route.query[other]);
  if (keyword) result[other] = keyword;
  return result;
});

const backToHistoryRoute = computed(() => {
  const query = {};
  const backMode = readQueryString(route.query.back_mode);
  query.mode = backMode === 'user' || backMode === 'book' ? backMode : props.targetType;

  if (Object.prototype.hasOwnProperty.call(route.query, 'from_date')) {
    query.from_date = readQueryString(route.query.from_date);
  }
  if (Object.prototype.hasOwnProperty.call(route.query, 'to_date')) {
    query.to_date = readQueryString(route.query.to_date);
  }

  const backBook = readQueryString(route.query.back_book);
  const backReader = readQueryString(route.query.back_reader);
  const backPage = readQueryString(route.query.back_page);
  const backPerPage = readQueryString(route.query.back_per_page);

  if (backBook) query.book = backBook;
  if (backReader) query.reader = backReader;
  if (backPage) query.page = backPage;
  if (backPerPage) query.per_page = backPerPage;

  return {
    path: '/admin/history',
    query,
  };
});
</script>
