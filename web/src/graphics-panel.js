import {resetGraphicsControls} from './graphics-controls.js';
import {createFrameBenchmark} from './frame-benchmark.js';
import {readRenderProfile, RENDER_PROFILES, renderProfileUrl} from './render-quality.js';
import './graphics-panel.css';

// El panel solo pertenece al recorrido. AR comparte el material, no esta interfaz.
export function createGraphicsPanel(settings, initialComponents, doc = globalThis.document) {
    if (!doc?.getElementById('hud') || !doc.getElementById('mode')) return null;
    const profile = readRenderProfile(doc.location.search);
    let components = initialComponents;
    const panel = doc.createElement('details');
    panel.id = 'graphics-panel';
    panel.innerHTML = `
        <summary>Calidad gráfica</summary>
        <div class="graphics-controls">
            <label class="graphics-range">Perfil gráfico
                <select data-render-profile aria-describedby="graphics-profile-note">
                    ${RENDER_PROFILES.map(({id, label}) => `<option value="${id}">${label}</option>`).join('')}
                </select>
            </label>
            <p class="graphics-caption" id="graphics-profile-note">Cambiar de perfil reinicia el recorrido.</p>
            <p class="graphics-caption">Iluminación Phong · teclas 1/2/3</p>
            <label class="graphics-toggle"><input type="checkbox" data-component="0"> 1 · Ambiental</label>
            <label class="graphics-range">Intensidad ambiental <output data-value="ambient"></output>
                <input type="range" data-setting="ambient" min="0" max="1" step="0.01">
            </label>
            <label class="graphics-toggle"><input type="checkbox" data-component="1"> 2 · Difusa</label>
            <label class="graphics-range">Factor difuso <output data-value="diffuse"></output>
                <input type="range" data-setting="diffuse" min="0" max="2" step="0.05">
            </label>
            <label class="graphics-toggle"><input type="checkbox" data-component="2"> 3 · Especular</label>
            <label class="graphics-range">Factor especular <output data-value="specular"></output>
                <input type="range" data-setting="specular" min="0" max="2" step="0.05">
            </label>
            <label class="graphics-toggle"><input type="checkbox" data-shadows> Recibir sombras PCF</label>
            <p class="graphics-caption" data-mode-note></p>
            <button type="button" data-reset>Restablecer iluminación</button>
            <div class="graphics-benchmark">
                <button type="button" data-benchmark>Medir rendimiento (10 s)</button>
                <p class="graphics-caption" data-benchmark-result aria-live="polite">Mantén fija la cámara y no cambies los controles durante la medición.</p>
            </div>
        </div>`;
    const profileSelect = panel.querySelector('[data-render-profile]');
    profileSelect.value = profile.id;
    const toggles = [...panel.querySelectorAll('[data-component]')];
    const ranges = [...panel.querySelectorAll('[data-setting]')].map(input => ({
        input, key: input.dataset.setting, output: panel.querySelector(`[data-value="${input.dataset.setting}"]`)
    }));
    const shadows = panel.querySelector('[data-shadows]');
    const note = panel.querySelector('[data-mode-note]');
    const benchmark = createFrameBenchmark();
    const benchmarkButton = panel.querySelector('[data-benchmark]');
    const benchmarkResult = panel.querySelector('[data-benchmark-result]');
    let currentMode = 0;
    let initialConfig = '';
    const config = () => JSON.stringify([currentMode, ...components, settings.ambient,
        settings.diffuse, settings.specular, settings.shadowsEnabled]);
    function finishBenchmark(message) {
        benchmark.cancel();
        benchmarkButton.disabled = false;
        benchmarkResult.textContent = `${profile.label} · ${message}`;
    }
    profileSelect.addEventListener('change', () => {
        if (profileSelect.value === profile.id) return;
        if (benchmark.active) finishBenchmark('Medición cancelada al cambiar de perfil.');
        profileSelect.disabled = true;
        doc.location.replace(renderProfileUrl(doc.location.href, profileSelect.value));
    });
    benchmarkButton.addEventListener('click', () => {
        initialConfig = config();
        benchmark.start();
        benchmarkButton.disabled = true;
        benchmarkResult.textContent = `${profile.label} · Midiendo… mantén la cámara fija durante 10 s.`;
        benchmarkButton.blur();
    });
    doc.addEventListener('visibilitychange', () => {
        if (doc.hidden && benchmark.active) finishBenchmark('Medición cancelada: pestaña oculta.');
    });
    toggles.forEach((input, index) => input.addEventListener('change', () => {
        components[index] = Number(input.checked);
    }));
    ranges.forEach(({input, key}) => input.addEventListener('input', () => {
        settings[key] = Number(input.value);
    }));
    shadows.addEventListener('change', () => { settings.shadowsEnabled = shadows.checked; });
    panel.querySelector('[data-reset]').addEventListener('click', () => resetGraphicsControls(settings, components));
    // Las flechas y espacio operan el control enfocado, no mueven al jugador.
    // Los atajos 1/2/3 y T siguen llegando al motor; keyup se deja propagar.
    panel.addEventListener('keydown', event => {
        if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(event.code)) event.stopPropagation();
    });
    function sync(nextComponents, mode) {
        components = nextComponents;
        currentMode = mode;
        if (benchmark.active) {
            if (doc.hidden || config() !== initialConfig) {
                finishBenchmark('Medición cancelada: cambió la configuración o se ocultó la pestaña.');
            } else {
                const result = benchmark.sample(globalThis.performance.now());
                if (result) {
                    finishBenchmark(`${result.fps.toFixed(1)} FPS medios · ${result.meanMs.toFixed(2)} ms medios · ` +
                        `P95 ${result.p95Ms.toFixed(2)} ms · máximo ${result.maxMs.toFixed(2)} ms · ` +
                        `${result.frames} intervalos / ${result.seconds.toFixed(2)} s`);
                }
            }
        }
        toggles.forEach((input, index) => {
            const checked = Boolean(components[index]);
            if (input.checked !== checked) input.checked = checked;
        });
        ranges.forEach(({input, key, output}) => {
            const value = settings[key];
            const step = Number(input.step);
            const sliderValue = Math.round(value / step) * step;
            if (Math.abs(Number(input.value) - sliderValue) > 1e-8) input.value = String(sliderValue);
            const label = value.toFixed(2);
            if (output.textContent !== label) output.textContent = label;
        });
        if (shadows.checked !== settings.shadowsEnabled) shadows.checked = settings.shadowsEnabled;
        const message = mode === 2 || mode === 3
            ? 'Modo técnico: la iluminación no modifica las superficies académicas.'
            : 'PCF desactivado solo afecta a las superficies académicas.';
        if (note.textContent !== message) note.textContent = message;
    }
    sync(components, 0);
    doc.body.append(panel);
    return {sync};
}
