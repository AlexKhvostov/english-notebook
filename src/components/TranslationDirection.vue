<script setup>
defineProps({modelValue:String,disabled:Boolean,compact:Boolean})
defineEmits(['update:modelValue'])
</script>
<template>
  <div class="direction-tabs" :class="{'is-compact':compact}" role="group" aria-label="Направление перевода">
    <button :disabled="disabled" aria-label="Английский → русский" :aria-pressed="modelValue==='en-ru'" @click="$emit('update:modelValue','en-ru')">{{ compact?'EN → RU':'Английский → русский' }}</button>
    <button :disabled="disabled" aria-label="Русский → английский" :aria-pressed="modelValue==='ru-en'" @click="$emit('update:modelValue','ru-en')">{{ compact?'RU → EN':'Русский → английский' }}</button>
  </div>
</template>
