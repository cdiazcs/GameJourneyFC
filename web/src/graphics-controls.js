import {DEFAULT_AMBIENT} from './graphics-settings.js';

// Los interruptores del motor siguen siendo binarios. Los pesos son independientes.
export function effectiveComponents(components, settings) {
    return [components[0], components[1] * settings.diffuse, components[2] * settings.specular];
}

// Los modos de normales y profundidad son opacos y escriben en el Z-buffer.
export function isTransparentPass(alpha, mode) {
    return alpha < 1 && mode !== 2 && mode !== 3;
}

export function resetGraphicsControls(settings, components) {
    Object.assign(settings, {ambient: DEFAULT_AMBIENT, diffuse: 1, specular: 1, shadowsEnabled: true});
    components.fill(1);
}
