import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_AMBIENT, readGraphicsSettings} from './graphics-settings.js';

test('diagnóstico gráfico: valores por defecto', () => {
    assert.deepEqual(readGraphicsSettings(), {ambient: DEFAULT_AMBIENT, shadowsEnabled: true});
});

test('diagnóstico gráfico: comparación con la iluminación anterior y sin sombras', () => {
    assert.deepEqual(readGraphicsSettings('?ambient=0.28&shadows=0'), {ambient: 0.28, shadowsEnabled: false});
    assert.equal(readGraphicsSettings('?shadows=1').shadowsEnabled, true);
});

test('diagnóstico gráfico: cero válido y límites de intensidad', () => {
    assert.equal(readGraphicsSettings('?ambient=0').ambient, 0);
    assert.equal(readGraphicsSettings('?ambient=-2').ambient, 0);
    assert.equal(readGraphicsSettings('?ambient=2').ambient, 1);
});

test('diagnóstico gráfico: parámetros inválidos no producen NaN', () => {
    for (const value of ['', 'abc', 'Infinity', 'NaN', '%20']) {
        assert.equal(readGraphicsSettings('?ambient=' + value).ambient, DEFAULT_AMBIENT);
    }
});
