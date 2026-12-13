<script setup>
import BottomNav from './components/BottomNav.vue'
import { lessons, dayLabel } from './data.js'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
const route = useRoute()
const swipeMode = computed(()=>route.path==='/swipe')
const shortDate = computed(()=>lessons[0] && new Intl.DateTimeFormat('ru',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(lessons[0].date+'T12:00:00Z')))
</script>
<template>
  <div class="app-shell" :class="{'swipe-mode':swipeMode}">
    <header><div class="brand"><span class="brand-mark" aria-hidden="true">e</span>Мой английский</div><small class="muted" v-if="lessons[0]">{{ swipeMode ? shortDate : 'По итогам '+dayLabel(lessons[0].date) }}</small></header>
    <main><RouterView/></main>
    <BottomNav/>
  </div>
</template>
