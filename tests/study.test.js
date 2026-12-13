import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm'
import { reactive, ref } from 'vue'
import { randomUUID } from 'node:crypto'

const catalogs = {words:[
  {id:'word',initialStage:'working'},
  {id:'legacy',initialStage:'working'}
],patterns:[{id:'pattern',initialStage:'working'}]}

async function load(path, storage) {
  const context = createContext({localStorage:storage,window:{addEventListener(){}},document:{addEventListener(){}},navigator:{},crypto:{randomUUID},URL,atob,setTimeout,clearTimeout})
  const cache=new Map()
  function synthetic(values) {return new SyntheticModule(Object.keys(values),function(){for(const [key,value] of Object.entries(values))this.setExport(key,value)},{context})}
  async function source(url) {
    if(cache.has(url.href))return cache.get(url.href)
    const content=await readFile(url,'utf8')
    const module=url.pathname.endsWith('.json')?synthetic({default:JSON.parse(content)}):new SourceTextModule(content,{context,identifier:url.href})
    cache.set(url.href,module)
    await module.link((specifier,parent)=>specifier==='vue'?synthetic({reactive,ref}):specifier==='./data.js'?synthetic({catalogs}):source(new URL(specifier,parent.identifier)))
    return module
  }
  const module=await source(new URL('../src/'+path,import.meta.url))
  await module.evaluate()
  return module.namespace
}
function storage() {
  return {
    values:new Map([['english-notebook.word-status.v1',JSON.stringify({version:1,words:{legacy:'archived'}})]]),fail:false,
    getItem(key){return this.values.get(key)||null},
    setItem(key,value){if(this.fail) throw Error('Storage unavailable');this.values.set(key,value)}
  }
}

test('shared recall: list and swipe contribute to one streak; only swipe auto-archives',async()=>{
  const saved=storage()
  const api=await load('studyProgress.js',saved)
  const item=catalogs.words[0]
  assert.equal(api.itemStage('words',catalogs.words[1]),'archived')
  assert.equal(api.setItemStage('words',item,'archived'),false)
  for(let i=0;i<2;i++) assert.equal(api.recordRecall('words',item,true),true)
  for(let i=0;i<3;i++) assert.equal(api.recordRecall('words',item,true,{autoArchive:true}),true)
  assert.equal(api.recallResult('words',item).streak,5)
  assert.equal(api.itemStage('words',item),'archived')
  const reloaded=await load('studyProgress.js',saved)
  assert.equal(reloaded.itemStage('words',item),'archived')
  assert.equal(reloaded.recallResult('words',item).streak,5)
  reloaded.recordRecall('words',item,false,{autoArchive:true})
  assert.equal(reloaded.itemStage('words',item),'working')
  assert.equal(reloaded.recallResult('words',item).streak,0)
  assert.equal(reloaded.itemStage('words',catalogs.words[1]),'archived')
  const pattern=catalogs.patterns[0]
  for(let i=0;i<5;i++) reloaded.recordRecall('patterns',pattern,true)
  assert.equal(reloaded.itemStage('patterns',pattern),'working')
  assert.equal(reloaded.setItemStage('patterns',pattern,'archived'),true)
})

test('failed write preserves both streak and stage on the fifth swipe',async()=>{
  const saved=storage()
  const api=await load('studyProgress.js',saved)
  const item=catalogs.words[0]
  for(let i=0;i<4;i++) api.recordRecall('words',item,true,{autoArchive:true})
  saved.fail=true
  assert.equal(api.recordRecall('words',item,true,{autoArchive:true}),false)
  assert.equal(api.itemStage('words',item),'working')
  assert.equal(api.recallResult('words',item).streak,4)
  assert.ok(api.progressError.value)
})

test('gesture accepts deliberate horizontal drags, ignores taps, scrolls and audio controls',async()=>{
  const {useSwipe}=await load('composables/useSwipe.js')
  const answers=[]
  let blocked=false
  const swipe=useSwipe(answer=>answers.push(answer),()=>blocked)
  let captured=false
  const surface={
    getBoundingClientRect:()=>({width:300}),
    setPointerCapture:()=>{captured=true},hasPointerCapture:()=>captured,
    releasePointerCapture:()=>{captured=false}
  }
  const event=(x,y=0,control=null)=>({
    pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,
    target:{closest:()=>control},currentTarget:surface
  })
  function drag(x,y=0){swipe.down(event(0));swipe.move(event(x,y));swipe.end(event(x,y))}
  swipe.down(event(0));swipe.end(event(0))
  drag(40)
  drag(100,130)
  assert.equal(answers.length,0)
  drag(100)
  drag(-100)
  assert.deepEqual(answers,[true,false])
  let suppressed=false
  swipe.click({preventDefault(){suppressed=true},stopPropagation(){}})
  assert.equal(suppressed,true)
  swipe.down(event(0));swipe.move(event(100));swipe.cancel(event(100));swipe.end(event(100))
  assert.equal(answers.length,2)
  assert.equal(swipe.offset.value,0)
  blocked=true
  drag(100)
  blocked=false
  swipe.down(event(0,0,{classList:{contains:()=>false}}));swipe.move(event(100));swipe.end(event(100))
  assert.equal(answers.length,2)
})

test('touch capture transfer from a child keeps the card gesture active',async()=>{
  const {useSwipe}=await load('composables/useSwipe.js')
  const answers=[]
  const swipe=useSwipe(value=>answers.push(value))
  let captured=false
  const card={getBoundingClientRect:()=>({width:300}),setPointerCapture(){captured=true},hasPointerCapture:()=>captured,releasePointerCapture(){captured=false}}
  const child={closest:()=>null}
  const event=x=>({pointerId:2,isPrimary:true,button:0,clientX:x,clientY:0,target:child,currentTarget:card})
  swipe.down(event(0))
  swipe.move(event(25))
  swipe.lostCapture(event(25))
  assert.equal(swipe.dragging.value,true)
  swipe.move(event(100))
  swipe.end(event(100))
  assert.deepEqual(answers,[true])
  swipe.down(event(0))
  swipe.move(event(25))
  swipe.lostCapture({...event(25),target:card})
  swipe.end(event(100))
  assert.deepEqual(answers,[true])
  assert.equal(swipe.offset.value,0)
})
