<script setup>
import { computed, ref, useId } from 'vue'
import SpeechButton from './SpeechButton.vue'
import { useSwipe } from '../composables/useSwipe.js'

const props = defineProps({item:Object,direction:String,streak:Number,exiting:{default:null},disabled:Boolean})
const emit = defineEmits(['answer'])
const revealed = ref(false)
const answerId = useId()
const reversed = computed(()=>props.direction === 'ru-en')
const prompt = computed(()=>reversed.value ? props.item.ru : props.item.en)
const answer = computed(()=>reversed.value ? props.item.en : props.item.ru)
const {offset,dragging,down,move,end,cancel,lostCapture,click} = useSwipe(value=>emit('answer',value),()=>props.disabled)
function toggle() { if (!props.disabled) revealed.value=!revealed.value }
function surfaceClick(event) {
  if (!event.target.closest('button,a')) toggle()
}
const position = computed(()=>({transform:props.exiting === null
  ? `translateX(${offset.value}px) rotate(${Math.max(-8,Math.min(8,offset.value / 20))}deg)`
  : `translateX(${props.exiting ? 115 : -115}%) rotate(${props.exiting ? 8 : -8}deg)`}))
</script>
<template>
  <article class="swipe-card" :class="{'is-dragging':dragging,'is-leaving':exiting!==null,'swipe-right':offset>14,'swipe-left':offset < -14}" :style="position"
    aria-label="Карточка слова" @pointerdown="down" @pointermove="move" @pointerup="end" @pointercancel="cancel" @lostpointercapture="lostCapture" @click.capture="click" @click="surfaceClick">
    <div class="swipe-series">
      <span>Серия</span>
      <div class="recall-segments" role="progressbar" aria-label="Успешные ответы подряд" :aria-valuenow="streak" aria-valuemin="0" aria-valuemax="5">
        <i v-for="step in 5" :key="step" :class="{filled:step<=streak}"/>
      </div>
      <b>{{ streak }}/5</b>
    </div>
    <button class="swipe-reveal" :disabled="disabled" :aria-expanded="revealed" :aria-controls="answerId" @click.stop="toggle">
      <strong :lang="reversed?'ru':'en'" :class="{'long-prompt':prompt.length>28}">{{ prompt }}</strong>
      <span>{{ revealed?'Нажми, чтобы скрыть':'Нажми, чтобы проверить' }}</span>
    </button>
    <div :id="answerId" class="swipe-answer" :class="{'is-concealed':!revealed}">
      <template v-if="revealed">
        <div class="answer-line"><p :lang="reversed?'en':'ru'">{{ answer }}</p><SpeechButton :text="item.en" label="Слушать слово на английском" compact/></div>
        <div class="study-item-example"><p class="inline-example" lang="en">{{ item.example }}</p><SpeechButton :text="item.example" label="Слушать пример" compact/></div>
      </template>
      <span v-else class="concealed-lines" aria-hidden="true"><i/><i/><i/></span>
    </div>
    <div v-if="Math.abs(offset)>14" class="swipe-stamp" aria-hidden="true">{{ offset>0?'✓ Вспомнил':'× Не вспомнил' }}</div>
  </article>
</template>
