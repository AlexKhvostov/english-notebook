<script setup>
defineProps({modelValue:String,disabled:Boolean})
defineEmits(['update:modelValue'])
</script>
<template>
  <div class="direction-tabs" role="group" aria-label="Направление перевода">
    <button :disabled="disabled" :aria-pressed="modelValue==='en-ru'" @click="$emit('update:modelValue','en-ru')">Английский → русский</button>
    <button :disabled="disabled" :aria-pressed="modelValue==='ru-en'" @click="$emit('update:modelValue','ru-en')">Русский → английский</button>
  </div>
</template>
