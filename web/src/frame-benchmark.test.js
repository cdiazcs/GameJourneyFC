import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeFrameTimes, createFrameBenchmark} from './frame-benchmark.js';

test('rendimiento: FPS usa tiempo total, no promedio de FPS instantáneos', () => {
    const r = summarizeFrameTimes([10, 30]);
    assert.equal(r.fps, 50);
    assert.equal(r.meanMs, 20);
    assert.equal(r.frames, 2);
    assert.equal(r.seconds, 0.04);
});
test('rendimiento: p95 por rango más próximo, incluyendo fotogramas lentos', () => {
    const r = summarizeFrameTimes([...Array(19).fill(16), 100]);
    assert.equal(r.p95Ms, 16);
    assert.equal(r.maxMs, 100);
    assert.equal(summarizeFrameTimes([]), null);
    assert.equal(summarizeFrameTimes([0, 10]), null);
});
test('rendimiento: no recorta intervalos largos y termina al alcanzar la duración', () => {
    const b = createFrameBenchmark(100);
    assert.equal(b.sample(0), null);
    b.start();
    assert.equal(b.sample(50), null);
    assert.equal(b.sample(60), null);
    const r = b.sample(160);
    assert.equal(r.frames, 2);
    assert.equal(r.maxMs, 100);
    assert.equal(b.active, false);
});
test('rendimiento: cancelar y reiniciar no mezcla mediciones', () => {
    const b = createFrameBenchmark(20);
    b.start(); b.sample(0); b.sample(5); b.cancel();
    assert.equal(b.sample(50), null);
    b.start(); b.sample(100);
    assert.equal(b.sample(100), null);
    assert.equal(b.sample(110), null);
    assert.equal(b.sample(120).fps, 100);
});
