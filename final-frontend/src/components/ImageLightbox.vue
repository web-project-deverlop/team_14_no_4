<template>
  <Teleport to="body">
    <div
      v-if="open"
      id="lightbox"
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="emitClose"
    >
      <div ref="dialogRef" class="dlg lightbox-dlg" tabindex="-1">
        <div class="dlg-h">
          <span :id="titleId">{{ title }}</span>
          <button
            type="button"
            class="x"
            aria-label="Đóng"
            @click="emitClose"
          >
            ×
          </button>
        </div>

        <div class="lightbox-body">
          <img
            v-if="src"
            :src="src"
            :alt="alt || title"
            class="lightbox-img"
          />
          <p v-else class="lightbox-empty">Không có ảnh để hiển thị.</p>
        </div>

        <div class="dlg-actions">
          <button type="button" class="btn" @click="emitClose">
            Đóng
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  src: {
    type: String,
    default: '',
  },
  alt: {
    type: String,
    default: '',
  },
  title: {
    type: String,
    default: 'XEM ẢNH',
  },
});

const emit = defineEmits(['close']);

const titleId = `lightbox-title-${Math.random().toString(36).slice(2, 9)}`;
const dialogRef = ref(null);

function emitClose() {
  emit('close');
}

function handleKeydown(event) {
  if (props.open && event.key === 'Escape') {
    emitClose();
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      await nextTick();
      dialogRef.value?.focus();
    }
  }
);

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.lightbox-dlg {
  width: min(820px, 100%);
  padding: 0 20px 14px;
}

.lightbox-dlg .dlg-h {
  margin: 0 -20px 16px;
}

.lightbox-body {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  margin-bottom: 16px;
  background: var(--sky-xl);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 12px;
}

.lightbox-img {
  display: block;
  max-width: 100%;
  max-height: 68vh;
  object-fit: contain;
  border-radius: 4px;
}

.lightbox-empty {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
}
</style>
