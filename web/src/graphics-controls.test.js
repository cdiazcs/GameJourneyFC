import test from 'node:test';
import assert from 'node:assert/strict';
import {effectiveComponents, isTransparentPass, resetGraphicsControls} from './graphics-controls.js';

test('los factores de luz no cambian los interruptores binarios del motor', () => {
    const components = [1, 0, 1];
    assert.deepEqual(effectiveComponents(components, {diffuse: 2, specular: 0.5}), [1, 0, 0.5]);
    assert.deepEqual(components, [1, 0, 1]);
});

test('los tres interruptores apagados anulan todos los pesos', () => {
    assert.deepEqual(effectiveComponents([0, 0, 0], {diffuse: 2, specular: 2}), [0, 0, 0]);
});

test('los cristales conservan transparencia en Phong y mallas, no en modos técnicos', () => {
    for (const mode of [0, 1]) assert.equal(isTransparentPass(0.45, mode), true);
    for (const mode of [2, 3]) assert.equal(isTransparentPass(0.45, mode), false);
    for (const mode of [0, 1, 2, 3]) assert.equal(isTransparentPass(1, mode), false);
});

test('restablecer recupera parámetros e interruptores sin sustituir sus referencias', () => {
    const settings = {ambient: 0, diffuse: 0.5, specular: 2, shadowsEnabled: false};
    const components = [0, 1, 0];
    resetGraphicsControls(settings, components);
    assert.deepEqual(settings, {ambient: 0.45, diffuse: 1, specular: 1, shadowsEnabled: true});
    assert.deepEqual(components, [1, 1, 1]);
});
