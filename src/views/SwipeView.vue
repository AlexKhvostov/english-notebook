<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import TranslationDirection from '../components/TranslationDirection.vue'
import SwipeStudyCard from '../components/SwipeStudyCard.vue'
import { words } from '../data.js'
import { itemStage, recallResult, recordRecall, progressError, getSwipeSession, saveSwipeSession } from '../studyProgress.js'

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
const helpDialog = ref(null)
let timer
const working = computed(()=>words.filter(item=>itemStage('words',item)==='working'))
const wordNoun = computed(()=>({one:'слово',few:'слова',many:'слов',other:'слова'}[new Intl.PluralRules('ru').select(working.value.length)]))
const current = computed(()=>queue.value[index.value])
const complete = computed(()=>queue.value.length>0 && !current.value)

function skipUnavailable() {
  const before=index.value
  while (current.value && itemStage('words',current.value)!=='working') index.value++
  if (before!==index.value) saveSwipeSession(session())
}
function session(changes={}) {
  return {version:1,ids:queue.value.map(item=>item.id),index:index.value,direction:direction.value,
    correct:correct.value,forgotten:forgotten.value,archived:archived.value,...changes}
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
  saveSwipeSession(session())
}
function restore() {
  const saved=getSwipeSession()
  if (!saved || saved.version!==1 || !Array.isArray(saved.ids) || new Set(saved.ids).size!==saved.ids.length ||
      !Number.isInteger(saved.index) || saved.index<0 || saved.index>saved.ids.length ||
      !['correct','forgotten','archived'].every(key=>Number.isInteger(saved[key])&&saved[key]>=0)) return false
  const records=saved.ids.map(id=>words.find(item=>item.id===id))
  if (!records.every(Boolean)) return false
  queue.value=records
  index.value=saved.index
  correct.value=saved.correct
  forgotten.value=saved.forgotten
  archived.value=saved.archived
  direction.value=saved.direction==='ru-en'?'ru-en':'en-ru'
  skipUnavailable()
  return true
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
  const willArchive=remembered && recallResult('words',item).streak>=4
  const nextSession=session({index:index.value+1,correct:correct.value+(remembered?1:0),
    forgotten:forgotten.value+(remembered?0:1),archived:archived.value+(willArchive?1:0)})
  if (!recordRecall('words',item,remembered,{autoArchive:true,session:nextSession})) {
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
watch(direction,()=>saveSwipeSession(session()))
if (!restore()) start()
</script>
<template>
  <div class="swipe-page">
    <div class="swipe-toolbar">
      <h1>Свайп</h1>
      <TranslationDirection v-model="direction" compact :disabled="busy"/>
      <button class="button swipe-help-button" aria-label="Как пользоваться свайпом" @click="helpDialog.showModal()">?</button>
    </div>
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
      <p v-if="progressError" role="alert" class="save-error swipe-save-error">{{ progressError }}</p>
    </div>
    <div v-if="current" class="swipe-decisions">
      <button class="button swipe-no" :disabled="busy" @click="answer(false)"><span aria-hidden="true">←</span> Не вспомнил</button>
      <button class="button swipe-yes" :disabled="busy" @click="answer(true)">Вспомнил <span aria-hidden="true">→</span></button>
    </div>
    <p class="sr-only" role="status">{{ notice }}</p>
    <dialog ref="helpDialog" class="swipe-help" aria-labelledby="swipe-help-title">
      <div class="swipe-help-heading"><h2 id="swipe-help-title">Как повторять</h2><button class="button" aria-label="Закрыть подсказку" @click="helpDialog.close()">×</button></div>
      <p>Вспомни перевод и нажми на карточку для проверки. Ещё одно нажатие скроет ответ.</p>
      <p><b>Вправо — вспомнил.</b><br><b>Влево — не вспомнил.</b><br>Кнопки снизу делают то же самое.</p>
      <p>Пять успехов подряд отправляют слово в архив. Ошибка сбрасывает серию. Здесь только слова «В работе».</p>
      <small v-if="current">Карточка {{ index+1 }} из {{ queue.length }} · В работе {{ working.length }}</small>
    </dialog>
  </div>
</template>
