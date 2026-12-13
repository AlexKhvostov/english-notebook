import { reactive, ref } from 'vue'
import { catalogs } from './data.js'
import firebase from '../content/firebase.json'
import { createProgressStore, progressKey } from './progressStore.js'
import { parseConnection, createFirebaseTransport } from './firebaseProgress.js'

const connectionKey='english-notebook.firebase-device.v1'
export const studyStages=[{id:'new',label:'Новые'},{id:'working',label:'В работе'},{id:'archived',label:'Архив'}]
export const progressError=ref('')
export const syncState=reactive({connected:false,pending:0,busy:false,lastSync:0,error:''})
const progress=reactive({items:{words:{},patterns:{}},session:null})
let timer
let transport
let connection
const store=createProgressStore({storage:localStorage,catalogs,changed:refresh})
function refresh(state,projected) {
  progress.items=projected.items
  progress.session=state.session
  syncState.pending=state.pending.length
  syncState.lastSync=state.lastSync
}
function attempt(action) {
  try { action();progressError.value='';scheduleSync();return true }
  catch { progressError.value='Не удалось сохранить отметку. Проверь хранилище браузера.';return false }
}
try { store.initialize() }
catch { progressError.value='Личные отметки не удалось прочитать. Прежние данные не перезаписаны.' }
const known=(tab,item)=>catalogs[tab]?.some(record=>record.id===item.id)
export function itemStage(tab,item) {return progress.items[tab][item.id]?.stage || item.initialStage || (item.status==='новая'?'new':'working')}
export function recallResult(tab,item) {return progress.items[tab][item.id] || {streak:0,last:null}}
export function setItemStage(tab,item,stage) {
  if (!known(tab,item) || !studyStages.some(value=>value.id===stage)) return false
  if (stage==='archived' && itemStage(tab,item)!=='archived' && recallResult(tab,item).streak<5) {
    progressError.value='Для архива нужны пять ответов «Вспомнил» подряд.'
    return false
  }
  return attempt(()=>store.record({group:tab,itemId:item.id,action:'stage',stage}))
}
export function recordRecall(tab,item,remembered,{autoArchive=false,session}={}) {
  if (!known(tab,item) || typeof remembered!=='boolean') return false
  return attempt(()=>store.record({group:tab,itemId:item.id,action:'recall',remembered,autoArchive},session))
}
export function restoreItemStage(tab,item,stage) {
  if (!known(tab,item) || !studyStages.some(value=>value.id===stage)) return false
  return attempt(()=>store.record({group:tab,itemId:item.id,action:'restore',stage}))
}
export function getSwipeSession() {return progress.session}
export function saveSwipeSession(session) {return attempt(()=>store.update(state=>{state.session=session}))}
const binding=value=>value.databaseURL+'/'+value.uid
function useConnection(value) {
  connection=value
  transport=createFirebaseTransport({connection:value,onToken:next=>{if(connection===value)localStorage.setItem(connectionKey,JSON.stringify(next))}})
  syncState.connected=true
}
export async function connectProgress(code) {
  const value=parseConnection(code)
  if (value.databaseURL!==firebase.databaseURL) throw Error('Этот код относится к другому учебному проекту')
  const state=store.read()
  if (state.binding && state.binding!==binding(value)) throw Error('На устройстве уже другой блокнот. Его отметки не смешиваем.')
  localStorage.setItem(connectionKey,JSON.stringify(value))
  useConnection(value)
  await syncProgress()
}
export function disconnectProgress() {
  localStorage.removeItem(connectionKey)
  connection=null
  transport=null
  syncState.connected=false
  clearTimeout(timer)
}
function scheduleSync(delay=700) {
  if (!transport) return
  clearTimeout(timer)
  timer=setTimeout(()=>syncProgress(),delay)
}
export async function syncProgress() {
  if (!transport || syncState.busy) return
  syncState.busy=true
  syncState.error=''
  const active=transport
  const identity=binding(connection)
  const synchronize=async()=>{
    const state=store.read()
    const sent=state.pending.slice(0,300)
    const remote=await active.exchange(sent)
    if (transport!==active) return
    store.acknowledge(remote,sent.map(event=>event.id),identity)
    if (remote.recent.some(event=>sent.some(local=>local.id===event.id) && event.accepted===false)) {
      syncState.error='Архив изменился на другом устройстве. Загружено актуальное состояние.'
    }
  }
  try {
    if (navigator.locks) await navigator.locks.request('english-notebook-sync',synchronize)
    else await synchronize()
  } catch (error) {syncState.error=error.message || 'Нет связи. Отметки сохранены на устройстве.'}
  finally {syncState.busy=false;if(transport)scheduleSync(transport===active?(syncState.pending && !syncState.error?1000:30000):0)}
}
try {
  const saved=localStorage.getItem(connectionKey)
  if (saved) { const value=parseConnection(saved);if(value.databaseURL!==firebase.databaseURL)throw Error();useConnection(value);scheduleSync(0) }
} catch {syncState.error='Проверь код подключения устройства.'}
window.addEventListener('online',()=>scheduleSync(0))
window.addEventListener('storage',event=>{
  if (event.key===connectionKey) {
    try {
      if(event.newValue){const value=parseConnection(event.newValue);if(value.databaseURL!==firebase.databaseURL)throw Error();useConnection(value);scheduleSync(0)}
      else{connection=null;transport=null;syncState.connected=false;clearTimeout(timer)}
    } catch {syncState.error='Проверь подключение в другой вкладке.'}
  }
  if (event.key===progressKey || event.key===null) {
    try {const state=store.read();refresh(state,store.project(state))} catch {progressError.value='Не удалось прочитать отметки другой вкладки.'}
  }
})
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleSync(0)})
