<template>
  <div class="step-header">
    <h2 v-if="title" class="step-header-title">{{ title }}</h2>
    <h3 class="step-header-step" aria-live="polite">{{ stepLabel }}</h3>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  title: {
    type: String,
    default: '',
  },
  currentStep: {
    type: Number,
    default: 1,
    validator: (v) => v >= 1 && v <= 3,
  },
  steps: {
    type: Array,
    default: () => [
      '1) Nhập thông tin',
      '2) Xác nhận thông tin',
      '3) Hoàn tất',
    ],
  },
});

const stepLabel = computed(() =>
  String(props.steps[props.currentStep - 1] ?? '').toLocaleUpperCase('vi')
);
</script>
