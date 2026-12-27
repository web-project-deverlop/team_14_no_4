<template>
  <div class="cell-sub loan-note">
    <div ref="textRef" class="loan-note-text" :class="{ clamped: !expanded }">Ghi chú: {{ text }}</div>
    <button
      v-if="expanded || overflowing"
      type="button"
      class="loan-note-toggle"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? 'Thu gọn' : 'Xem thêm' }}
    </button>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';

defineProps({
  text: {
    type: String,
    required: true,
  },
});

const textRef = ref(null);
const expanded = ref(false);
const overflowing = ref(false);
let observer = null;

// Chỉ hiện nút khi ghi chú thật sự dài hơn 2 dòng ở độ rộng hiện tại.
function measure() {
  const element = textRef.value;
  if (element && !expanded.value) {
    overflowing.value = element.scrollHeight > element.clientHeight + 1;
  }
}

onMounted(() => {
  measure();
  observer = new ResizeObserver(measure);
  observer.observe(textRef.value);
});

onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped>
.loan-note {
  max-width: 320px;
}

.loan-note-text {
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.loan-note-text.clamped {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
}

.loan-note-toggle {
  padding: 0;
  border: 0;
  background: none;
  color: var(--sky-d);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}
</style>
