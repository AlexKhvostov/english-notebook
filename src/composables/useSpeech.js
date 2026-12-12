import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

// One playback belongs to the whole application, including buttons in other rows.
let activeStop
export function useSpeech() {
  const route = useRoute()
  const status = ref('')
  let timer
  let active = false
  let generation = 0
  function stop() {
    generation++
    clearTimeout(timer)
    if (active) {
      active = false
      window.speechSynthesis?.cancel()
      activeStop = undefined
    }
    status.value = ''
  }
  function play(text, language = 'en-US') {
    activeStop?.()
    const synth = window.speechSynthesis
    const voices = synth?.getVoices() || []
    const prefix = language.split('-')[0].toLowerCase()
    const voice = voices.find(v => v.lang.toLowerCase().split(/[-_]/)[0] === prefix)
    if (!synth || !window.SpeechSynthesisUtterance || (voices.length && !voice)) {
      status.value = 'Голос для этого языка недоступен. Проверь настройки устройства.'
      return
    }
    active = true
    const attempt = ++generation
    activeStop = stop
    const phrase = new SpeechSynthesisUtterance(text.replace(/\s*…/g, '').replace(/\s*\/\s*/g, ', '))
    phrase.lang = voice?.lang || language
    if (voice) phrase.voice = voice
    status.value = 'Запускаю озвучивание…'
    timer = setTimeout(() => {
      if (!active || attempt !== generation) return
      stop()
      status.value = 'Озвучивание не запустилось. Проверь голос устройства.'
    }, 5000)
    phrase.onstart = () => {
      if (attempt !== generation) return
      clearTimeout(timer)
      if (active) status.value = 'Воспроизводится…'
    }
    phrase.onend = () => {
      if (attempt !== generation) return
      clearTimeout(timer)
      if (active) {
        active = false
        activeStop = undefined
        status.value = ''
      }
    }
    phrase.onerror = () => {
      if (attempt !== generation) return
      clearTimeout(timer)
      if (active) {
        active = false
        activeStop = undefined
        status.value = 'Звук недоступен. Попробуй ещё раз.'
      }
    }
    synth.speak(phrase)
  }
  watch(() => route.fullPath, stop)
  onBeforeUnmount(stop)
  return { status, play }
}
