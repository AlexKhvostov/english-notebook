export const groups = ['words','patterns']
export const stages = ['new','working','archived']
const own = (object,key) => Object.hasOwn(object,key)
const safeKey = key => typeof key==='string' && /^[a-zA-Z0-9_-]{1,180}$/.test(key) && !['__proto__','constructor','prototype'].includes(key)
export const copy = value => JSON.parse(JSON.stringify(value))
export const emptyProgress = () => ({version:2,revision:0,updatedAt:0,items:{words:{},patterns:{}},applied:{},recent:[]})

export function normalizeProgress(value) {
  if (value===null || value===undefined) return emptyProgress()
  if (value.version!==2 || !Number.isSafeInteger(value.revision) || value.revision<0) throw Error('Неверная версия прогресса')
  const result=emptyProgress()
  result.revision=value.revision
  result.updatedAt=Number.isFinite(value.updatedAt)?value.updatedAt:0
  for (const group of groups) {
    for (const [id,item] of Object.entries(value.items?.[group] || {})) {
      if (!safeKey(id) || !stages.includes(item?.stage) || !Number.isInteger(item.streak) || item.streak<0 || item.streak>5 || ![null,'remembered','forgotten'].includes(item.last ?? null)) throw Error('Неверная запись прогресса')
      result.items[group][id]={stage:item.stage,streak:item.streak,last:item.last ?? null,
        remembered:Number.isSafeInteger(item.remembered)&&item.remembered>=0?item.remembered:0,
        forgotten:Number.isSafeInteger(item.forgotten)&&item.forgotten>=0?item.forgotten:0,
        updatedAt:Number.isFinite(item.updatedAt)?item.updatedAt:0}
    }
  }
  for (const [id,seen] of Object.entries(value.applied || {})) {
    if (!safeKey(id) || seen!==true) throw Error('Неверные подтверждения')
    result.applied[id]=true
  }
  result.recent=Array.isArray(value.recent)?value.recent.slice(-100):[]
  return result
}

export function validateEvent(event) {
  if (!safeKey(event?.id) || !safeKey(event?.itemId) || !groups.includes(event?.group) ||
      !['seed','recall','stage','restore'].includes(event?.action) || !Number.isFinite(event?.at)) throw Error('Неверное действие')
  if (event.action==='recall' && (typeof event.remembered!=='boolean' || typeof event.autoArchive!=='boolean')) throw Error('Неверный ответ')
  if (['seed','stage','restore'].includes(event.action) && !stages.includes(event.stage)) throw Error('Неверный статус')
  if (event.action==='seed' && (!Number.isInteger(event.streak) || event.streak<0 || event.streak>5 || ![null,'remembered','forgotten'].includes(event.last))) throw Error('Неверный перенос')
  return event
}

// Mutates a private copy. A receipt makes retries safe even if the response was lost.
export function applyEvent(progress,event) {
  validateEvent(event)
  if (own(progress.applied,event.id)) return false
  const entries=progress.items[event.group]
  let item=entries[event.itemId]
  let accepted=true
  if (event.action==='seed') {
    if (!item) entries[event.itemId]={stage:event.stage,streak:event.streak,last:event.last,remembered:0,forgotten:0,updatedAt:0}
    else if (item.updatedAt===0 && item.remembered===0 && item.forgotten===0) {
      // Several old browsers may connect for the first time. Their archives must
      // survive another device's untouched defaults. Real cloud actions win.
      const rank={new:0,working:1,archived:2}
      if(rank[event.stage]>rank[item.stage])item.stage=event.stage
      if(event.streak>item.streak){item.streak=event.streak;item.last=event.last}
    }
  } else {
    item ||= entries[event.itemId]={stage:'working',streak:0,last:null,remembered:0,forgotten:0,updatedAt:0}
    if (event.action==='recall') {
      item.streak=event.remembered?Math.min(5,item.streak+1):0
      item.last=event.remembered?'remembered':'forgotten'
      item[event.remembered?'remembered':'forgotten']++
      if (!event.remembered || item.stage==='new') item.stage='working'
      if (event.autoArchive && event.remembered && item.streak===5) item.stage='archived'
    } else if (event.action==='stage' && event.stage==='archived' && item.stage!=='archived' && item.streak<5) {
      accepted=false
    } else item.stage=event.stage
    if (accepted) item.updatedAt=event.at
    progress.recent.push({id:event.id,group:event.group,itemId:event.itemId,action:event.action,
      at:event.at,accepted,...(event.action==='recall'?{remembered:event.remembered}:{stage:event.stage})})
    progress.recent=progress.recent.slice(-100)
  }
  progress.applied[event.id]=true
  return accepted
}

export function projectProgress(base,events) {
  const progress=copy(base)
  for (const event of events) applyEvent(progress,event)
  return progress
}

export function legacyEvents(legacy,makeEvent) {
  if (!legacy) return []
  if (legacy.version!==1) throw Error('Неверная версия прежних отметок')
  const events=[]
  for (const group of groups) {
    for (const [itemId,stage] of Object.entries(legacy[group] || {})) {
      if (!stages.includes(stage)) throw Error('Повреждены прежние отметки')
      const recall=legacy.recall?.[group]?.[itemId] || {streak:0,last:null}
      events.push(validateEvent(makeEvent({group,itemId,action:'seed',stage,streak:recall.streak,last:recall.last})))
    }
  }
  return events
}
