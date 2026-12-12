<script setup>
import { computed, useId } from 'vue'
import SpeechButton from './SpeechButton.vue'
const props = defineProps({
  item:Object, open:Boolean, stage:String, expression:Boolean,
  direction:{type:String,default:'en-ru'},
  recall:{type:Object,default:()=>({streak:0,last:null})}
})
defineEmits(['toggle','stage','recall'])
const contentId = useId()
const reversed = computed(()=>props.direction === 'ru-en')
const translation = computed(()=>props.item.translation || props.item.ru)
const prompt = computed(()=>reversed.value ? translation.value : props.item.en)
const answer = computed(()=>reversed.value ? props.item.en : translation.value)
const mayArchive = computed(()=>props.recall.streak >= 5)
</script>
<template>
  <article class="study-item" :class="{'is-open':open,'pattern-entry':expression}">
    <div class="study-item-line recall-line">
      <button class="study-disclosure" :aria-expanded="open" :aria-controls="contentId" @click="$emit('toggle')">
        <span class="row-copy"><strong :lang="reversed?'ru':'en'">{{ prompt }}</strong><small>Серия {{ recall.streak }}/5 <span aria-hidden="true">{{ open?'−':'+' }}</span></small></span>
      </button>
      <SpeechButton :text="prompt" :language="reversed?'ru-RU':'en-US'" :label="'Слушать: '+prompt" compact/>
      <button class="button recall-button recalled" :class="{selected:recall.last==='remembered'}" :aria-label="'Вспомнил: '+prompt" title="Вспомнил" @click="$emit('recall',true)"><span aria-hidden="true">✓</span></button>
      <button class="button recall-button forgotten" :class="{selected:recall.last==='forgotten'}" :aria-label="'Не вспомнил: '+prompt" title="Не вспомнил" @click="$emit('recall',false)"><span aria-hidden="true">×</span></button>
      <button v-if="stage==='archived' || mayArchive" class="button stage-action" :aria-label="(stage==='archived'?'Вернуть в работу: ':'В архив: ')+prompt" :title="stage==='archived'?'Вернуть в работу':'В архив'" @click="$emit('stage',stage==='archived'?'working':'archived')">
        <svg v-if="stage!=='archived'" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v12H4zM3 4h18v4H3zm6 8h6"/></svg>
        <span v-else aria-hidden="true">↶</span>
      </button>
    </div>
    <div v-if="open" class="study-answer" :id="contentId">
      <div class="answer-line"><p :lang="reversed?'en':'ru'">{{ answer }}</p><SpeechButton :text="answer" :language="reversed?'en-US':'ru-RU'" label="Слушать перевод" compact/></div>
      <p v-if="expression && item.ru !== translation" class="usage-note">{{ item.ru }}</p>
      <div class="study-item-example">
        <p class="inline-example" lang="en">{{ item.example }}</p>
        <SpeechButton :text="item.example" label="Слушать пример" compact/>
      </div>
    </div>
  </article>
</template>
