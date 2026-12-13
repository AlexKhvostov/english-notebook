import { readFile, writeFile } from 'node:fs/promises'
import { createFirebaseTransport } from '../src/firebaseProgress.js'
import assert from 'node:assert/strict'

const directory=new URL('../../.local/',import.meta.url)
const results=[]
for (const learner of ['alex','yana']) {
  const connection=JSON.parse(await readFile(new URL(`firebase-english-notebook-${learner}.json`,directory),'utf8'))
  let ownerToken
  const fetcher=async(url,options)=>{
    const response=await fetch(url,options)
    if(url.includes('securetoken') && response.ok) ownerToken=(await response.clone().json()).id_token
    return response
  }
  const transport=createFirebaseTransport({connection,fetcher,path:'verification'})
  const prefix=crypto.randomUUID()
  const seed={id:prefix,at:Date.now(),group:'words',itemId:'probe',action:'seed',stage:'working',streak:0,last:null}
  const first=await transport.exchange([seed])
  assert.equal(first.applied[prefix],true)
  const events=Array.from({length:5},(_,index)=>({id:`${prefix}-${index}`,at:Date.now(),group:'words',itemId:'probe-'+prefix,action:'recall',remembered:true,autoArchive:true}))
  const saved=await transport.exchange(events)
  assert.equal(saved.items.words['probe-'+prefix].stage,'archived')
  const retry=await transport.exchange(events)
  assert.equal(retry.items.words['probe-'+prefix].remembered,5)
  assert.equal(retry.revision,saved.revision)
  const publicRead=await fetch(connection.databaseURL+'/progress.json')
  assert.equal(publicRead.status,200)
  const unauthorized=await fetch(connection.databaseURL+'/verification.json',{method:'PUT',body:'{"probe":true}'})
  assert.ok([401,403].includes(unauthorized.status))
  const guest=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+connection.apiKey,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"returnSecureToken":true}'})
  assert.equal(guest.status,200)
  const guestAuth=await guest.json()
  const forbidden=await fetch(connection.databaseURL+'/verification.json?auth='+encodeURIComponent(guestAuth.idToken),{method:'PUT',body:'{"probe":true}'})
  assert.ok([401,403].includes(forbidden.status))
  results.push({learner,projectId:connection.projectId,ownerWrite:true,publicProgressRead:true,anonymousWriteDenied:true,otherUserWriteDenied:true,autoArchive:true,retryNoDuplicate:true,checkedAt:new Date().toISOString()})
}
await writeFile(new URL('firebase-verification.json',directory),JSON.stringify(results,null,2)+'\n')
console.log(JSON.stringify(results))
