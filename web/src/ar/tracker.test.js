import {test} from 'node:test';
import assert from 'node:assert/strict';
import {targetFiles,targetUrl,resolveTargets} from './tracker.js';
test('el orden de targets permanece fachada, salón R',()=>{
  assert.deepEqual(targetFiles,['fachada.jpg','salon_r.jpg']);assert.match(targetUrl(targetFiles[0]),/targets\/fachada\.jpg$/);
});
test('rechaza archivo vacío y acepta un Blob suministrado',async()=>{
  await assert.rejects(resolveTargets(new Blob()),/vacío/);
  const blob=new Blob(['provided']);assert.equal(await resolveTargets(blob),blob);
});
test('la descarga recibe la señal de cancelación y reporta HTTP incorrecto',async t=>{
  const abort=new AbortController();
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(options.signal,abort.signal);return new Response('error',{status:503});
  });
  await assert.rejects(resolveTargets(null,()=>{},abort.signal),/HTTP 503/);
  abort.abort();await assert.rejects(resolveTargets(null,()=>{},abort.signal),{name:'AbortError'});
});
