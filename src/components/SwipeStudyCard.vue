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
const {offset,dragging,down,move,end,cancel,click} = useSwipe(value=>emit('answer',value),()=>props.disabled)
const position = computed(()=>({transform:props.exiting === null
  ? `translateX(${offset.value}px) rotate(${Math.max(-8,Math.min(8,offset.value / 20))}deg)`
  : `translateX(${props.exiting ? 115 : -115}%) rotate(${props.exiting ? 8 : -8}deg)`}))
</script>
<template>
  <article class="swipe-card" :class="{'is-dragging':dragging,'is-leaving':exiting!==null,'swipe-right':offset>14,'swipe-left':offset < -14}" :style="position"
    aria-label="Карточка слова" @pointerdown="down" @pointermove="move" @pointerup="end" @pointercancel="cancel" @lostpointercapture="cancel" @click.capture="click">
    <div class="swipe-series">
      <div><span>Серия подряд</span><b>{{ streak }} / 5</b></div>
      <div class="recall-segments" role="progressbar" aria-label="Успешные ответы подряд" :aria-valuenow="streak" aria-valuemin="0" aria-valuemax="5">
        <i v-for="step in 5" :key="step" :class="{filled:step<=streak}"/>
      </div>
      <small v-if="streak===4">Ещё один верный ответ — и в архив</small>
      <small v-else-if="streak>=5">Верный ответ отправит слово в архив</small>
      <small v-else>В архив после пяти верных ответов подряд</small>
    </div>
    <button class="swipe-reveal" :disabled="disabled" :aria-expanded="revealed" :aria-controls="answerId" @click="revealed=true">
      <strong :lang="reversed?'ru':'en'">{{ prompt }}</strong>
      <span v-if="!revealed">Нажми, чтобы проверить перевод</span>
      <span v-else>Сравни со своим ответом</span>
    </button>
    <div v-if="revealed" :id="answerId" class="swipe-answer">
      <div class="answer-line"><p :lang="reversed?'en':'ru'">{{ answer }}</p><SpeechButton :text="item.en" label="Слушать слово на английском" compact/></div>
      <div class="study-item-example"><p class="inline-example" lang="en">{{ item.example }}</p><SpeechButton :text="item.example" label="Слушать пример" compact/></div>
    </div>
    <div v-if="Math.abs(offset)>14" class="swipe-stamp" aria-hidden="true">{{ offset>0?'✓ Вспомнил':'× Не вспомнил' }}</div>
  </article>
</template>
