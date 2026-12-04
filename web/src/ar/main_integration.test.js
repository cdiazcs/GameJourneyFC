import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startMainHarness,flush} from './main_harness.js';

test('main real: V, botón AR, permisos, reconocimiento y retorno a la misma pose',async()=>{
  const h=await startMainHarness();assert.equal(h.probe.state().cameraMode,3);assert.equal(h.ui.available,false);
  assert.equal(h.calls.requests,0);assert.equal(h.frames.size,1);
  h.key('KeyV');h.step();assert.equal(h.ui.available,true);assert.equal(h.probe.state().cameraMode,1);
  h.key('KeyW');h.step();h.pointer('pointerdown',{pointerId:7});h.pointer('pointermove',{movementX:4,movementY:3});h.step();
  h.probe.player.vy=.8;const saved=h.pose(),renders=h.calls.render,moves=h.calls.move;
  const background={minimap:h.calls.minimap,npcs:h.calls.npcs,animate:h.calls.animate};
  h.doc.pointerLockElement=h.doc.body.children[0];h.ui.actions.activate();await flush();
  assert.equal(h.ui.opened,true);assert.equal(h.frames.size,0);assert.equal(h.probe.state().arSuspended,true);
  assert.equal(h.probe.state().keys.length,0);assert.equal(h.calls.pointerUnlock,1);
  assert.equal(h.doc.body.children[0].captured.size,0);assert.equal(h.calls.requests,1);
  assert.equal(h.sessionOptions.pixelRatioCap,1.25);assert.equal(h.sessionOptions.antialias,false);
  h.key('KeyW');h.pointer('pointerdown',{pointerId:9});h.pointer('pointermove',{movementX:100,movementY:100});
  assert.equal(h.step(),false);assert.deepEqual(h.pose(),saved);assert.equal(h.calls.render,renders);assert.equal(h.calls.move,moves);
  assert.deepEqual({minimap:h.calls.minimap,npcs:h.calls.npcs,animate:h.calls.animate},background);
  h.grant();await flush();h.recognize('Fachada',true);assert.equal(h.ui.status.phase,'facade-recognized');
  h.recognize('Fachada',false);assert.equal(h.ui.status.phase,'tracking-lost');
  h.recognize('Salón R',true);assert.equal(h.ui.status.phase,'room-recognized');
  h.probe.clock.pending=120;h.key('Escape');await flush();
  assert.equal(h.ui.opened,false);assert.equal(h.calls.tracksStopped,1);assert.equal(h.frames.size,1);
  assert.deepEqual(h.pose(),saved);assert.equal(h.probe.clock.pending,1/60);
  h.step();assert.equal(h.frames.size,1);h.key('KeyV');assert.equal(h.ui.available,false);assert.equal(h.probe.state().cameraMode,3);
  await h.integration.dispose();
});
test('main real: F repetida, cancelación de permisos y cambio V no duplican sesiones ni RAF',async()=>{
  const h=await startMainHarness();h.key('KeyV');h.step();const saved=h.pose();
  h.key('KeyF');h.key('KeyF',{repeat:true});await flush();assert.equal(h.calls.requests,1);assert.equal(h.frames.size,0);
  h.key('KeyV');await flush();assert.equal(h.probe.state().cameraMode,3);assert.equal(h.ui.available,false);
  assert.equal(h.frames.size,1);h.grant(0);await flush();assert.equal(h.calls.tracksStopped,1);
  assert.deepEqual(h.pose(),saved);h.step();assert.equal(h.frames.size,1);await h.integration.dispose();
});
test('main real: error de cámara, reintento y cierres consecutivos restauran una sola cadena RAF',async()=>{
  const h=await startMainHarness();h.key('KeyV');h.step();h.key('KeyF');await flush();h.reject();await flush();
  assert.equal(h.ui.status.phase,'camera-error');assert.equal(h.ui.retry,true);assert.equal(h.frames.size,0);
  h.ui.actions.retry();await flush();assert.equal(h.calls.requests,2);h.grant();await flush();
  h.ui.actions.close();h.ui.actions.close();await flush();assert.equal(h.frames.size,1);
  for(let i=0;i<3;i++){
    h.key('KeyF');await flush();h.grant();await flush();h.key('Escape');await flush();
    assert.equal(h.frames.size,1);h.step();assert.equal(h.frames.size,1);
  }
  assert.equal(h.calls.tracksStopped,4);await h.integration.dispose();
});
test('main real: mantiene el juego suspendido hasta que termina la limpieza AR',async()=>{
  const h=await startMainHarness({delayCleanup:true});h.key('KeyV');h.step();h.key('KeyF');await flush();h.grant();await flush();
  h.key('Escape');await flush();assert.equal(h.calls.tracksStopped,1);assert.equal(h.frames.size,0);
  h.key('KeyF');assert.equal(h.calls.requests,1);h.cleanup[0]();await flush();assert.equal(h.frames.size,1);
  await h.integration.dispose();
});
