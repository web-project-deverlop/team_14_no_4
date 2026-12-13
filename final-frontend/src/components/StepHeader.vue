<template>
  <div class="step-header">
    <h2 v-if="title" class="step-header-title">{{ title }}</h2>
    <ol class="step-list" aria-label="Tiến trình các bước">
      <li
        v-for="(label, idx) in steps"
        :key="idx"
        class="step-item"
        :class="{
          active: currentStep === idx + 1,
          done: currentStep > idx + 1,
        }"
        :aria-current="currentStep === idx + 1 ? 'step' : undefined"
      >
        <span class="step-pill">{{ label }}</span>
        <span v-if="idx < steps.length - 1" class="step-arrow" aria-hidden="true">→</span>
      </li>
    </ol>
  </div>
</template>

<script setup>
defineProps({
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
</script>
