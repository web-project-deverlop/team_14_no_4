<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="emit('close')"
    >
      <div ref="dialogRef" class="dlg detail-dlg" tabindex="-1">
        <div class="dlg-h">
          <span :id="titleId">{{ title }}</span>
          <button type="button" class="x" aria-label="Đóng popup" @click="emit('close')">×</button>
        </div>

        <slot />

        <div class="dlg-actions">
          <button type="button" class="btn pri" @click="emit('close')">Đóng</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, required: true },
});

const emit = defineEmits(['close']);

const titleId = useId();
const dialogRef = ref(null);
let openedFrom = null;

function handleKeydown(event) {
  if (props.open && event.key === 'Escape') {
    emit('close');
  }
}

// Đóng popup thì trả con trỏ về đúng chỗ vừa bấm trong danh sách.
watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) openedFrom = document.activeElement;
    await nextTick();
    if (isOpen) dialogRef.value?.focus();
    else openedFrom?.focus?.();
  }
);

onMounted(() => document.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => document.removeEventListener('keydown', handleKeydown));
</script>

<style scoped>
.detail-dlg {
  width: min(900px, 100%);
}

.detail-dlg .dlg-h {
  position: sticky;
  top: 0;
  z-index: 1;
}
</style>
