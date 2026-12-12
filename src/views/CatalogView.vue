<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ContentPanel from '../components/ContentPanel.vue'
import CatalogSearch from '../components/CatalogSearch.vue'
import ExpandableStudyItem from '../components/ExpandableStudyItem.vue'
import { catalogs, titles, palette, clean, lessons, dayLabel } from '../data.js'
import { filters, translationDirection } from '../state.js'
import { studyStages, itemStage, setItemStage, restoreItemStage, recordRecall, recallResult, progressError } from '../studyProgress.js'

const props = defineProps({tab:String})
const route = useRoute()
const selectedStage = computed({get:()=>filters.stages[props.tab], set:value=>{filters.stages[props.tab]=value}})
const direction = computed({get:()=>translationDirection[props.tab], set:value=>{translationDirection[props.tab]=value}})
const opened = ref('')
const notice = ref(null)
const itemList = ref(null)
const sourceLesson = computed(() => lessons.find(l => l.id === route.query.lesson))
const matches = computed(() => catalogs[props.tab].filter(item =>
  clean([item.en,item.ru,item.translation,item.example].join(' ')).includes(clean(filters[props.tab]))
))
const stageCounts = computed(() => Object.fromEntries(studyStages.map(stage =>
  [stage.id, matches.value.filter(item => itemStage(props.tab,item) === stage.id).length]
)))
const items = computed(() => matches.value.filter(item =>
  itemStage(props.tab,item) === selectedStage.value
).sort((a,b) => a.en.localeCompare(b.en,'en')))

watch(() => [props.tab, route.params.id], async () => {
  notice.value = null
  const item = catalogs[props.tab].find(item => item.id === route.params.id)
  opened.value = item?.id || ''
  if (item) {
    filters[props.tab] = ''
    selectedStage.value = itemStage(props.tab,item)
    await nextTick()
    document.getElementById('item-'+item.id)?.scrollIntoView({block:'start'})
  }
}, {immediate:true})

function toggle(item) { opened.value = opened.value === item.id ? '' : item.id }
async function changeStage(item, stage) {
  const previous = itemStage(props.tab,item)
  const position = items.value.findIndex(i => i.id === item.id)
  if (!setItemStage(props.tab,item,stage)) return
  notice.value = {
    item, previous,
    text:item.en+' — '+(stage === 'archived'?'в архиве':'в работе')
  }
  if (opened.value === item.id) opened.value = ''
  await nextTick()
  const disclosures = itemList.value?.querySelectorAll('.study-disclosure')
  const focusTarget = disclosures?.[Math.min(position,disclosures.length-1)] || document.getElementById('active-word-stage')
  focusTarget?.focus({preventScroll:true})
}
async function undo() {
  const previous = notice.value
  if (restoreItemStage(props.tab,previous.item,previous.previous)) {
    notice.value = null
    opened.value = previous.item.id
    await nextTick()
    const restored = document.getElementById('item-'+previous.item.id)
    restored?.querySelector('.study-disclosure')?.focus({preventScroll:true})
    restored?.scrollIntoView({block:'nearest'})
  }
}
function selectStage(stage) {
  selectedStage.value = stage
  opened.value = ''
  notice.value = null
}
function resetSearch() { filters[props.tab] = '' }
function changeDirection(value) {
  direction.value = value
  opened.value = ''
  notice.value = null
}
function remember(item, success) {
  if (recordRecall(props.tab,item,success)) {
    const prompt = direction.value === 'en-ru' ? item.en : item.translation || item.ru
    notice.value = null
    recallNotice.value = success ? prompt+' — серия '+recallResult(props.tab,item).streak+'/5' : prompt+' — серия сброшена'
  }
}
const recallNotice = ref('')
</script>
<template>
  <h1>{{ titles[tab] }}</h1>
  <div class="flow">
    <RouterLink v-if="sourceLesson" class="back" :to="'/lessons/'+sourceLesson.id">‹ К уроку за {{ dayLabel(sourceLesson.date) }}</RouterLink>
    <div class="direction-tabs" role="group" aria-label="Направление перевода">
      <button :aria-pressed="direction==='en-ru'" @click="changeDirection('en-ru')">Английский → русский</button>
      <button :aria-pressed="direction==='ru-en'" @click="changeDirection('ru-en')">Русский → английский</button>
    </div>
    <div class="stage-tabs" aria-label="Состояние материала">
      <button v-for="stage in studyStages" :key="stage.id" :id="selectedStage===stage.id?'active-word-stage':undefined" :aria-pressed="selectedStage===stage.id" @click="selectStage(stage.id)">{{ stage.label }} <span>{{ stageCounts[stage.id] }}</span></button>
    </div>
    <CatalogSearch v-model:query="filters[tab]" :label="tab==='words'?'Найти слово или перевод':'Найти фразу или ситуацию'"/>
    <p class="recall-guide"><span>✓ Вспомнил</span><span>× Не вспомнил</span><span>Архив — после 5 подряд</span></p>
    <p v-if="recallNotice" class="sr-only" role="status">{{ recallNotice }}</p>
    <div v-if="notice" class="change-notice"><span role="status">{{ notice.text }}</span><button class="button" @click="undo">Отменить</button></div>
    <p v-if="progressError" role="alert" class="save-error">{{ progressError }}</p>
    <ContentPanel :title="studyStages.find(s=>s.id===selectedStage).label" :tone="palette[tab]">
      <template #extra><small>{{ items.length }}</small></template>
      <div ref="itemList">
        <ExpandableStudyItem v-for="item in items" :key="tab+item.id" :id="'item-'+item.id" :item="item" :stage="itemStage(tab,item)" :open="opened===item.id" :recall="recallResult(tab,item)" :direction="direction" :expression="tab==='patterns'" @toggle="toggle(item)" @stage="changeStage(item,$event)" @recall="remember(item,$event)"/>
      </div>
      <div v-if="!items.length" class="body">
        <p>{{ filters[tab]?'Совпадений нет.':selectedStage==='archived'?'В архиве пока пусто.':selectedStage==='new'?'Нового материала пока нет.':'Здесь появится материал для повторения.' }}</p>
        <button v-if="filters[tab]" class="button" @click="resetSearch">Сбросить поиск</button>
      </div>
    </ContentPanel>
  </div>
</template>
