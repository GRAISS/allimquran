const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'allimquran/website_content/pages/learn/javascript.js'), 'utf8');
const dataRoot = path.join(root, 'allimquran/public/data/adwa-bayan');
const book = surah => JSON.parse(fs.readFileSync(path.join(dataRoot, `${surah}.json`)));
const settle = () => new Promise(resolve => setImmediate(resolve));
function fn(name) {
  const start = source.indexOf('  function ' + name + '(');
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf('\n  function ', start + 10));
}
function env() {
  const ids = ['view-tafsir','tafsir-original-text','tafsir-original-status','tafsir-original-scope','tafsir-original-pages','tafsir-original-prev','tafsir-original-next','tafsir-original-retry','tafsir-original-range','tafsir-original-author','tafsir-original-link','tafsir-original-read-surah','tafsir-original-version'];
  const element = () => ({children:[],handlers:{},attrs:{},classList:{contains:() => true},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;},replaceChildren(){this.children=[];},appendChild(child){this.children.push(child);}});
  const nodes = Object.fromEntries(ids.map(id => [id, element()]));
  const timers = new Map(); let nextTimer = 0;
  const calls = [];
  const c = {
    document:{getElementById:id => nodes[id],createElement:element}, AbortController,
    window:{setTimeout:f=>{timers.set(++nextTimer,f);return nextTimer;},clearTimeout:id=>timers.delete(id),fetch:(url,options)=>new Promise((resolve,reject)=>{calls.push({url,options,resolve,reject});options.signal.addEventListener('abort',()=>reject(new Error('aborted')));})},
    tafsirReader:{scope:'ayah',start:0,selection:'',key:'',request:0,controller:null,cache:{},bound:false}, state:{language:'ru'},
    currentSurah:{id:2},currentVerse:{ayah:3},
    t:key=>key,getTafsirAttribution:surah=>({label:surah.id>=59?'completion':'original'})
  };
  vm.createContext(c);
  for (const name of ['validateTafsirOriginal','selectTafsirOriginalPages','setTafsirOriginalStatus','showTafsirOriginal','renderTafsirOriginal']) vm.runInContext(fn(name),c);
  const respond = (call,surah) => call.resolve({ok:true,json:async()=>book(surah)});
  return {c,nodes,timers,calls,respond};
}
test('all source pages and 114 surahs match the credited manifest', () => {
  const manifest=JSON.parse(fs.readFileSync(path.join(dataRoot,'manifest.json')));
  assert.equal(Object.keys(manifest.surahs).length,114);
  assert.equal(manifest.source,'https://quranpedia.net/book/308');
  assert.ok(manifest.license.en.includes('Republishing'));
  const {c}=env();const pages=new Set();let anchors=0;
  for(let surah=1;surah<=114;surah++){
    const raw=fs.readFileSync(path.join(dataRoot,`${surah}.json`));const data=JSON.parse(raw);
    assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),manifest.surahs[surah].sha256);
    c.validateTafsirOriginal(data,surah);anchors+=data.entries.length;
    assert.deepEqual(data.entries.map(e=>e.ayah),manifest.surahs[surah].anchors);
    let count=0;
    for(const entry of data.entries)for(const page of entry.pages){const key=`${page.part}:${page.page}`;assert.ok(!pages.has(key),key);pages.add(key);count++;}
    assert.equal(count,manifest.surahs[surah].pages);
  }
  assert.equal(pages.size,4342);assert.equal(anchors,1363);
});
test('missing anchors never borrow a neighbouring verse or another book', async () => {
  const {c,nodes,calls,respond}=env();c.currentVerse={ayah:2};const task=c.renderTafsirOriginal();respond(calls[0],2);await task;
  assert.equal(nodes['tafsir-original-text'].children.length,0);
  assert.equal(c.tafsirReader.status,'tafsirOriginalMissing');
  assert.equal(nodes['tafsir-original-read-surah'].hidden,false);
  nodes['tafsir-original-read-surah'].handlers.click();
  assert.equal(nodes['tafsir-original-text'].children.length,4);
  assert.equal(calls.length,1);
  assert.match(nodes['tafsir-original-link'].href,/surah\/1\/2\/book\/308$/);
});
test('surah pages can all be read and attribution changes for appended material', async () => {
  const {c,nodes,calls,respond}=env();c.currentSurah={id:114};c.currentVerse={ayah:1};c.tafsirReader.scope='surah';
  const task=c.renderTafsirOriginal();respond(calls[0],114);await task;
  assert.equal(nodes['tafsir-original-author'].textContent,'completion');
  const seen=[];
  while(true){
    seen.push(...nodes['tafsir-original-text'].children.map(article=>article.children[1].textContent));
    if(nodes['tafsir-original-next'].disabled)break;
    nodes['tafsir-original-next'].handlers.click();
  }
  assert.deepEqual(seen,book(114).entries.flatMap(e=>e.pages.map(p=>p.text)));
  assert.equal(nodes['tafsir-original-author'].textContent,'tafsirAppendixAuthor');
  assert.equal(calls.length,1);
  c.currentVerse={ayah:6};c.tafsirReader.scope='ayah';c.renderTafsirOriginal();
  assert.equal(c.tafsirReader.status,'tafsirOriginalMissing');
});
test('slow old requests cannot overwrite the newly selected surah', async () => {
  const {c,nodes,calls,respond}=env();const old=c.renderTafsirOriginal();
  c.currentSurah={id:114};c.currentVerse={ayah:1};const fresh=c.renderTafsirOriginal();
  assert.equal(calls[0].options.signal.aborted,true);respond(calls[1],114);await fresh;respond(calls[0],2);await old;
  assert.match(nodes['tafsir-original-text'].children[0].children[0].textContent,/114:1/);
  assert.match(nodes['tafsir-original-status'].textContent,/114:1/);
});
test('timeout and malformed responses are recoverable without leaving stale text', async () => {
  const {c,nodes,calls,timers,respond}=env();const first=c.renderTafsirOriginal();[...timers.values()][0]();await first;
  assert.equal(c.tafsirReader.status,'tafsirOriginalUnavailable');
  nodes['tafsir-original-retry'].handlers.click();calls[1].resolve({ok:true,json:async()=>({...book(2),book:1})});await settle();
  assert.equal(c.tafsirReader.status,'tafsirOriginalUnavailable');assert.equal(nodes['tafsir-original-text'].children.length,0);
  nodes['tafsir-original-retry'].handlers.click();respond(calls[2],2);await settle();
  assert.equal(c.tafsirReader.status,'tafsirOriginalReady');assert.ok(nodes['tafsir-original-text'].children.length>0);
});
test('hidden view loads nothing and Arabic content is inserted as text', async () => {
  const {c,nodes,calls}=env();nodes['view-tafsir'].classList.contains=()=>false;c.renderTafsirOriginal();assert.equal(calls.length,0);
  nodes['view-tafsir'].classList.contains=()=>true;const task=c.renderTafsirOriginal();
  const data=book(2);data.entries[0].pages[0].text='<img src=x onerror=alert(1)> نص';
  calls[0].resolve({ok:true,json:async()=>data});await task;
  const text=nodes['tafsir-original-text'].children[0].children[1];
  assert.equal(text.dir,'rtl');assert.equal(text.lang,'ar');assert.equal(text.innerHTML,undefined);
  assert.equal(text.textContent,'<img src=x onerror=alert(1)> نص');
  c.state.language='ar';c.renderTafsirOriginal();assert.equal(calls.length,1);
});

test('appendix pages carry a neutral authorship label instead of the continuation author', () => {
  const {c,nodes}=env();const data=book(114);c.tafsirReader.scope='surah';
  const pages=c.selectTafsirOriginalPages(data,1,'surah');
  c.tafsirReader.start=pages.findIndex(p=>p.page===195);
  c.showTafsirOriginal(data,1);
  assert.equal(nodes['tafsir-original-author'].textContent,'tafsirAppendixAuthor');
  assert.ok(nodes['tafsir-original-text'].children.some(article=>article.children[0].textContent.includes('tafsirAppendixAuthor')));
});
