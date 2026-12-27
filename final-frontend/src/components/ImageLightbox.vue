<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="close"
    >
      <div class="dlg lightbox-dlg" tabindex="-1" ref="dialogRef">
        <div class="dlg-h">
          <span :id="titleId">{{ title }}</span>
          <button
            type="button"
            class="x"
            aria-label="Đóng"
            @click="close"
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
          <p v-if="caption" class="lightbox-caption">{{ caption }}</p>
        </div>

        <div class="dlg-actions">
          <button type="button" class="btn pri" @click="close">Đóng</button>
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
  caption: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['update:open', 'close']);

const titleId = `lightbox-title-${Math.random().toString(36).slice(2, 9)}`;
const dialogRef = ref(null);

function close() {
  emit('update:open', false);
  emit('close');
}

function handleKeydown(event) {
  if (props.open && event.key === 'Escape') {
    close();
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
