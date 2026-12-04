import {test} from 'node:test';
import assert from 'node:assert/strict';
import {warmupTracker} from './warmup.js';

test('calentamiento usa un scope síncrono sin cambiar el backend ni el controlador',()=>{
  const video={},events=[];let scoped=false;
  const tf={tidy(run){scoped=true;events.push('begin');const result=run();events.push('end');scoped=false;return result;}};
  const controller={dummyRun(input){assert.equal(input,video);assert.equal(scoped,true);events.push('warmup');return 42;}};
  assert.equal(warmupTracker(tf,controller,video),42);assert.deepEqual(events,['begin','warmup','end']);
});
test('el scope propaga el error original del calentamiento',()=>{
  const original=new Error('GPU warmup failed');
  assert.throws(()=>warmupTracker({tidy:fn=>fn()},{dummyRun(){throw original;}},{}),error=>error===original);
});
