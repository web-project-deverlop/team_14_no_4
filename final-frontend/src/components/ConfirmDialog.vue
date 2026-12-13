<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="handleCancel"
    >
      <div class="dlg" tabindex="-1" ref="dialogRef">
        <div class="dlg-h" :class="{ danger }">
          <span :id="titleId">{{ title }}</span>
          <button
            type="button"
            class="x"
            aria-label="Đóng"
            :disabled="loading"
            @click="handleCancel"
          >
            ×
          </button>
        </div>

        <p class="dlg-body">{{ message }}</p>

        <div class="dlg-actions">
          <button
            type="button"
            class="btn"
            :disabled="loading"
            @click="handleCancel"
          >
            {{ cancelText }}
          </button>
          <button
            type="button"
            class="btn"
            :class="danger ? 'danger' : 'pri'"
            :disabled="loading"
            @click="handleConfirm"
          >
            {{ loading ? 'Đang xử lý...' : confirmText }}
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
  title: {
    type: String,
    default: 'Xác nhận',
  },
  message: {
    type: String,
    default: '',
  },
  confirmText: {
    type: String,
    default: 'Xác nhận',
  },
  cancelText: {
    type: String,
    default: 'Hủy',
  },
  danger: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['confirm', 'cancel', 'update:open']);

const titleId = `confirm-dialog-title-${Math.random().toString(36).slice(2, 9)}`;
const dialogRef = ref(null);

function handleCancel() {
  if (props.loading) return;
  emit('update:open', false);
  emit('cancel');
}

function handleConfirm() {
  if (props.loading) return;
  emit('confirm');
}

function handleKeydown(event) {
  if (props.open && event.key === 'Escape') {
    handleCancel();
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
