import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector2} from 'three';
import {configureTourShadow, readRenderProfile, renderProfileUrl, RENDER_PROFILES} from './render-quality.js';

test('los cuatro perfiles fijan resolución, DPR máximo y antialiasing', () => {
    assert.deepEqual(RENDER_PROFILES.map(({id, shadowSize, maxPixelRatio, antialias}) =>
        [id, shadowSize, maxPixelRatio, antialias]
    ), [
        ['economico', 512, 1, false],
        ['equilibrado', 1024, 1.25, false],
        ['actual', 2048, 1.25, false],
        ['alta', 2048, 1.5, true],
    ]);
    for (const profile of RENDER_PROFILES) {
        assert.equal(readRenderProfile(`?ambient=0.45&quality=${profile.id}`), profile);
    }
});

test('Actual es el perfil predeterminado y el respaldo ante parámetros inválidos', () => {
    for (const search of ['', '?shadows=0', '?quality=', '?quality=desconocido', '?quality=constructor']) {
        assert.equal(readRenderProfile(search).id, 'actual');
    }
});

test('la recarga solo cambia el perfil de la URL y elimina valores repetidos', () => {
    const url = new URL(renderProfileUrl(
        'https://example.test/GameJourneyFC/?ambient=0.55&quality=alta&shadows=0&quality=actual#modo',
        'economico',
    ));
    assert.equal(url.pathname, '/GameJourneyFC/');
    assert.equal(url.hash, '#modo');
    assert.deepEqual([...url.searchParams], [['ambient', '0.55'], ['quality', 'economico'], ['shadows', '0']]);
    assert.equal(readRenderProfile(url.search).id, 'economico');
});

test('el mapa de sombras respeta el perfil y los límites del contexto principal', () => {
    const cases = [
        {quality: 'economico', texture: 4096, buffer: 4096, viewport: [4096, 4096], expected: 512},
        {quality: 'alta', texture: 4096, buffer: 4096, viewport: [4096, 4096], expected: 2048},
        {quality: 'alta', texture: 1024, buffer: 4096, viewport: [4096, 4096], expected: 1024},
        {quality: 'alta', texture: 4096, buffer: 1024, viewport: [4096, 4096], expected: 1024},
        {quality: 'alta', texture: 4096, buffer: 4096, viewport: [4096, 1024], expected: 1024},
    ];
    for (const {quality, texture, buffer, viewport, expected} of cases) {
        const gl = {
            MAX_RENDERBUFFER_SIZE: 'buffer',
            MAX_VIEWPORT_DIMS: 'viewport',
            getParameter: key => ({buffer, viewport})[key],
        };
        const renderer = {capabilities: {maxTextureSize: texture}, getContext: () => gl};
        const shadow = {mapSize: new Vector2(), bias: -0.0005, normalBias: 0.05};
        configureTourShadow(renderer, shadow, readRenderProfile(`?quality=${quality}`));
        assert.deepEqual(shadow.mapSize.toArray(), [expected, expected]);
        assert.equal(shadow.bias, -0.0005);
        assert.equal(shadow.normalBias, 0.05);
    }
});
