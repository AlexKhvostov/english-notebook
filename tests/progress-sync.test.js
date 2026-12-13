import test from 'node:test'
import assert from 'node:assert/strict'
import { createProgressStore } from '../src/progressStore.js'
import { emptyProgress, projectProgress } from '../src/progressModel.js'
import { createFirebaseTransport } from '../src/firebaseProgress.js'

const catalogs={words:[{id:'known',initialStage:'working'},{id:'old',initialStage:'working'}],patterns:[]}
function fixture() {
  const values=new Map([['english-notebook.word-status.v1',JSON.stringify({version:1,words:{old:'archived',known:'working'}})]])
  const storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)}
  let sequence=0
  const options={storage,catalogs,now:()=>1700000000000,uuid:()=>`event-${++sequence}`}
  return {options,storage,store:createProgressStore(options)}
}
test('migration and offline replay preserve an existing server archive and survive reload',()=>{
  const {store,options}=fixture()
  store.initialize()
  const server=emptyProgress()
  server.items.words.known={stage:'archived',streak:5,last:'remembered',remembered:9,forgotten:1,updatedAt:123}
  const initial=store.read()
  const sent=projectProgress(server,initial.pending)
  sent.revision=1
  store.acknowledge(sent,initial.pending.map(event=>event.id),'book')
  assert.equal(store.project(store.read()).items.words.known.stage,'archived')
  assert.equal(store.project(store.read()).items.words.old.stage,'archived')
  store.record({group:'words',itemId:'known',action:'recall',remembered:false,autoArchive:true},{version:1,index:2,ids:['known','old']})
  const reload=createProgressStore(options)
  assert.equal(reload.project(reload.read()).items.words.known.streak,0)
  assert.equal(reload.read().session.index,2)
  const pending=reload.read().pending
  const remote=projectProgress(sent,pending)
  const retry=projectProgress(remote,pending)
  assert.equal(retry.items.words.known.forgotten,2)
  assert.equal(retry.recent.length,remote.recent.length)
  reload.acknowledge(remote,pending.map(event=>event.id),'book')
  assert.equal(reload.read().pending.length,0)
})
test('reply acknowledgement keeps newer local actions and catalog additions never reset archives',()=>{
  const {store,options}=fixture()
  store.initialize()
  const initial=store.read()
  store.record({group:'words',itemId:'known',action:'recall',remembered:true,autoArchive:false})
  store.acknowledge(projectProgress(emptyProgress(),initial.pending),initial.pending.map(event=>event.id),'book')
  assert.equal(store.read().pending.length,1)
  assert.equal(store.project(store.read()).items.words.known.streak,1)
  const updated=createProgressStore({...options,catalogs:{...catalogs,words:[...catalogs.words,{id:'added',initialStage:'new'}]}})
  updated.initialize()
  assert.equal(updated.project(updated.read()).items.words.old.stage,'archived')
  assert.equal(updated.project(updated.read()).items.words.added.stage,'new')
})
test('first connection from another old browser can preserve its archive over untouched defaults',()=>{
  const base=emptyProgress()
  const seed={id:'desktop',at:1,group:'words',itemId:'known',action:'seed',stage:'working',streak:0,last:null}
  let remote=projectProgress(base,[seed])
  remote=projectProgress(remote,[{...seed,id:'phone',stage:'archived',streak:4,last:'remembered'}])
  assert.equal(remote.items.words.known.stage,'archived')
  assert.equal(remote.items.words.known.streak,4)
  remote=projectProgress(remote,[{id:'forgot',at:2,group:'words',itemId:'known',action:'recall',remembered:false,autoArchive:true}])
  remote=projectProgress(remote,[{...seed,id:'late-import',stage:'archived',streak:5,last:'remembered'}])
  assert.equal(remote.items.words.known.stage,'working')
  assert.equal(remote.items.words.known.streak,0)
})
test('Firebase conflict retries use the latest version; lost response does not double count',async()=>{
  let remote=emptyProgress()
  let conflict=true
  let puts=0
  const action={id:'attempt',at:1,group:'words',itemId:'known',action:'recall',remembered:true,autoArchive:true}
  const fetcher=async(url,options={})=>{
    if(url.includes('securetoken'))return Response.json({user_id:'owner',id_token:'test',expires_in:3600})
    if(options.method==='PUT'){
      puts++
      if(conflict){conflict=false;return new Response('',{status:412})}
      remote=JSON.parse(options.body);remote.updatedAt=1
      return Response.json(remote)
    }
    return Response.json(remote,{headers:{etag:'"version"'}})
  }
  const transport=createFirebaseTransport({connection:{apiKey:'test',refreshToken:'test',uid:'owner',databaseURL:'https://test.firebaseio.com'},fetcher,now:()=>1})
  await transport.exchange([action])
  assert.equal(puts,2)
  await transport.exchange([action])
  assert.equal(puts,2)
  assert.equal(remote.items.words.known.remembered,1)
})
