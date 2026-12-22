<template>
  <div class="pg">
    <div class="pg-left">
      <label>
        Hiển thị
        <select :value="perPage" :disabled="disabled" aria-label="Số dòng mỗi trang" @change="onPerPageChange">
          <option v-for="opt in perPageOptions" :key="opt" :value="opt">
            {{ opt }}
          </option>
        </select>
        dòng / trang
      </label>
      <span class="pg-info">{{ rangeText }}</span>
    </div>

    <div class="pn" role="navigation" aria-label="Phân trang">
      <button
        type="button"
        title="Trang đầu"
        aria-label="Trang đầu"
        :disabled="disabled || safePage <= 1"
        @click="goToPage(1)"
      >
        «
      </button>
      <button
        type="button"
        title="Trang trước"
        aria-label="Trang trước"
        :disabled="disabled || safePage <= 1"
        @click="goToPage(safePage - 1)"
      >
        ‹
      </button>

      <template v-for="(item, idx) in visiblePages" :key="`${item}-${idx}`">
        <span v-if="item === '...'" class="ellipsis" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          :class="{ on: item === safePage }"
          :aria-current="item === safePage ? 'page' : undefined"
          :disabled="disabled"
          @click="goToPage(item)"
        >
          {{ item }}
        </button>
      </template>

      <button
        type="button"
        title="Trang sau"
        aria-label="Trang sau"
        :disabled="disabled || safePage >= computedTotalPages"
        @click="goToPage(safePage + 1)"
      >
        ›
      </button>
      <button
        type="button"
        title="Trang cuối"
        aria-label="Trang cuối"
        :disabled="disabled || safePage >= computedTotalPages"
        @click="goToPage(computedTotalPages)"
      >
        »
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  page: {
    type: Number,
    default: 1,
  },
  perPage: {
    type: Number,
    default: 10,
  },
  total: {
    type: Number,
    default: 0,
  },
  totalPages: {
    type: Number,
    default: 0,
  },
  perPageOptions: {
    type: Array,
    default: () => [10, 20],
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:page', 'update:perPage', 'change']);

const computedTotalPages = computed(() => {
  if (props.totalPages > 0) return props.totalPages;
  return Math.max(1, Math.ceil(Math.max(0, props.total) / Math.max(1, props.perPage)));
});

const safePage = computed(() => {
  return Math.min(Math.max(1, props.page), computedTotalPages.value);
});

const rangeText = computed(() => {
  if (props.total <= 0) {
    return `0–0 / 0 dòng, trang 1/1`;
  }
  const start = (safePage.value - 1) * props.perPage + 1;
  const end = Math.min(props.total, safePage.value * props.perPage);
  return `${start}–${end} / ${props.total} dòng, trang ${safePage.value}/${computedTotalPages.value}`;
});

const visiblePages = computed(() => {
  const totalP = computedTotalPages.value;
  const cur = safePage.value;

  if (totalP <= 7) {
    return Array.from({ length: totalP }, (_, i) => i + 1);
  }

  const pages = [1];
  const start = Math.max(2, cur - 1);
  const end = Math.min(totalP - 1, cur + 1);

  if (start > 2) pages.push('...');
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalP - 1) pages.push('...');
  pages.push(totalP);

  return pages;
});

function goToPage(nextPage) {
  if (props.disabled) return;
  const clamped = Math.min(Math.max(1, nextPage), computedTotalPages.value);
  if (clamped === safePage.value) return;
  emit('update:page', clamped);
  emit('change', { page: clamped, perPage: props.perPage });
}

function onPerPageChange(event) {
  if (props.disabled) return;
  const nextPerPage = Number(event.target.value);
  if (!Number.isInteger(nextPerPage) || nextPerPage <= 0) return;
  emit('update:perPage', nextPerPage);
  emit('update:page', 1);
  emit('change', { page: 1, perPage: nextPerPage });
}
</script>
