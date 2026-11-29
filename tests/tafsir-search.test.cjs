const {test} = require('node:test');
const assert = require('node:assert/strict');
const {SearchClient} = require('../allimquran/public/js/tafsir-search.js');
const context = token => ({enabled:true,authenticated:true,csrf_token:token});
const result = {status:'ok',results:[{verse_ref:'13:28'}]};
const response = (data,ok=true) => ({ok,json:async()=>({message:data})});

test('search sends only query and language to the same-origin API with CSRF', async () => {
  const calls=[];const queue=[context('token'),result,context('token')];
  const client=new SearchClient(async(url,options)=>{calls.push({url,options});return response(queue.shift());});
  assert.deepEqual(await client.search('Где говорится о спокойствии сердца?','ru'),result);
  assert.equal(calls.length,3);
  assert.equal(calls[1].url,'/api/method/allimquran.tafsir_api.search');
  assert.equal(calls[1].options.credentials,'same-origin');
  assert.equal(calls[1].options.headers['X-Frappe-CSRF-Token'],'token');
  assert.deepEqual(Object.keys(JSON.parse(calls[1].options.body)),['query','language']);
  assert.equal(calls.some(c=>c.url.includes('openai')),false);
});
test('disabled or anonymous configuration never submits a paid search', async () => {
  for(const state of [{enabled:false,authenticated:true},{enabled:true,authenticated:false}]){
    let calls=0;const client=new SearchClient(async()=>{calls++;return response(state);});
    await assert.rejects(client.search('запрос','ru'),err=>['not_configured','session_required'].includes(err.code));
    assert.equal(calls,1);
  }
});
test('a changed session cannot receive the old session result', async () => {
  const queue=[context('old'),result,context('new')];
  const client=new SearchClient(async()=>response(queue.shift()));
  await assert.rejects(client.search('запрос','ru'),err=>err.code==='session_required');
});
test('cancelling an obsolete search cannot overwrite newer results', async () => {
  let resolve;let calls=0;
  const client=new SearchClient(async()=>{calls++;if(calls===2)return new Promise(r=>{resolve=r;});return response(context('token'));});
  const pending=client.search('первый вопрос','ru');
  await new Promise(r=>setImmediate(r));client.cancel();resolve(response(result));
  assert.equal(await pending,null);
});
test('provider failure remains an error and the next attempt can succeed', async () => {
  const queue=[context('token'),{error:{code:'provider_busy'}},context('token'),result,context('token')];
  const client=new SearchClient(async()=>response(queue.shift()));
  await assert.rejects(client.search('запрос','ru'),err=>err.code==='provider_busy');
  assert.deepEqual(await client.search('ещё запрос','ru'),result);
});
