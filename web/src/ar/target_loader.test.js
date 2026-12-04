import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createTargetLoader,targetPath,validateManifest} from './target_loader.js';

const bytes=readFileSync(new URL('../../public/targets/targets.mind',import.meta.url));
const manifest=JSON.parse(readFileSync(new URL('../../public/targets/targets.manifest.json',import.meta.url),'utf8'));
const response=url=>url.endsWith('.mind')?new Response(bytes):Response.json(manifest);

test('rutas de localhost, GitHub Pages y base relativa',()=>{
  assert.equal(targetPath('/','targets.mind'),'/targets/targets.mind');
  assert.equal(targetPath('/GameJourneyFC/','targets.mind'),'/GameJourneyFC/targets/targets.mind');
  assert.equal(targetPath('./','targets.mind'),'./targets/targets.mind');
});
test('carga el .mind real, valida su hash y reutiliza la descarga',async()=>{
  const requests=[];const abort=new AbortController();
  const loader=createTargetLoader({base:'/GameJourneyFC/',fetchResource:async(url,options)=>{
    requests.push(url);assert.equal(options.signal,abort.signal);return response(url);
  }});
  const [a,b]=await Promise.all([loader.load(abort.signal),loader.load(abort.signal)]);
  assert.equal(a,b);assert.equal(await loader.load(),a);
  assert.deepEqual(requests,['/GameJourneyFC/targets/targets.mind','/GameJourneyFC/targets/targets.manifest.json']);
  assert.equal(a.size,manifest.bytes);
});
test('cancela durante la descarga y permite reintentar sin caché incompleta',async()=>{
  const abort=new AbortController();let calls=0;
  const loader=createTargetLoader({fetchResource:(url,{signal})=>{
    if(++calls===1)return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
    return Promise.resolve(response(url));
  }});
  const first=loader.load(abort.signal);abort.abort();await assert.rejects(first,{name:'AbortError'});
  assert.equal((await loader.load()).size,bytes.length);assert.equal(calls,3);
});
test('cancelar un solicitante secundario no aborta la descarga del primero',async()=>{
  let release;let calls=0;const owner=new AbortController(),other=new AbortController();
  const loader=createTargetLoader({fetchResource:async url=>{
    calls++;if(url.endsWith('.mind'))await new Promise(resolve=>{release=resolve;});return response(url);
  }});
  const first=loader.load(owner.signal),second=loader.load(other.signal);
  other.abort();await assert.rejects(second,{name:'AbortError'});release();
  assert.equal((await first).size,bytes.length);assert.equal(calls,2);
});
test('un solicitante activo reintenta si el propietario de la descarga se cancela',async()=>{
  const owner=new AbortController(),other=new AbortController();let calls=0;
  const loader=createTargetLoader({fetchResource:(url,{signal})=>{
    if(++calls===1)return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
    return Promise.resolve(response(url));
  }});
  const first=loader.load(owner.signal),second=loader.load(other.signal);
  owner.abort();await assert.rejects(first,{name:'AbortError'});
  assert.equal((await second).size,bytes.length);assert.equal(calls,3);
});
test('rechaza fotografías invertidas o un manifiesto sin características',()=>{
  const reverse=structuredClone(manifest);reverse.targets.reverse();assert.throws(()=>validateManifest(reverse),/orden esperado/);
  const empty=structuredClone(manifest);empty.targets[0].trackingPoints=[0,0];assert.throws(()=>validateManifest(empty),/manifiesto/);
});
test('un hash incorrecto se rechaza sin activar compilación automática',async()=>{
  const loader=createTargetLoader({fetchResource:async url=>url.endsWith('.mind')?new Response(new Uint8Array(bytes.length)):response(url)});
  await assert.rejects(loader.load(),/no coincide con su manifiesto/);
});
test('archivo ausente o HTML producen mensajes comprensibles',async()=>{
  const missing=createTargetLoader({fetchResource:async()=>new Response('',{status:404})});
  await assert.rejects(missing.load(),/HTTP 404/);
  const html=createTargetLoader({fetchResource:async()=>new Response('<html/>',{headers:{'content-type':'text/html'}})});
  await assert.rejects(html.load(),/devolvió HTML/);
});
