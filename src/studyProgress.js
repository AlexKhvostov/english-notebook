import { reactive, ref } from 'vue'
import { catalogs } from './data.js'

const storageKey = 'english-notebook.word-status.v1'
export const studyStages = [
  { id:'new', label:'Новые' },
  { id:'working', label:'В работе' },
  { id:'archived', label:'Архив' }
]
const allowed = new Set(studyStages.map(s => s.id))
export const progressError = ref('')

function readProgress(strict = false) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{"version":1,"words":{}}')
    if (saved?.version !== 1) throw new Error('Invalid version')
    const result = { words:{}, patterns:{}, recall:{words:{},patterns:{}} }
    for (const tab of ['words','patterns']) {
      const entries = saved[tab] || {}
      if (typeof entries !== 'object' || Array.isArray(entries)) throw new Error('Invalid states')
      result[tab] = Object.fromEntries(Object.entries(entries).filter(([id,value]) => id && allowed.has(value)))
      for (const [id,value] of Object.entries(saved.recall?.[tab] || {})) {
        if (!value || !Number.isInteger(value.streak) || value.streak < 0 ||
            !['remembered','forgotten'].includes(value.last)) throw new Error('Invalid recall results')
        result.recall[tab][id] = {streak:Math.min(5,value.streak),last:value.last}
      }
    }
    return result
  } catch (error) {
    if (strict) throw error
    progressError.value = 'Личные отметки не удалось прочитать. Проверь хранилище браузера.'
    return {words:{},patterns:{},recall:{words:{},patterns:{}}}
  }
}
const progress = reactive({saved:readProgress()})
function save(update) {
  try {
    const next = readProgress(true)
    update(next)
    localStorage.setItem(storageKey, JSON.stringify({version:1,...next}))
    progress.saved = next
    progressError.value = ''
    return true
  } catch {
    progressError.value = 'Не удалось сохранить отметку. Проверь доступ к хранилищу браузера.'
    return false
  }
}
function known(tab,item) {
  return catalogs[tab]?.some(record => record.id === item.id)
}
function initial(item) {
  return item.initialStage || (item.status === 'новая' ? 'new' : 'working')
}
save(next => {
  for (const tab of ['words','patterns']) {
    for (const item of catalogs[tab]) next[tab][item.id] ??= initial(item)
  }
})
export function itemStage(tab,item) {
  return progress.saved[tab][item.id] || initial(item)
}
export function recallResult(tab,item) {
  return progress.saved.recall[tab][item.id] || {streak:0,last:null}
}
export function setItemStage(tab,item,stage) {
  if (!known(tab,item) || !allowed.has(stage)) return false
  if (stage === 'archived' && itemStage(tab,item) !== 'archived' && recallResult(tab,item).streak < 5) {
    progressError.value = 'Для архива нужны пять ответов «Вспомнил» подряд.'
    return false
  }
  return save(next => { next[tab][item.id] = stage })
}
export function recordRecall(tab,item,remembered,{autoArchive = false} = {}) {
  if (!known(tab,item)) return false
  return save(next => {
    const streak = next.recall[tab][item.id]?.streak || 0
    next.recall[tab][item.id] = {
      streak:remembered ? Math.min(5,streak + 1) : 0,
      last:remembered ? 'remembered' : 'forgotten'
    }
    if (!remembered || (next[tab][item.id] || initial(item)) === 'new') {
      next[tab][item.id] = 'working'
    }
    if (autoArchive && remembered && next.recall[tab][item.id].streak >= 5) {
      next[tab][item.id] = 'archived'
    }
  })
}
// Undo restores only the immediately preceding UI action, including legacy archives.
export function restoreItemStage(tab,item,stage) {
  if (!known(tab,item) || !allowed.has(stage)) return false
  return save(next => { next[tab][item.id] = stage })
}
window.addEventListener('storage',event => {
  if (event.key === storageKey || event.key === null) progress.saved = readProgress()
})
