// Service Worker unit test. The files are real; the network and Cache Storage are simulated.
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const scope='https://example.invalid/personal/go/',listeners={},stores=new Map();
const self={registration:{scope},addEventListener:(k,f)=>listeners[k]=f,skipWaiting(){},clients:{claim(){}}};
const caches={
  async keys(){return [...stores.keys()]},
  async delete(k){return stores.delete(k)},
  async open(k){
    if(!stores.has(k))stores.set(k,new Map());
    const store=stores.get(k);
    return {
      match:async url=>store.get(url),
      async addAll(reqs){
        for(const {url} of reqs){
          assert(url.startsWith(scope));
          const name=url.slice(scope.length)||'index.html';
          const body=await readFile(new URL('../'+name,import.meta.url));
          store.set(url,body);
        }
      }
    };
  }
};
stores.set('unrelated-cache',new Map());
stores.set('baekho-baduk-offline-v1.1.0',new Map([[scope,'old']]));
runInNewContext(await readFile(new URL('../sw.js',import.meta.url),'utf8'),{
  self,caches,URL,Request,fetch:()=>{throw Error('Unexpected network access');}
});
for(const phase of ['install','activate']){
  let task;listeners[phase]({waitUntil:p=>task=p});await task;
}
assert(stores.has('unrelated-cache'));assert(!stores.has('baekho-baduk-offline-v1.1.0'));
let checked=0;
for(const file of ['','index.html','manifest.webmanifest','style.css','app.mjs','go-core.mjs','ai.mjs',
  'ai-worker.mjs','expert.mjs','levels.mjs','assets/icon-192.png','assets/icon-512.png','assets/tiger.webp']){
  let result;
  listeners.fetch({request:new Request(scope+file),respondWith:p=>result=p});
  const contents=await result;
  assert(contents?.length>20,file);
  assert.deepEqual(contents,await readFile(new URL('../'+(file||'index.html'),import.meta.url)));
  checked++;
}
console.log('Offline cache mock: old version removed, unrelated cache retained,',checked,'resources returned offline');
