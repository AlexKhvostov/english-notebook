<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import TranslationDirection from '../components/TranslationDirection.vue'
import SwipeStudyCard from '../components/SwipeStudyCard.vue'
import { words } from '../data.js'
import { itemStage, recallResult, recordRecall, progressError } from '../studyProgress.js'

const direction = ref('en-ru')
const queue = ref([])
const index = ref(0)
const correct = ref(0)
const forgotten = ref(0)
const archived = ref(0)
const busy = ref(false)
const exiting = ref(null)
const notice = ref('')
const cardArea = ref(null)
let timer
const working = computed(()=>words.filter(item=>itemStage('words',item)==='working'))
const wordNoun = computed(()=>({one:'слово',few:'слова',many:'слов',other:'слова'}[new Intl.PluralRules('ru').select(working.value.length)]))
const current = computed(()=>queue.value[index.value])
const complete = computed(()=>queue.value.length>0 && !current.value)

function skipUnavailable() {
  while (current.value && itemStage('words',current.value)!=='working') index.value++
}
function start() {
  queue.value = [...working.value]
  for (let i=queue.value.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[queue.value[i],queue.value[j]] = [queue.value[j],queue.value[i]]
  }
  index.value=0
  correct.value=forgotten.value=archived.value=0
  notice.value=''
}
async function focusCard() {
  await nextTick()
  cardArea.value?.querySelector('.swipe-reveal, .swipe-restart')?.focus({preventScroll:true})
}
function answer(remembered) {
  if (busy.value || !current.value) return
  // A different browser tab can move the word while this card is open.
  if (itemStage('words',current.value)!=='working') {
    skipUnavailable()
    return
  }
  busy.value=true
  const item = current.value
  if (!recordRecall('words',item,remembered,{autoArchive:true})) {
    busy.value=false
    return
  }
  const isArchived = itemStage('words',item)==='archived'
  if (remembered) correct.value++
  else forgotten.value++
  if (isArchived) archived.value++
  const prompt = direction.value==='en-ru' ? item.en : item.ru
  notice.value=prompt+' · '+(isArchived?'5/5 — в архиве':remembered?'Вспомнил · '+recallResult('words',item).streak+'/5':'Не вспомнил · серия сброшена')
  exiting.value=remembered
  timer=setTimeout(()=>{
    index.value++
    skipUnavailable()
    exiting.value=null
    busy.value=false
    focusCard()
  },window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:180)
}
watch(()=>current.value && itemStage('words',current.value),()=>{
  if (!busy.value) skipUnavailable()
})
onBeforeUnmount(()=>clearTimeout(timer))
start()
</script>
<template>
  <div class="swipe-heading"><h1>Свайп</h1><span>Слова в работе · {{ working.length }}</span></div>
  <div class="flow swipe-page">
    <TranslationDirection v-model="direction" :disabled="busy"/>
    <p class="swipe-instructions"><span>← Не вспомнил</span><span>Вспомнил →</span></p>
    <p v-if="progressError" role="alert" class="save-error">{{ progressError }}</p>
    <div ref="cardArea" class="swipe-stage" :aria-busy="busy">
      <SwipeStudyCard v-if="current" :key="current.id+direction" :item="current" :direction="direction" :streak="recallResult('words',current).streak" :exiting="exiting" :disabled="busy" @answer="answer"/>
      <section v-else class="swipe-finish panel body">
        <h2>{{ complete?'Круг пройден':'В работе пока нет слов' }}</h2>
        <template v-if="complete">
          <p>Все карточки этого круга разобраны.</p>
          <div class="swipe-results"><span><b>{{ correct }}</b>Вспомнил</span><span><b>{{ forgotten }}</b>Не вспомнил</span><span><b>{{ archived }}</b>В архив</span></div>
          <button v-if="working.length" class="button primary swipe-restart" @click="start(); focusCard()">Ещё круг · {{ working.length }} {{ wordNoun }}</button>
          <p v-else>Все слова из работы отправлены в архив.</p>
        </template>
        <p v-else>Здесь появятся слова со статусом «В работе». Новые и архивные остаются в словаре.</p>
        <RouterLink class="button" to="/words">Открыть словарь</RouterLink>
      </section>
    </div>
    <div v-if="current" class="swipe-decisions">
      <button class="button swipe-no" :disabled="busy" @click="answer(false)"><span aria-hidden="true">←</span> Не вспомнил</button>
      <button class="button swipe-yes" :disabled="busy" @click="answer(true)">Вспомнил <span aria-hidden="true">→</span></button>
    </div>
    <div class="swipe-footer"><small v-if="current">{{ index+1 }} / {{ queue.length }} в этом круге</small><p class="swipe-notice" role="status">{{ notice }}</p></div>
  </div>
</template>
