<script setup>
import BottomNav from './components/BottomNav.vue'
import { lessons, dayLabel } from './data.js'
</script>
<template>
  <header><div class="brand"><span class="brand-mark" aria-hidden="true">e</span>Мой английский</div><small class="muted" v-if="lessons[0]">По итогам {{ dayLabel(lessons[0].date) }}</small></header>
  <main><RouterView/></main>
  <BottomNav/>
</template>

