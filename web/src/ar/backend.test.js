import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ensureTrackingBackend} from './backend.js';

function fixture(initial='webgl'){
  let active=initial;
  const calls=[],backend={texData:new Map(),makeTensorInfo(){},getTexture(){},compileAndRun(){},gpgpu:{uploadPixelDataToTexture(){}}};
  const tf={async ready(){calls.push('ready');},getBackend:()=>active,backend:()=>backend,
    async setBackend(name){calls.push(name);active=name;return true;}};
  return {tf,calls,backend};
}
test('conserva el backend WebGL de la instancia de MindAR',async()=>{
  const f=fixture();assert.equal(await ensureTrackingBackend(f.tf),f.backend);assert.deepEqual(f.calls,['ready']);
});
test('CPU se cambia a WebGL antes de construir InputLoader',async()=>{
  const f=fixture('cpu');await ensureTrackingBackend(f.tf);
  assert.equal(f.tf.getBackend(),'webgl');assert.deepEqual(f.calls,['ready','webgl','ready']);
});
test('backend sin texData falla explícitamente, antes del acceso get de MindAR',async()=>{
  const f=fixture();delete f.backend.texData;
  await assert.rejects(ensureTrackingBackend(f.tf),error=>error.name==='ARWebGLError'&&/contrato WebGL/.test(error.cause.message));
});
test('WebGL no disponible conserva el error original y permite reintentar',async()=>{
  const f=fixture('cpu'),original=new Error('GPU unavailable'),set=f.tf.setBackend;
  f.tf.setBackend=async()=>{throw original;};
  await assert.rejects(ensureTrackingBackend(f.tf),error=>error.name==='ARWebGLError'&&error.cause===original);
  f.tf.setBackend=set;await ensureTrackingBackend(f.tf);assert.equal(f.tf.getBackend(),'webgl');
});
test('rechazo de selección no permite continuar con CPU',async()=>{
  const f=fixture('cpu');f.tf.setBackend=async()=>false;
  await assert.rejects(ensureTrackingBackend(f.tf),{name:'ARWebGLError'});
});
test('cancelación durante ready conserva AbortError sin iniciar el backend',async()=>{
  const f=fixture('cpu'),abort=new AbortController();
  f.tf.ready=async()=>{abort.abort();};
  await assert.rejects(ensureTrackingBackend(f.tf,abort.signal),{name:'AbortError'});assert.deepEqual(f.calls,[]);
});
test('TensorFlow ausente produce diagnóstico de dependencia con causa',async()=>{
  await assert.rejects(ensureTrackingBackend(undefined),error=>/WebGL/.test(error.message)&&/TensorFlow/.test(error.cause.message));
});
